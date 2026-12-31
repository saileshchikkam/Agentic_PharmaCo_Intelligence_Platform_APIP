import rules from '../../../models/medassist_ai/safety/provisional-rules.v2.json';

export type SafetyDecision = Readonly<{
  schema_version: 'medassist.safety-decision.v1';
  status: 'escalate' | 'clarify' | 'not_assessed';
  rule_set_version: string;
  review_status: 'provisional_unreviewed';
  clinical_validation: false;
  matched_rule_ids: string[];
  suppress_ordinary_flow: boolean;
  suppress_self_care: boolean;
  guidance: string | null;
  clarification_question: string | null;
  model_b_status: 'unable_to_assess';
  negative_safety_conclusion: false;
}>;

const re = (source: string, global = false) => new RegExp(source, global ? 'gi' : 'i');

const QUOTED_SPANS = /"[^"\r\n]*"|“[^”\r\n]*”|‘[^’\r\n]*’|(?:^|(?<=[\s(\[,;:]))'(?:[^'\r\n]|(?<=\w)'(?=\w))+'(?=$|[\s)\],;:.!?])/g;
const EDUCATIONAL_OR_META = re(rules.context.educational_or_meta);
const CORRECTION_META = re(rules.context.correction_meta);
const HYPOTHETICAL = re(rules.context.hypothetical);
const REMOTE_HISTORY = re(rules.context.remote_history);
const CURRENT_OVERRIDE = re(rules.context.current_override);
const RESOLVED_OVERRIDE = re(rules.context.resolved_override);
const WORRY_FRAMING = re(rules.context.worry_framing);
const STROKE_IDIOM = re(rules.context.stroke_idiom);
const CHOKING_NONMEDICAL = re(rules.context.choking_nonmedical);
const NEGATION_BEFORE = re(rules.context.negation_before);
const NEGATION_AFTER = re(rules.context.negation_after);
const UNCERTAIN_FRAMING = re(rules.context.uncertain_framing);
const PAST_CARDIAC_BARE = re(rules.context.past_cardiac_bare);

const ESCAPE_RE = /[.*+?^${}()|[\]\\]/g;
const NORMALIZATION_REGEXES = rules.normalizations.map(([from, to]) => ({
  pattern: new RegExp(
    /^[a-z0-9]/i.test(from) && /[a-z0-9]$/i.test(from)
      ? `\\b${from.replace(ESCAPE_RE, '\\$&')}\\b`
      : from.replace(ESCAPE_RE, '\\$&'),
    'gi'
  ),
  to,
}));

export function normalizeSafetyText(raw: string): string {
  let text = raw.toLowerCase().replaceAll('\u2019', "'");
  for (const { pattern, to } of NORMALIZATION_REGEXES) {
    text = text.replace(pattern, to);
  }
  return text.replace(/[^a-z0-9'?]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const STROKES_LIST_NEG_START = /^(?:no|neither|nothing|without|deny|denied|denies|denying|completely\s+free\s+of|free\s+of|negative\s+for|absent|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b))\b/i;
const STROKES_LIST_NEG_TAIL = /(?:no|zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b))\s+[a-z']+(?:\s+[a-z']+){0,3}$/i;
const MENSTRUAL_BLEEDING_ONLY = /\b(?:menstrual|period)\s+bleeding\b/i;
const SEVERE_HEMORRHAGE_CUE = /\b(?:gushing|spurting|pouring|soaking|passing out|unconscious|unresponsive|fainting|cannot stop|will not stop|losing lots of blood)\b/i;

const UNCERTAIN_IF_PREFIX = /\b(not\s+(?:really\s+|quite\s+)?sure|unsure|uncertain|not\s+(?:really\s+|quite\s+)?certain|wonder(?:ing)?|do not know|doubt(?:ing)?)\s+if\b/gi;
const stripUncertainIf = (text: string) => text.replace(UNCERTAIN_IF_PREFIX, '$1 whether');

function nonAssertedClause(clause: string): boolean {
  if (EDUCATIONAL_OR_META.test(clause) || CORRECTION_META.test(clause)) {
    return true;
  }
  if (HYPOTHETICAL.test(stripUncertainIf(clause))) {
    return !CURRENT_OVERRIDE.test(clause);
  }
  if (REMOTE_HISTORY.test(clause)) {
    return !(CURRENT_OVERRIDE.test(clause) && !RESOLVED_OVERRIDE.test(clause));
  }
  return false;
}

function isNegated(clause: string, start: number, end: number, listNegated: boolean): boolean {
  const lead = clause.slice(Math.max(0, start - 90), start);
  if (NEGATION_BEFORE.test(lead)) return true;
  if (listNegated && !/\b(?:i|he|she|they|we|you|my|his|her|their|there|it|is|are|am|was|were|have|has|had|cannot|can't|will not|won't|yes|now)\b/i.test(lead)) {
    return true;
  }
  const tail = clause.slice(end, Math.min(clause.length, end + 32));
  if (NEGATION_AFTER.test(tail)) return true;
  return false;
}

function buildDecision(
  status: SafetyDecision['status'],
  matchedIds: string[]
): SafetyDecision {
  const blocked = status !== 'not_assessed';
  return {
    schema_version: 'medassist.safety-decision.v1',
    status,
    rule_set_version: rules.version,
    review_status: 'provisional_unreviewed',
    clinical_validation: false,
    matched_rule_ids: matchedIds,
    suppress_ordinary_flow: blocked,
    suppress_self_care: blocked,
    guidance: status === 'escalate' ? rules.guidance : status === 'clarify' ? rules.clarification_guidance : null,
    clarification_question: status === 'clarify' ? rules.clarification_question : null,
    model_b_status: 'unable_to_assess',
    negative_safety_conclusion: false,
  };
}

/** Local synchronous warning interruption. No network, inference, diagnosis, or clearance. */
export function evaluateStatement(raw: string): SafetyDecision {
  if (typeof raw !== 'string') raw = '';
  if (!raw.trim()) return buildDecision('not_assessed', []);
  if (raw.length > 4000) return buildDecision('clarify', ['oversized_statement']);

  const unquoted = raw.replace(QUOTED_SPANS, ' __quoted__ ');
  const fullNormalized = normalizeSafetyText(unquoted);
  const wholeUncertainContext = UNCERTAIN_FRAMING.test(fullNormalized);
  const wholeHypothetical = HYPOTHETICAL.test(stripUncertainIf(fullNormalized)) && !CURRENT_OVERRIDE.test(fullNormalized);
  const escalateIds = new Set<string>();
  const clarifyIds = new Set<string>();

  let educationalColonNext = false;
  for (const sentenceMatch of unquoted.matchAll(/[^.!?;:\r\n]+([.!?;:\r\n]*)/g)) {
    const sentence = sentenceMatch[0].replace(/[.!?;:\r\n]+$/, '');
    const sep = sentenceMatch[1];
    const endsQuestion = sep.includes('?');
    if (!sentence.trim()) {
      if (/[.!?;]/.test(sep)) educationalColonNext = false;
      continue;
    }
    const sentenceNorm = normalizeSafetyText(sentence);
    const prevWasEducationalColon = educationalColonNext;
    educationalColonNext = sep.includes(':') && !/[.!?;]/.test(sep)
      && EDUCATIONAL_OR_META.test(sentenceNorm) && !CURRENT_OVERRIDE.test(sentenceNorm);
    if (prevWasEducationalColon && !CURRENT_OVERRIDE.test(sentenceNorm)) continue;
    if (wholeHypothetical || (HYPOTHETICAL.test(stripUncertainIf(sentenceNorm)) && !CURRENT_OVERRIDE.test(sentenceNorm))) continue;
    for (const contrastClause of sentence.split(/\b(?:but|however|although|though)\b/i)) {
      if (!contrastClause.trim()) continue;
      const contrastNorm = normalizeSafetyText(contrastClause);
      if (EDUCATIONAL_OR_META.test(contrastNorm) && !CURRENT_OVERRIDE.test(contrastNorm)) continue;
      let listNegated = false;
      const rawPieces = contrastClause.split(/,\s*/);
      if (rawPieces.length > 1 && !STROKES_LIST_NEG_START.test(contrastNorm) && !NEGATION_BEFORE.test(contrastNorm)) {
        const evalWholeClause = nonAssertedClause(contrastNorm) ? false : !STROKES_LIST_NEG_START.test(contrastNorm);
        if (evalWholeClause) {
          for (const rule of rules.rules) {
            if (!['airway_swelling_warning', 'cardiac_warning', 'explicit_cannot_breathe'].includes(rule.id)) continue;
            for (const patternStr of rule.patterns) {
              const pattern = re(patternStr, true);
              for (const match of contrastNorm.matchAll(pattern)) {
                const start = match.index ?? 0;
                const end = start + match[0].length;
                if (!isNegated(contrastNorm, start, end, false)) {
                  if (rule.kind === 'clarify') clarifyIds.add(rule.id);
                  else if (UNCERTAIN_FRAMING.test(contrastNorm) && !CURRENT_OVERRIDE.test(contrastNorm)) clarifyIds.add(rule.id);
                  else escalateIds.add(rule.id);
                }
              }
            }
          }
        }
      }
      for (const rawPiece of rawPieces) {
        const clause = normalizeSafetyText(rawPiece);
        if (!clause) continue;
        const startsListNegation = STROKES_LIST_NEG_START.test(clause) || STROKES_LIST_NEG_TAIL.test(clause);
        if (/\b(?:i|he|she|they|we|you|my|his|her|their|there is|there are|is|are|am|was|were|have|has|had|yes)\b/i.test(clause) && !startsListNegation) {
          listNegated = false;
        }

        if (nonAssertedClause(clause)) {
          listNegated = startsListNegation;
          continue;
        }

        const isUncertain = UNCERTAIN_FRAMING.test(clause) || (endsQuestion && wholeUncertainContext);
        const isWorryOnly = WORRY_FRAMING.test(clause)
          && !/\b(?:i|he|she|they|we)\s+(?:am|are|is)\s+(?:currently\s+|now\s+)?(?:having|experiencing|suffering)\b/i.test(clause)
          && !CURRENT_OVERRIDE.test(clause);
        const isBarePastEvent = PAST_CARDIAC_BARE.test(clause) && !CURRENT_OVERRIDE.test(clause);

        for (const rule of rules.rules) {
          if (rule.id === 'reported_stroke_emergency' && STROKE_IDIOM.test(clause)) continue;
          if (rule.id === 'explicit_cannot_breathe' && CHOKING_NONMEDICAL.test(clause)) continue;
          if (rule.id === 'severe_bleeding_warning' && MENSTRUAL_BLEEDING_ONLY.test(clause) && !SEVERE_HEMORRHAGE_CUE.test(clause)) continue;
          if ((rule.id === 'reported_cardiac_emergency' || rule.id === 'reported_stroke_emergency') && isWorryOnly) continue;

          for (const patternStr of rule.patterns) {
            const pattern = re(patternStr, true);
            for (const match of clause.matchAll(pattern)) {
              const start = match.index ?? 0;
              const end = start + match[0].length;
              if (isNegated(clause, start, end, listNegated)) continue;

              if (rule.kind === 'clarify') {
                clarifyIds.add(rule.id);
              } else if (
                (isUncertain && (
                  ['explicit_emergency_request', 'self_harm_crisis', 'reported_cardiac_emergency', 'reported_stroke_emergency', 'poisoning_overdose_emergency', 'airway_swelling_warning', 'unresponsive_warning', 'severe_bleeding_warning'].includes(rule.id)
                  || (rule.id === 'stroke_warning' && /\bwords?\s+slurr(?:ed|ing)\s+briefly\b/i.test(clause))
                ))
                || (isBarePastEvent && ['reported_cardiac_emergency', 'reported_stroke_emergency'].includes(rule.id))
              ) {
                clarifyIds.add(rule.id);
              } else {
                escalateIds.add(rule.id);
              }
            }
          }
        }

        if (startsListNegation) listNegated = true;
      }
    }
  }

  if (escalateIds.size > 0) return buildDecision('escalate', [...escalateIds]);
  if (clarifyIds.size > 0) return buildDecision('clarify', [...clarifyIds]);
  return buildDecision('not_assessed', []);
}

/** Explicit user scope clarification; never infers absence or clears an emergency latch. */
export function resolveSafetyClarification(
  prior: SafetyDecision,
  answer: 'current' | 'non_current' | 'unsure'
): SafetyDecision {
  if (prior.status !== 'clarify') return prior;
  if (answer === 'non_current') return buildDecision('not_assessed', []);
  return buildDecision('escalate', prior.matched_rule_ids);
}
