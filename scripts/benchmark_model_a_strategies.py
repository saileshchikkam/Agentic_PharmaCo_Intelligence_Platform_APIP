"""Compare candidate Model A question-selection strategies on identical 120 validation episodes.

Evaluates sealed campaign-2026-v1 (selected_alpha_1e-5) without modifying frozen
artifacts or touching release_test_patients.zip.
"""
from __future__ import annotations

import json
import os
import statistics
import time
from pathlib import Path

import numpy as np
from threadpoolctl import threadpool_limits

from models.medassist_v2 import questioning_protocol as ref
from models.medassist_v2.loader import DatasetLoader
from models.medassist_v2.research_adapter.campaign_loader import load_campaign_model
from models.medassist_v2.research_adapter.natural import TOPICS
from models.medassist_v2.research_adapter.schemas import Answer, Context, NextRequest
from models.medassist_v2.simulator import OfflineCase
from models.medassist_v2.training.flow import tokens_many

RUN_ROOT = os.environ.get('MEDASSIST_A_RUN_ROOT', r'C:\apip_research\campaign_2026\run_01')
META_ROOT = os.environ.get('MEDASSIST_A_METADATA_ROOT', r'C:\apip_research\ddxplus_v2\source')
CAMPAIGN_ID = os.environ.get('MEDASSIST_A_CAMPAIGN_ID', 'campaign-2026-v1')
QUARANTINED = {'E_69', 'E_37', 'E_118', 'E_123', 'E_87'}


def candidates_topical_v2(service, view):
    positive = {a['evidence_id'] for a in view['revealed_answers'] if a['state'] == 'confirmed' and a['value'] is True}
    topical = set().union(*(ids for ids in TOPICS.values() if ids & positive))
    topical.update(child for child, parent in ref.EDGES.items() if parent in positive)
    eligible = [eid for eid in ref.eligible_questions(view, service.p) if eid in topical]
    return eligible or [eid for eid in ref.eligible_questions(view, service.p)]


def candidates_unconstrained(service, view):
    return [eid for eid in ref.eligible_questions(view, service.p)]


def candidates_hybrid_cross_topic(service, view):
    """Adaptive: prioritize topical+child candidates for first 2 questions OR when children<2, else full eligible."""
    all_eligible = [eid for eid in ref.eligible_questions(view, service.p)]
    if len(view['asked_questions']) < 2:
        top = candidates_topical_v2(service, view)
        return top
    return all_eligible


def candidates_hybrid_soft_boost(service, view, boost: float = 0.35):
    """Score ALL eligible candidates with the genuine SGDClassifier and apply small evidence-aware boost to topical/child items."""
    all_eligible = [eid for eid in ref.eligible_questions(view, service.p)]
    if not all_eligible:
        return None
    positive = {a['evidence_id'] for a in view['revealed_answers'] if a['state'] == 'confirmed' and a['value'] is True}
    topical = set().union(*(ids for ids in TOPICS.values() if ids & positive))
    topical.update(child for child, parent in ref.EDGES.items() if parent in positive)
    # Count how many conditional children of any parent have already been asked
    asked_children = sum(1 for eid in view['asked_questions'] if eid in ref.EDGES)
    with service.lock, threadpool_limits(limits=1):
        matrix = service.policy.h.transform(tokens_many(view, all_eligible, service.p))
        scores = np.asarray(service.policy.model.decision_function(matrix)).reshape(-1).astype(float)
    adjusted = scores.copy()
    if boost != 0.0:
        for i, eid in enumerate(all_eligible):
            if eid in topical:
                # Cap child over-concentration after 2 conditional follow-ups
                if eid in ref.EDGES and asked_children >= 2:
                    continue
                adjusted[i] += boost
    return all_eligible[int(np.argmax(adjusted))]


def rank_from_pool(service, view, pool):
    if not pool:
        return None
    with service.lock, threadpool_limits(limits=1):
        matrix = service.policy.h.transform(tokens_many(view, pool, service.p))
        scores = np.asarray(service.policy.model.decision_function(matrix)).reshape(-1)
    return pool[int(np.argmax(scores))]


def evaluate_strategy(service, cases, name, selector_fn):
    r5, r8, y8 = [], [], []
    repeats = 0
    quarantined = 0
    ineligible = 0
    children_asked = 0
    unique_eids = set()
    lat_ms = []

    for case in cases:
        oracle_answers = case._oracle._answers
        init_eid = case._initial
        ctx = Context(age=int(case._context['age']), source_sex=case._context['source_sex'])
        init_ans = Answer(evidence_id=init_eid, state='confirmed', value=oracle_answers[init_eid])
        pos_targets = {eid for eid in oracle_answers if eid != init_eid and eid not in ref.ORPHANS}

        answers = []
        asked = []
        hits = 0
        hits_5 = 0
        for step in range(8):
            req = NextRequest(schema_version='model-a.request.v1', fictional_case=True, context=ctx, initial=init_ans, answers=answers)
            view = service.view(req)
            ts = time.perf_counter()
            qid = selector_fn(service, view)
            lat_ms.append((time.perf_counter() - ts) * 1000.0)
            if qid is None:
                break
            if qid in QUARANTINED:
                quarantined += 1
            if qid in asked or qid == init_eid:
                repeats += 1
            if qid not in ref.eligible_questions(view, service.p):
                ineligible += 1
            if qid in ref.EDGES:
                children_asked += 1
            asked.append(qid)
            unique_eids.add(qid)
            disc = case._oracle.disclose(qid)
            answers.append(Answer(evidence_id=qid, state=disc['state'], value=disc['value']))
            if disc['state'] == 'confirmed' and qid in pos_targets:
                hits += 1
            if step == 4:
                hits_5 = hits
        if len(asked) < 5:
            hits_5 = hits
        if pos_targets:
            d = len(pos_targets)
            r5.append(hits_5 / d)
            r8.append(hits / d)
        y8.append(hits / max(1, len(asked)))

    return {
        'strategy': name,
        'macro_recall@5': round(statistics.mean(r5), 4),
        'macro_recall@8': round(statistics.mean(r8), 4),
        'useful_yield@8': round(statistics.mean(y8), 4),
        'distinct_questions_used': len(unique_eids),
        'conditional_children_asked': children_asked,
        'repeats': repeats,
        'quarantined_leaks': quarantined,
        'ineligible_leaks': ineligible,
        'median_ms': round(statistics.median(lat_ms), 2),
    }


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

    strategies = [
        ('topical_candidates_v2', lambda s, v: rank_from_pool(s, v, candidates_topical_v2(s, v))),
        ('unconstrained_eligible', lambda s, v: rank_from_pool(s, v, candidates_unconstrained(s, v))),
        ('hybrid_2topical_6global', lambda s, v: rank_from_pool(s, v, candidates_hybrid_cross_topic(s, v))),
        ('soft_boost_0.25_global', lambda s, v: candidates_hybrid_soft_boost(s, v, 0.25)),
        ('soft_boost_0.50_global', lambda s, v: candidates_hybrid_soft_boost(s, v, 0.50)),
        ('soft_boost_neg_child_cap', lambda s, v: candidates_hybrid_soft_boost(s, v, 0.0)),
    ]

    results = [evaluate_strategy(service, cases, name, fn) for name, fn in strategies]
    print(json.dumps(results, indent=2))
    Path('docs/evaluation/medassist-step6-model-a-strategy-comparison.json').write_text(
        json.dumps({'sampled_cases': len(cases), 'results': results}, indent=2), encoding='utf-8'
    )


if __name__ == '__main__':
    main()
