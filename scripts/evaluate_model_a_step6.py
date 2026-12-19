"""Genuine Model A ranking evaluation for Step 6 (`soft-boost-global.v3`) over 120 validation trajectories.
Reads ONLY validation records via DatasetLoader (zero locked test partition access).
"""
import json
import os
import statistics
import time
from pathlib import Path

from models.medassist_v2 import questioning_protocol as ref
from models.medassist_v2.loader import DatasetLoader
from models.medassist_v2.research_adapter.campaign_loader import load_campaign_model
from models.medassist_v2.research_adapter.natural import NaturalRequest, Turn, interview as natural_interview
from models.medassist_v2.research_adapter.schemas import Answer, Context, NextRequest
from models.medassist_v2.simulator import OfflineCase

RUN_ROOT = os.environ.get('MEDASSIST_A_RUN_ROOT', r'C:\apip_research\campaign_2026\run_01')
META_ROOT = os.environ.get('MEDASSIST_A_METADATA_ROOT', r'C:\apip_research\ddxplus_v2\source')
CAMPAIGN_ID = os.environ.get('MEDASSIST_A_CAMPAIGN_ID', 'campaign-2026-v1')
QUARANTINED = set(ref.ORPHANS)


def main():
    service = load_campaign_model(RUN_ROOT, META_ROOT, campaign_id=CAMPAIGN_ID)
    loader = DatasetLoader(META_ROOT)
    catalogue = loader.catalogue()
    cases = []
    seen = 0
    for _, _, raw in loader.records('validation'):
        init_eid = raw['INITIAL_EVIDENCE']
        if init_eid in ref.EDGES or init_eid in ref.ORPHANS:
            continue
        if seen % 250 == 0:
            cases.append(OfflineCase(raw, catalogue, 'validation'))
            if len(cases) >= 120:
                break
        seen += 1
    assert len(cases) == 120

    r5, r8, y8 = [], [], []
    repeats = 0
    quarantined_leaks = 0
    ineligible_leaks = 0
    conditional_asked = 0
    distinct_q = set()
    latencies = []

    for case in cases:
        oracle_answers = case._oracle._answers
        init_eid = case._initial
        ctx = Context(age=int(case._context['age']), source_sex=case._context['source_sex'])
        init_ans = Answer(evidence_id=init_eid, state='confirmed', value=oracle_answers[init_eid])
        pos_targets = {eid for eid in oracle_answers if eid != init_eid and eid not in QUARANTINED}

        turns = []
        asked = []
        hits = 0
        hits_5 = 0
        for step in range(8):
            req = NaturalRequest(
                schema_version='medassist.natural-request.v1',
                fictional_only=True,
                context=ctx,
                initial=init_ans,
                initial_disclosures=[],
                turns=turns,
                stop=None,
            )
            t0 = time.perf_counter()
            out = natural_interview(service, req)
            latencies.append((time.perf_counter() - t0) * 1000.0)
            sel = out['result']['selection']
            q = sel['question']
            if q is None:
                break
            qid = q['evidence_id']
            assert out['audit']['filter_version'] == 'soft-boost-global.v3'
            if qid in QUARANTINED:
                quarantined_leaks += 1
            if qid in asked or qid == init_eid:
                repeats += 1
            base_req = NextRequest(
                schema_version='model-a.request.v1',
                fictional_case=True,
                context=ctx,
                initial=init_ans,
                answers=[t.answer for t in turns],
            )
            view = service.view(base_req)
            if qid not in set(ref.eligible_questions(view, service.p)):
                ineligible_leaks += 1
            if qid in ref.EDGES:
                conditional_asked += 1
            distinct_q.add(qid)
            asked.append(qid)
            disc = case._oracle.disclose(qid)
            ans = Answer(evidence_id=qid, state=disc['state'], value=disc['value'])
            if disc['state'] == 'confirmed' and qid in pos_targets:
                hits += 1
            if step == 4:
                hits_5 = hits
            turns.append(Turn(answer=ans, disclosures=[]))
        if len(asked) < 5:
            hits_5 = hits

        if pos_targets:
            r5.append(hits_5 / len(pos_targets))
            r8.append(hits / len(pos_targets))
        y8.append(hits / max(1, len(asked)))

    probe_ctx = Context(age=35, source_sex='F')
    probe_init = Answer(evidence_id='E_201', state='confirmed', value=True)
    first_q = natural_interview(
        service,
        NaturalRequest(schema_version='medassist.natural-request.v1', fictional_only=True, context=probe_ctx, initial=probe_init, turns=[]),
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

    report = {
        'schema_version': 'medassist.step6-model-a-ranking.v1',
        'campaign_id': CAMPAIGN_ID,
        'filter_version': 'soft-boost-global.v3',
        'validation_episodes': len(cases),
        'locked_test_partition_touched': False,
        'metrics': {
            'macro_recall@5': round(statistics.mean(r5), 4),
            'macro_recall@8': round(statistics.mean(r8), 4),
            'useful_yield@8': round(statistics.mean(y8), 4),
            'distinct_questions_used': len(distinct_q),
            'conditional_children_asked': conditional_asked,
            'repeats': repeats,
            'quarantined_leaks': quarantined_leaks,
            'ineligible_leaks': ineligible_leaks,
            'median_interview_ms': round(statistics.median(latencies), 2),
            'p95_interview_ms': round(sorted(latencies)[int(0.95 * len(latencies))], 2),
            'contradiction_stopped_cleanly': contradiction_stopped_cleanly,
        },
        'baseline_comparison': {
            'step5c_topical_candidates_v2_recall@8': 0.2417,
            'unconstrained_eligible_recall@8': 0.3984,
            'step6_soft_boost_global_v3_recall@8': round(statistics.mean(r8), 4),
            'step5c_topical_candidates_v2_yield@8': 0.3875,
            'step6_soft_boost_global_v3_yield@8': round(statistics.mean(y8), 4),
        },
    }
    Path('docs/evaluation/medassist-step6-model-a-ranking-report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
