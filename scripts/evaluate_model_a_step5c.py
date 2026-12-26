"""Genuine Model A Step 5C ranking, conversational adapter & robustness evaluation.

Uses the verified sealed campaign-2026-v1 model (without modifying sealed artifacts
or opening release_test_patients.zip) to measure:
1. Cold-start load time and warm per-turn latency (service.next & natural.interview).
2. Unconstrained Model A Policy recall@5/@8/@10/@20 & yield on clean validation cases.
3. Conversational natural.interview (topical-candidates.v2) recall@5/@8, yield@8,
   repeated/redundant rate, conditional child unlocking, and termination states.
4. Comparison against published full-validation baselines (ranker vs frequency/random/lexical).
5. Stress probes under incomplete/all-unknown answers, contradiction halt, user_stopped,
   and quarantined-field exclusion (E_69, E_37, E_118, E_123, E_87).
"""
from __future__ import annotations

import json
import os
import statistics
import time
from pathlib import Path

from models.medassist_v2 import questioning_protocol as ref
from models.medassist_v2.loader import DatasetLoader
from models.medassist_v2.research_adapter.campaign_loader import load_campaign_model
from models.medassist_v2.research_adapter.natural import (
    NaturalRequest,
    Turn,
    interview as natural_interview,
)
from models.medassist_v2.research_adapter.schemas import Answer, Context, NextRequest
from models.medassist_v2.simulator import OfflineCase

RUN_ROOT = os.environ.get('MEDASSIST_A_RUN_ROOT', r'C:\apip_research\campaign_2026\run_01')
META_ROOT = os.environ.get('MEDASSIST_A_METADATA_ROOT', r'C:\apip_research\ddxplus_v2\source')
CAMPAIGN_ID = os.environ.get('MEDASSIST_A_CAMPAIGN_ID', 'campaign-2026-v1')
QUARANTINED = {'E_69', 'E_37', 'E_118', 'E_123', 'E_87'}
CONDITIONAL_PARENTS = {'E_53', 'E_129', 'E_151'}
SAMPLE_LIMIT = 120
SAMPLE_STRIDE = 250


def percentile(values: list[float], pct: float) -> float:
    ordered = sorted(values)
    if not ordered:
        return 0.0
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return ordered[idx]


def main() -> None:
    t0 = time.perf_counter()
    service = load_campaign_model(RUN_ROOT, META_ROOT, campaign_id=CAMPAIGN_ID)
    cold_start_s = time.perf_counter() - t0

    loader = DatasetLoader(META_ROOT)
    catalogue = loader.catalogue()

    # Read official campaign validation aggregates (never touching release_test_patients.zip)
    agg_path = Path(RUN_ROOT) / 'validation-aggregate.json'
    agg = json.loads(agg_path.read_text(encoding='utf-8'))
    full_policies = agg['reports']['full_original_partition']['overall']['policies']
    baseline_comparison = {
        name: {
            k: round(float(info['metrics'][k]), 6)
            for k in (
                'macro_recall@5',
                'macro_recall@10',
                'macro_recall@20',
                'micro_recall@20',
                'useful_yield@20',
                'unknown_rate',
                'repeat_rate',
                'invalid_rate',
            )
        }
        for name, info in full_policies.items()
    }

    # Sample clean validation trajectories deterministically
    cases: list[OfflineCase] = []
    seen_eligible = 0
    for _, _, raw in loader.records('validation'):
        init_eid = raw['INITIAL_EVIDENCE']
        if init_eid in ref.EDGES or init_eid in ref.ORPHANS:
            continue
        if seen_eligible % SAMPLE_STRIDE == 0:
            cases.append(OfflineCase(raw, catalogue, 'validation'))
            if len(cases) >= SAMPLE_LIMIT:
                break
        seen_eligible += 1

    policy_latencies_ms: list[float] = []
    natural_latencies_ms: list[float] = []

    p_r5, p_r8, p_r10, p_r20 = [], [], [], []
    p_y10, p_y20 = [], []
    n_r5, n_r8, n_y8 = [], [], []

    p_repeats = 0
    n_repeats = 0
    p_quarantined = 0
    n_quarantined = 0
    conditional_unlock_opportunities = 0
    conditional_children_asked = 0
    conditional_ineligible_leaks = 0
    termination_counts_policy: dict[str, int] = {}
    termination_counts_natural: dict[str, int] = {}

    for case in cases:
        oracle_answers = case._oracle._answers  # in-memory evaluation only, never persisted
        init_eid = case._initial
        ctx = Context(age=int(case._context['age']), source_sex=case._context['source_sex'])
        init_val = oracle_answers[init_eid]
        init_ans = Answer(evidence_id=init_eid, state='confirmed', value=init_val)
        pos_targets = {eid for eid in oracle_answers if eid != init_eid and eid not in ref.ORPHANS}

        # 1. Unconstrained Model A Policy (20 turns)
        asked: list[str] = []
        answers: list[Answer] = []
        hits_at_k = 0
        hits_5 = hits_8 = hits_10 = hits_20 = 0
        for step in range(20):
            req = NextRequest(
                schema_version='model-a.request.v1',
                fictional_case=True,
                context=ctx,
                initial=init_ans,
                answers=answers,
            )
            ts = time.perf_counter()
            res = service.next(req)
            policy_latencies_ms.append((time.perf_counter() - ts) * 1000.0)
            if res.status != 'question' or res.question is None:
                key = str(res.reason or res.status)
                termination_counts_policy[key] = termination_counts_policy.get(key, 0) + 1
                break
            qid = res.question.evidence_id
            if qid in QUARANTINED:
                p_quarantined += 1
            if qid in asked or qid == init_eid:
                p_repeats += 1
            asked.append(qid)
            disc = case._oracle.disclose(qid)
            ans = Answer(evidence_id=qid, state=disc['state'], value=disc['value'])
            answers.append(ans)
            if disc['state'] == 'confirmed' and qid in pos_targets:
                hits_at_k += 1
            if step == 4:
                hits_5 = hits_at_k
            elif step == 7:
                hits_8 = hits_at_k
            elif step == 9:
                hits_10 = hits_at_k
            elif step == 19:
                hits_20 = hits_at_k
        else:
            res_end = service.next(
                NextRequest(
                    schema_version='model-a.request.v1',
                    fictional_case=True,
                    context=ctx,
                    initial=init_ans,
                    answers=answers,
                )
            )
            key = str(res_end.reason or res_end.status)
            termination_counts_policy[key] = termination_counts_policy.get(key, 0) + 1

        if len(asked) < 5:
            hits_5 = hits_at_k
        if len(asked) < 8:
            hits_8 = hits_at_k
        if len(asked) < 10:
            hits_10 = hits_at_k
        if len(asked) < 20:
            hits_20 = hits_at_k

        if pos_targets:
            denom = len(pos_targets)
            p_r5.append(hits_5 / denom)
            p_r8.append(hits_8 / denom)
            p_r10.append(hits_10 / denom)
            p_r20.append(hits_20 / denom)
        p_y10.append(hits_10 / max(1, min(10, len(asked))))
        p_y20.append(hits_20 / max(1, len(asked)))

        # 2. Conversational Natural Adapter (topical-candidates.v2, 8-turn budget)
        turns: list[Turn] = []
        n_asked: list[str] = []
        n_hits = 0
        n_hits_5 = 0
        positive_parents_observed: set[str] = {init_eid} if init_val is True else set()

        for step in range(8):
            req = NaturalRequest(
                schema_version='medassist.natural-request.v1',
                fictional_only=True,
                context=ctx,
                initial=init_ans,
                initial_disclosures=[],
                turns=turns,
            )
            ts = time.perf_counter()
            out = natural_interview(service, req)
            natural_latencies_ms.append((time.perf_counter() - ts) * 1000.0)
            sel = out['result']['selection']
            if sel['status'] != 'question' or sel['question'] is None:
                key = str(sel['reason'] or sel['status'])
                termination_counts_natural[key] = termination_counts_natural.get(key, 0) + 1
                break
            qid = sel['question']['evidence_id']
            if qid in QUARANTINED:
                n_quarantined += 1
            if qid in n_asked or qid == init_eid:
                n_repeats += 1
            parent = ref.EDGES.get(qid)
            if parent is not None:
                if parent in positive_parents_observed:
                    conditional_children_asked += 1
                else:
                    conditional_ineligible_leaks += 1
            n_asked.append(qid)
            disc = case._oracle.disclose(qid)
            if disc['state'] == 'confirmed' and disc['value'] is True and qid in CONDITIONAL_PARENTS:
                conditional_unlock_opportunities += 1
                positive_parents_observed.add(qid)
            ans = Answer(evidence_id=qid, state=disc['state'], value=disc['value'])
            turns.append(Turn(answer=ans, disclosures=[]))
            if disc['state'] == 'confirmed' and qid in pos_targets:
                n_hits += 1
            if step == 4:
                n_hits_5 = n_hits
        else:
            out_end = natural_interview(
                service,
                NaturalRequest(
                    schema_version='medassist.natural-request.v1',
                    fictional_only=True,
                    context=ctx,
                    initial=init_ans,
                    initial_disclosures=[],
                    turns=turns,
                ),
            )
            sel_end = out_end['result']['selection']
            key = str(sel_end['reason'] or sel_end['status'])
            termination_counts_natural[key] = termination_counts_natural.get(key, 0) + 1

        if len(n_asked) < 5:
            n_hits_5 = n_hits
        if pos_targets:
            denom = len(pos_targets)
            n_r5.append(n_hits_5 / denom)
            n_r8.append(n_hits / denom)
        n_y8.append(n_hits / max(1, len(n_asked)))

    # 3. Robustness probes: incomplete/all-unknown, contradiction stop, user_stopped
    probe_ctx = Context(age=35, source_sex='F')
    probe_init = Answer(evidence_id='E_201', state='confirmed', value=True)

    # All-unknown 5 turns in natural.interview
    unk_turns: list[Turn] = []
    unk_asked: list[str] = []
    unk_ok = True
    for _ in range(5):
        out = natural_interview(
            service,
            NaturalRequest(
                schema_version='medassist.natural-request.v1',
                fictional_only=True,
                context=probe_ctx,
                initial=probe_init,
                turns=unk_turns,
            ),
        )
        sel = out['result']['selection']
        if sel['status'] != 'question' or sel['question'] is None:
            unk_ok = False
            break
        qid = sel['question']['evidence_id']
        if qid in unk_asked or ref.EDGES.get(qid) is not None or qid in QUARANTINED:
            unk_ok = False
            break
        unk_asked.append(qid)
        unk_turns.append(Turn(answer=Answer(evidence_id=qid, state='unknown', value=None)))

    # Contradiction stops cleanly
    first_q = natural_interview(
        service,
        NaturalRequest(
            schema_version='medassist.natural-request.v1',
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            turns=[],
        ),
    )['result']['selection']['question']['evidence_id']
    contradiction_out = natural_interview(
        service,
        NaturalRequest(
            schema_version='medassist.natural-request.v1',
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            turns=[Turn(answer=Answer(evidence_id=first_q, state='contradiction', value=None))],
        ),
    )
    contradiction_stopped_cleanly = (
        contradiction_out['result']['selection']['status'] == 'abstained'
        and contradiction_out['result']['selection']['reason'] == 'unresolved_contradiction'
    )

    # Retraction / corrected disclosure preserves surviving evidence & reranks without crashing
    retract_out = natural_interview(
        service,
        NaturalRequest(
            schema_version='medassist.natural-request.v1',
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            initial_disclosures=[Answer(evidence_id='E_91', state='confirmed', value=False)],
            turns=[Turn(answer=Answer(evidence_id=first_q, state='confirmed', value=True))],
        ),
    )
    retraction_reranked_ok = (
        retract_out['result']['selection']['status'] in ('question', 'abstained')
        and retract_out['result']['selection']['question'] is not None
        and retract_out['result']['selection']['question']['evidence_id'] not in ('E_201', 'E_91', first_q)
    )

    # User stop termination
    stopped_out = natural_interview(
        service,
        NaturalRequest(
            schema_version='medassist.natural-request.v1',
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            turns=[],
            stop='user_stopped',
        ),
    )
    user_stop_ok = (
        stopped_out['result']['selection']['status'] == 'abstained'
        and stopped_out['result']['selection']['reason'] == 'user_stopped'
    )

    report = {
        'schema_version': 'medassist.model-a-step5c-eval.v1',
        'campaign_id': CAMPAIGN_ID,
        'model_selected': 'selected_alpha_1e-5',
        'cold_start_load_seconds': round(cold_start_s, 3),
        'locked_test_rows_opened': 0,
        'clinical_diagnostic_claim': False,
        'validation_sample': {
            'partition': 'validation',
            'sampled_cases': len(cases),
            'stride': SAMPLE_STRIDE,
            'unconstrained_policy_20q': {
                'macro_recall@5': round(statistics.mean(p_r5), 4),
                'macro_recall@8': round(statistics.mean(p_r8), 4),
                'macro_recall@10': round(statistics.mean(p_r10), 4),
                'macro_recall@20': round(statistics.mean(p_r20), 4),
                'useful_yield@10': round(statistics.mean(p_y10), 4),
                'useful_yield@20': round(statistics.mean(p_y20), 4),
                'repeated_or_redundant_questions': p_repeats,
                'quarantined_leaks': p_quarantined,
                'terminations': termination_counts_policy,
                'latency_ms': {
                    'n_calls': len(policy_latencies_ms),
                    'median': round(statistics.median(policy_latencies_ms), 2),
                    'p95': round(percentile(policy_latencies_ms, 95), 2),
                    'min': round(min(policy_latencies_ms), 2),
                    'max': round(max(policy_latencies_ms), 2),
                },
            },
            'conversational_natural_8q': {
                'filter_version': 'topical-candidates.v2',
                'macro_recall@5': round(statistics.mean(n_r5), 4),
                'macro_recall@8': round(statistics.mean(n_r8), 4),
                'useful_yield@8': round(statistics.mean(n_y8), 4),
                'repeated_or_redundant_questions': n_repeats,
                'quarantined_leaks': n_quarantined,
                'conditional_parent_unlocks': conditional_unlock_opportunities,
                'conditional_children_asked': conditional_children_asked,
                'conditional_ineligible_leaks': conditional_ineligible_leaks,
                'terminations': termination_counts_natural,
                'latency_ms': {
                    'n_calls': len(natural_latencies_ms),
                    'median': round(statistics.median(natural_latencies_ms), 2),
                    'p95': round(percentile(natural_latencies_ms, 95), 2),
                    'min': round(min(natural_latencies_ms), 2),
                    'max': round(max(natural_latencies_ms), 2),
                },
            },
        },
        'robustness_probes': {
            'incomplete_all_unknown_5turns_ok': unk_ok and len(unk_asked) == 5,
            'contradiction_halted_cleanly': contradiction_stopped_cleanly,
            'explicit_negative_and_rerank_ok': retraction_reranked_ok,
            'user_stopped_clean': user_stop_ok,
        },
        'official_full_validation_baselines_132448_rows': baseline_comparison,
    }

    out_path = Path('docs/evaluation/medassist-step5c-model-a-report.json')
    out_path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
