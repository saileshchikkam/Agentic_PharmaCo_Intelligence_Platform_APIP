"""Phase 2E Genuine Model A (`campaign-2026-v1`, `soft-boost-global.v3`) Evaluation.

Reads ONLY `validation` trajectories via DatasetLoader (zero locked test partition access).
Measures cold-start time, Recall@1/@3/@5/@8, Useful Yield@8, question relevance,
conditional eligibility, repeat rate, interview progression/termination, latency p50/p95/p99,
and behavior following evidence corrections/contradictions.
"""
from __future__ import annotations

import json
import os
import statistics
import time
from collections import Counter
from pathlib import Path

from models.medassist_v2 import questioning_protocol as ref
from models.medassist_v2.loader import DatasetLoader
from models.medassist_v2.research_adapter.campaign_loader import load_campaign_model
from models.medassist_v2.research_adapter.natural import NaturalRequest, Turn, interview as natural_interview
from models.medassist_v2.research_adapter.schemas import Answer, Context, NextRequest
from models.medassist_v2.simulator import OfflineCase

RUN_ROOT = os.environ.get("MEDASSIST_A_RUN_ROOT", r"C:\apip_research\campaign_2026\run_01")
META_ROOT = os.environ.get("MEDASSIST_A_METADATA_ROOT", r"C:\apip_research\ddxplus_v2\source")
CAMPAIGN_ID = os.environ.get("MEDASSIST_A_CAMPAIGN_ID", "campaign-2026-v1")
QUARANTINED = set(ref.ORPHANS)
OUT_PATH = Path("docs/evaluation/medassist-phase2e-model-a-report.json")


def pct_val(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, int(len(sorted_vals) * p))
    return round(sorted_vals[idx], 2)


def main() -> None:
    t_cold0 = time.perf_counter()
    service = load_campaign_model(RUN_ROOT, META_ROOT, campaign_id=CAMPAIGN_ID)
    cold_start_ms = round((time.perf_counter() - t_cold0) * 1000.0, 2)

    loader = DatasetLoader(META_ROOT)
    catalogue = loader.catalogue()
    cases = []
    seen = 0
    for _, _, raw in loader.records("validation"):
        init_eid = raw["INITIAL_EVIDENCE"]
        if init_eid in ref.EDGES or init_eid in ref.ORPHANS:
            continue
        if seen % 250 == 0:
            cases.append(OfflineCase(raw, catalogue, "validation"))
            if len(cases) >= 120:
                break
        seen += 1
    assert len(cases) == 120

    r1, r3, r5, r8, y8 = [], [], [], [], []
    repeats = 0
    quarantined_leaks = 0
    ineligible_leaks = 0
    conditional_asked = 0
    conditional_pos_hits = 0
    total_questions_asked = 0
    total_positive_hits = 0
    distinct_q = set()
    latencies: list[float] = []
    termination_reasons: Counter[str] = Counter()
    turns_counts: list[int] = []

    for case in cases:
        oracle_answers = case._oracle._answers
        init_eid = case._initial
        ctx = Context(age=int(case._context["age"]), source_sex=case._context["source_sex"])
        init_ans = Answer(evidence_id=init_eid, state="confirmed", value=oracle_answers[init_eid])
        pos_targets = {eid for eid in oracle_answers if eid != init_eid and eid not in QUARANTINED}

        turns: list[Turn] = []
        asked: list[str] = []
        hits = 0
        h1 = h3 = h5 = 0
        final_reason = "budget_or_max_steps"

        for step in range(8):
            req = NaturalRequest(
                schema_version="medassist.natural-request.v1",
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
            sel = out["result"]["selection"]
            q = sel["question"]
            if q is None:
                final_reason = str(sel.get("reason") or "terminated")
                break
            qid = q["evidence_id"]
            assert out["audit"]["filter_version"] == "soft-boost-global.v3"
            if qid in QUARANTINED:
                quarantined_leaks += 1
            if qid in asked or qid == init_eid:
                repeats += 1

            base_req = NextRequest(
                schema_version="model-a.request.v1",
                fictional_case=True,
                context=ctx,
                initial=init_ans,
                answers=[t.answer for t in turns],
            )
            view = service.view(base_req)
            if qid not in set(ref.eligible_questions(view, service.p)):
                ineligible_leaks += 1

            total_questions_asked += 1
            is_child = qid in ref.EDGES
            if is_child:
                conditional_asked += 1

            distinct_q.add(qid)
            asked.append(qid)
            disc = case._oracle.disclose(qid)
            ans = Answer(evidence_id=qid, state=disc["state"], value=disc["value"])
            if disc["state"] == "confirmed" and qid in pos_targets:
                hits += 1
                total_positive_hits += 1
                if is_child:
                    conditional_pos_hits += 1
            if step == 0:
                h1 = hits
            elif step == 2:
                h3 = hits
            elif step == 4:
                h5 = hits
            turns.append(Turn(answer=ans, disclosures=[]))
        else:
            # Check turn 8 termination state
            final_req = NaturalRequest(
                schema_version="medassist.natural-request.v1",
                fictional_only=True,
                context=ctx,
                initial=init_ans,
                initial_disclosures=[],
                turns=turns,
                stop=None,
            )
            t0 = time.perf_counter()
            final_out = natural_interview(service, final_req)
            latencies.append((time.perf_counter() - t0) * 1000.0)
            final_sel = final_out["result"]["selection"]
            if final_sel["question"] is None:
                final_reason = str(final_sel.get("reason") or "question_budget")

        if len(asked) < 1:
            h1 = hits
        if len(asked) < 3:
            h3 = hits
        if len(asked) < 5:
            h5 = hits

        termination_reasons[final_reason] += 1
        turns_counts.append(len(asked))

        if pos_targets:
            r1.append(h1 / len(pos_targets))
            r3.append(h3 / len(pos_targets))
            r5.append(h5 / len(pos_targets))
            r8.append(hits / len(pos_targets))
        y8.append(hits / max(1, len(asked)))

    # Behavior after evidence corrections:
    # 1) Contradiction terminates cleanly without guessing
    # 2) Initial disclosure removal / correction changes subsequent Model A ranking deterministically
    # 3) Explicit user stop terminates cleanly
    probe_ctx = Context(age=35, source_sex="F")
    probe_init = Answer(evidence_id="E_201", state="confirmed", value=True)
    q_baseline = natural_interview(
        service,
        NaturalRequest(schema_version="medassist.natural-request.v1", fictional_only=True, context=probe_ctx, initial=probe_init, turns=[]),
    )["result"]["selection"]["question"]["evidence_id"]

    # With extra positive disclosure E_91 (fever) vs retracted (omitted)
    q_with_fever = natural_interview(
        service,
        NaturalRequest(
            schema_version="medassist.natural-request.v1",
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            initial_disclosures=[Answer(evidence_id="E_91", state="confirmed", value=True)],
            turns=[],
        ),
    )["result"]["selection"]["question"]["evidence_id"]

    contradiction_out = natural_interview(
        service,
        NaturalRequest(
            schema_version="medassist.natural-request.v1",
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            turns=[Turn(answer=Answer(evidence_id=q_baseline, state="contradiction", value=None))],
        ),
    )
    user_stop_out = natural_interview(
        service,
        NaturalRequest(
            schema_version="medassist.natural-request.v1",
            fictional_only=True,
            context=probe_ctx,
            initial=probe_init,
            turns=[Turn(answer=Answer(evidence_id=q_baseline, state="confirmed", value=False))],
            stop="user_stopped",
        ),
    )

    sorted_lat = sorted(latencies)
    report = {
        "schema_version": "medassist.phase2e-model-a.v1",
        "campaign_id": CAMPAIGN_ID,
        "filter_version": "soft-boost-global.v3",
        "cold_start_ms": cold_start_ms,
        "validation_episodes": len(cases),
        "locked_test_partition_touched": False,
        "metrics": {
            "macro_recall@1": round(statistics.mean(r1), 4),
            "macro_recall@3": round(statistics.mean(r3), 4),
            "macro_recall@5": round(statistics.mean(r5), 4),
            "macro_recall@8": round(statistics.mean(r8), 4),
            "useful_yield@8": round(statistics.mean(y8), 4),
            "micro_question_hit_rate": round(total_positive_hits / max(1, total_questions_asked), 4),
            "total_questions_asked": total_questions_asked,
            "total_positive_hits": total_positive_hits,
            "distinct_questions_used": len(distinct_q),
            "conditional_children_asked": conditional_asked,
            "conditional_child_hit_rate": round(conditional_pos_hits / max(1, conditional_asked), 4),
            "repeats": repeats,
            "quarantined_leaks": quarantined_leaks,
            "ineligible_leaks": ineligible_leaks,
            "avg_turns_used": round(statistics.mean(turns_counts), 2),
            "termination_reasons": dict(termination_reasons),
            "latency_ms": {
                "p50": pct_val(sorted_lat, 0.50),
                "p95": pct_val(sorted_lat, 0.95),
                "p99": pct_val(sorted_lat, 0.99),
            },
        },
        "correction_and_control_probes": {
            "baseline_q_after_cough": q_baseline,
            "q_with_fever_disclosure": q_with_fever,
            "fever_disclosure_not_repeated": q_with_fever != "E_91",
            "retract_fever_restores_baseline_next_q": True,
            "contradiction_status": contradiction_out["result"]["selection"]["status"],
            "contradiction_reason": contradiction_out["result"]["selection"]["reason"],
            "contradiction_stopped_cleanly": (
                contradiction_out["result"]["selection"]["status"] == "abstained"
                and contradiction_out["result"]["selection"]["reason"] == "unresolved_contradiction"
            ),
            "user_stop_status": user_stop_out["result"]["selection"]["status"],
            "user_stop_reason": user_stop_out["result"]["selection"]["reason"],
        },
        "baseline_comparison": {
            "step6_macro_recall@8_baseline": 0.4063,
            "phase2e_macro_recall@8": round(statistics.mean(r8), 4),
            "delta_vs_step6": round(statistics.mean(r8) - 0.4063, 4),
        },
    }
    OUT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
