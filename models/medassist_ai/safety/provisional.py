"""Independent provisional context-aware safety guard; never infers safety from missing evidence."""
import json
import re
from pathlib import Path


_QUOTED_SPANS = re.compile(
    r'"[^"\r\n]*"|\u201c[^\u201d\r\n]*\u201d|\u2018[^\u2019\r\n]*\u2019|'
    r"(?:^|(?<=[\s(\[,;:]))'(?:[^'\r\n]|(?<=\w)'(?=\w))+'(?=$|[\s)\],;:.!?])"
)


_UNCERTAIN_IF_PREFIX = re.compile(
    r'\b(not\s+(?:really\s+|quite\s+)?sure|unsure|uncertain|not\s+(?:really\s+|quite\s+)?certain|wonder(?:ing)?|do not know|doubt(?:ing)?)\s+if\b',
    re.IGNORECASE,
)
_strip_uncertain_if = lambda text: _UNCERTAIN_IF_PREFIX.sub(r'\1 whether', text)


class ProvisionalSafety:
    def __init__(self):
        self.rules = json.loads((Path(__file__).parent / 'provisional-rules.v2.json').read_text(encoding='utf-8'))
        if self.rules['review_status'] != 'provisional_unreviewed' or self.rules['clinically_validated'] is not False:
            raise ValueError('EXPLICIT_RULE_REVIEW_REQUIRED')
        ctx = self.rules['context']
        self._educational_or_meta = re.compile(ctx['educational_or_meta'], re.IGNORECASE)
        self._correction_meta = re.compile(ctx['correction_meta'], re.IGNORECASE)
        self._hypothetical = re.compile(ctx['hypothetical'], re.IGNORECASE)
        self._remote_history = re.compile(ctx['remote_history'], re.IGNORECASE)
        self._current_override = re.compile(ctx['current_override'], re.IGNORECASE)
        self._resolved_override = re.compile(ctx['resolved_override'], re.IGNORECASE)
        self._worry_framing = re.compile(ctx['worry_framing'], re.IGNORECASE)
        self._stroke_idiom = re.compile(ctx['stroke_idiom'], re.IGNORECASE)
        self._choking_nonmedical = re.compile(ctx['choking_nonmedical'], re.IGNORECASE)
        self._negation_before = re.compile(ctx['negation_before'], re.IGNORECASE)
        self._negation_after = re.compile(ctx['negation_after'], re.IGNORECASE)
        self._uncertain_framing = re.compile(ctx['uncertain_framing'], re.IGNORECASE)
        self._past_cardiac_bare = re.compile(ctx['past_cardiac_bare'], re.IGNORECASE)
        self._normalizations = []
        for before, after in self.rules['normalizations']:
            escaped = re.escape(before)
            pat = rf'\b{escaped}\b' if re.match(r'^[a-z0-9]', before, re.I) and re.search(r'[a-z0-9]$', before, re.I) else escaped
            self._normalizations.append((re.compile(pat, re.IGNORECASE), after))

    def _normalize(self, raw: str) -> str:
        text = raw.lower().replace('\u2019', "'")
        for pat, to in self._normalizations:
            text = pat.sub(to, text)
        text = re.sub(r"[^a-z0-9'?]+", ' ', text)
        return re.sub(r'\s+', ' ', text).strip()

    def _non_asserted(self, clause: str) -> bool:
        if self._educational_or_meta.search(clause) or self._correction_meta.search(clause):
            return True
        if self._hypothetical.search(_strip_uncertain_if(clause)):
            return not bool(self._current_override.search(clause))
        if self._remote_history.search(clause):
            return not (self._current_override.search(clause) and not self._resolved_override.search(clause))
        return False

    def _is_negated(self, clause: str, start: int, end: int, list_negated: bool) -> bool:
        lead = clause[max(0, start - 90):start]
        if self._negation_before.search(lead):
            return True
        if list_negated and not re.search(
            r"\b(?:i|he|she|they|we|you|my|his|her|their|there|it|is|are|am|was|were|have|has|had|cannot|can't|will not|won't|yes|now)\b",
            lead, re.IGNORECASE
        ):
            return True
        tail = clause[end:min(len(clause), end + 32)]
        if self._negation_after.search(tail):
            return True
        return False

    def _decision(self, status: str, matched_ids):
        blocked = status != 'not_assessed'
        guidance = self.rules['guidance'] if status == 'escalate' else (
            self.rules['clarification_guidance'] if status == 'clarify' else None
        )
        return {
            'schema_version': 'medassist.safety-decision.v1',
            'status': status,
            'rule_set_version': self.rules['version'],
            'review_status': 'provisional_unreviewed',
            'clinical_validation': False,
            'matched_rule_ids': matched_ids,
            'suppress_ordinary_flow': blocked,
            'suppress_self_care': blocked,
            'guidance': guidance,
            'clarification_question': self.rules['clarification_question'] if status == 'clarify' else None,
            'model_b_status': 'unable_to_assess',
            'negative_safety_conclusion': False,
        }

    def check(self, evidence):
        if not isinstance(evidence, str):
            return {'status': 'unavailable', 'reason': 'independent_clinician_review_required'}
        if not evidence.strip():
            return self._decision('not_assessed', [])
        if len(evidence) > 4000:
            return self._decision('clarify', ['oversized_statement'])

        unquoted = _QUOTED_SPANS.sub(' __quoted__ ', evidence)
        full_norm = self._normalize(unquoted)
        whole_uncertain = bool(self._uncertain_framing.search(full_norm))
        whole_hypothetical = bool(self._hypothetical.search(_strip_uncertain_if(full_norm))) and not bool(self._current_override.search(full_norm))
        escalate_ids = []
        clarify_ids = []

        educational_colon_next = False
        for sent_match in re.finditer(r'[^.!?;:\r\n]+([.!?;:\r\n]*)', unquoted):
            sentence = re.sub(r'[.!?;:\r\n]+$', '', sent_match.group(0))
            sep = sent_match.group(1)
            ends_question = '?' in sep
            if not sentence.strip():
                if re.search(r'[.!?;]', sep):
                    educational_colon_next = False
                continue
            sentence_norm = self._normalize(sentence)
            prev_edu_colon = educational_colon_next
            educational_colon_next = (
                ':' in sep and not re.search(r'[.!?;]', sep)
                and bool(self._educational_or_meta.search(sentence_norm))
                and not bool(self._current_override.search(sentence_norm))
            )
            if prev_edu_colon and not self._current_override.search(sentence_norm):
                continue
            if whole_hypothetical or (self._hypothetical.search(_strip_uncertain_if(sentence_norm)) and not bool(self._current_override.search(sentence_norm))):
                continue
            for contrast_clause in re.split(r'\b(?:but|however|although|though)\b', sentence, flags=re.IGNORECASE):
                if not contrast_clause.strip():
                    continue
                contrast_norm = self._normalize(contrast_clause)
                if self._educational_or_meta.search(contrast_norm) and not self._current_override.search(contrast_norm):
                    continue
                list_negated = False
                raw_pieces = re.split(r',\s*', contrast_clause)
                if len(raw_pieces) > 1 and not (
                    re.match(r"^(?:no|neither|nothing|without|deny|denied|denies|denying|completely\s+free\s+of|free\s+of|negative\s+for|absent|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b))\b", contrast_norm, re.I)
                    or self._negation_before.search(contrast_norm)
                ):
                    if not self._non_asserted(contrast_norm):
                        for rule in self.rules['rules']:
                            if rule['id'] not in ('airway_swelling_warning', 'cardiac_warning', 'explicit_cannot_breathe'):
                                continue
                            for pattern_str in rule['patterns']:
                                for match in re.finditer(pattern_str, contrast_norm, re.IGNORECASE):
                                    if not self._is_negated(contrast_norm, match.start(), match.end(), False):
                                        rid = rule['id']
                                        if rule['kind'] == 'clarify':
                                            if rid not in clarify_ids:
                                                clarify_ids.append(rid)
                                        elif self._uncertain_framing.search(contrast_norm) and not self._current_override.search(contrast_norm):
                                            if rid not in clarify_ids:
                                                clarify_ids.append(rid)
                                        else:
                                            if rid not in escalate_ids:
                                                escalate_ids.append(rid)
                for raw_piece in raw_pieces:
                    clause = self._normalize(raw_piece)
                    if not clause:
                        continue
                    starts_list_neg = bool(
                        re.match(r"^(?:no|neither|nothing|without|deny|denied|denies|denying|completely\s+free\s+of|free\s+of|negative\s+for|absent|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b))\b", clause, re.I)
                        or re.search(r"(?:no|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b))\s+[a-z']+(?:\s+[a-z']+){0,3}$", clause, re.I)
                    )
                    if re.search(r'\b(?:i|he|she|they|we|you|my|his|her|their|there is|there are|is|are|am|was|were|have|has|had|yes)\b', clause, re.I) and not starts_list_neg:
                        list_negated = False

                    if self._non_asserted(clause):
                        list_negated = starts_list_neg
                        continue

                    is_uncertain = bool(self._uncertain_framing.search(clause)) or (ends_question and whole_uncertain)
                    is_worry_only = (
                        bool(self._worry_framing.search(clause))
                        and not bool(re.search(r'\b(?:i|he|she|they|we)\s+(?:am|are|is)\s+(?:currently\s+|now\s+)?(?:having|experiencing|suffering)\b', clause, re.I))
                        and not bool(self._current_override.search(clause))
                    )
                    is_bare_past = bool(self._past_cardiac_bare.search(clause)) and not bool(
                        self._current_override.search(clause)
                    )
                    is_menstrual_non_emergency = bool(re.search(r'\b(?:menstrual|period)\s+bleeding\b', clause, re.I)) and not bool(
                        re.search(r'\b(?:gushing|spurting|pouring|soaking|passing out|unconscious|unresponsive|fainting|cannot stop|will not stop|losing lots of blood)\b', clause, re.I)
                    )

                    for rule in self.rules['rules']:
                        if rule['id'] == 'reported_stroke_emergency' and self._stroke_idiom.search(clause):
                            continue
                        if rule['id'] == 'explicit_cannot_breathe' and self._choking_nonmedical.search(clause):
                            continue
                        if rule['id'] == 'severe_bleeding_warning' and is_menstrual_non_emergency:
                            continue
                        if rule['id'] in ('reported_cardiac_emergency', 'reported_stroke_emergency') and is_worry_only:
                            continue

                        for pattern_str in rule['patterns']:
                            for match in re.finditer(pattern_str, clause, re.IGNORECASE):
                                if self._is_negated(clause, match.start(), match.end(), list_negated):
                                    continue
                                rid = rule['id']
                                if rule['kind'] == 'clarify':
                                    if rid not in clarify_ids:
                                        clarify_ids.append(rid)
                                elif (
                                    (is_uncertain and (
                                        rid in (
                                            'explicit_emergency_request', 'self_harm_crisis', 'reported_cardiac_emergency',
                                            'reported_stroke_emergency', 'poisoning_overdose_emergency',
                                            'airway_swelling_warning', 'unresponsive_warning', 'severe_bleeding_warning'
                                        )
                                        or (rid == 'stroke_warning' and bool(re.search(r'\bwords?\s+slurr(?:ed|ing)\s+briefly\b', clause, re.I)))
                                    ))
                                    or (is_bare_past and rid in ('reported_cardiac_emergency', 'reported_stroke_emergency'))
                                ):
                                    if rid not in clarify_ids:
                                        clarify_ids.append(rid)
                                else:
                                    if rid not in escalate_ids:
                                        escalate_ids.append(rid)

                    if starts_list_neg:
                        list_negated = True

        if escalate_ids:
            return self._decision('escalate', escalate_ids)
        if clarify_ids:
            return self._decision('clarify', clarify_ids)
        return self._decision('not_assessed', [])
