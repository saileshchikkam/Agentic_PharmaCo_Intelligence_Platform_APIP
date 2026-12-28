# -*- coding: utf-8 -*-
"""
Phase 2C Lightweight Semantic Encoder Benchmark (CPU ONNX Runtime).

Evaluates 3 locally executable ONNX encoders strictly on dev/val (independent_test untouched):
  1. Xenova/all-MiniLM-L6-v2 (mean pooling, 384-dim)
  2. Xenova/bge-small-en-v1.5 (CLS pooling, 384-dim)
  3. Xenova/sapbert-from-pubmedbert-fulltext (CLS pooling, 768-dim biomedical UMLS encoder)

Stores downloaded ONNX weights outside Git under C:/apip_research/semantic_models/
and logs Retrieval Recall@K, Prototype Exact/Micro-F1, Dense LinearSVC Exact/Micro-F1,
OOS rejection FPR, ONNX file size, CPU latency (ms/item), and peak RSS memory (psutil).
"""
import json
import os
import re
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
import psutil
from huggingface_hub import hf_hub_download
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.multiclass import OneVsRestClassifier
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.svm import LinearSVC
from tokenizers import Padding, Tokenizer, Truncation

ROOT = Path(__file__).resolve().parent.parent
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
TAX_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
CACHE_DIR = Path("C:/apip_research/semantic_models")
OUT_REPORT = ROOT / "docs/evaluation/medassist-phase2c-encoder-benchmark.json"
QUARANTINED = {"E_69", "E_37", "E_118", "E_123", "E_87"}

CANDIDATES = [
    {
        "name": "all-MiniLM-L6-v2",
        "repo_id": "Xenova/all-MiniLM-L6-v2",
        "onnx_file": "onnx/model_quantized.onnx",
        "pooling": "mean",
        "license": "Apache-2.0",
        "domain": "general",
    },
    {
        "name": "bge-small-en-v1.5",
        "repo_id": "Xenova/bge-small-en-v1.5",
        "onnx_file": "onnx/model_quantized.onnx",
        "pooling": "cls",
        "license": "MIT",
        "domain": "general_retrieval",
    },
    {
        "name": "SapBERT-PubMedBERT-fulltext",
        "repo_id": "Xenova/sapbert-from-pubmedbert-fulltext",
        "onnx_file": "onnx/model_quantized.onnx",
        "pooling": "cls",
        "license": "MIT",
        "domain": "biomedical_umls",
    },
]

CLAUSE_SPLIT_RE = re.compile(
    r"(?:\s*[.;!?]+\s*|\s*,\s+(?:and\s+|plus\s+|along\s+with\s+|alongside\s+|in\s+addition\s+to\s+|with\s+|as\s+well\s+as\s+)?|\s+\b(?:and\s+also|and|plus|along\s+with|alongside|in\s+addition\s+to|accompanied\s+by|as\s+well\s+as|combined\s+with|on\s+top\s+of|besides)\b\s+)",
    re.I,
)
TEMPORAL_PREAMBLE = re.compile(
    r"^(?:over (?:the )?(?:last|past) (?:several|few|\d+|two|three|four) (?:hours?|days?|weeks?|months?)|across (?:the )?(?:course of )?(?:today|today's course|recent evaluation)|at the present time|since (?:yesterday(?: morning)?|this morning|morning)|all (?:morning|afternoon|evening|day)|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|intermittently throughout today|in (?:recent|the last) (?:hours?|days?|weeks?)|currently|presently|lately|recently|honestly|currently reporting)$",
    re.I,
)


def split_clauses_bench(text: str) -> list[str]:
    parts = [p.strip() for p in CLAUSE_SPLIT_RE.split(text) if p and p.strip()]
    out = []
    for p in parts:
        c = re.sub(r"^(?:currently reporting|all afternoon|lately|noting|currently presenting with)\s+", "", p, flags=re.I).strip()
        c = re.sub(r"\s+(?:keeps hanging around|kicking in now and then|persisting over recent hours|during evaluation)\.?$", "", c, flags=re.I).strip()
        if c and not TEMPORAL_PREAMBLE.match(c):
            out.append(c)
    return out or [text.strip()]


class OnnxSentenceEncoder:
    def __init__(self, repo_id: str, onnx_file: str, pooling: str, local_dir: Path):
        local_dir.mkdir(parents=True, exist_ok=True)
        tok_path = hf_hub_download(repo_id=repo_id, filename="tokenizer.json", local_dir=str(local_dir))
        mdl_path = hf_hub_download(repo_id=repo_id, filename=onnx_file, local_dir=str(local_dir))
        self.model_size_mb = round(Path(mdl_path).stat().st_size / (1024 * 1024), 2)
        self.tokenizer = Tokenizer.from_file(tok_path)
        self.tokenizer.truncation = Truncation(max_length=128)
        self.tokenizer.padding = Padding(pad_id=0, pad_token="[PAD]")
        self.compiled_tokenizer = self.tokenizer.compile()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(mdl_path, sess_options=opts, providers=["CPUExecutionProvider"])
        self.input_names = {i.name for i in self.session.get_inputs()}
        self.pooling = pooling

    def encode(self, texts: list[str], batch_size: int = 64) -> np.ndarray:
        if not texts:
            return np.zeros((0, 384), dtype=np.float32)
        all_vecs = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            encs = self.compiled_tokenizer.encode_batch(batch)
            ids = np.array([e.ids for e in encs], dtype=np.int64)
            mask = np.array([e.attention_mask for e in encs], dtype=np.int64)
            feed = {"input_ids": ids, "attention_mask": mask}
            if "token_type_ids" in self.input_names:
                feed["token_type_ids"] = np.zeros_like(ids, dtype=np.int64)
            out = self.session.run(None, feed)[0]  # (B, L, D)
            if self.pooling == "cls":
                emb = out[:, 0, :]
            else:
                m = mask[..., None].astype(np.float32)
                emb = np.sum(out * m, axis=1) / np.clip(np.sum(m, axis=1), 1e-9, None)
            norms = np.linalg.norm(emb, axis=1, keepdims=True)
            emb = emb / np.clip(norms, 1e-9, None)
            all_vecs.append(emb.astype(np.float32))
        return np.vstack(all_vecs)


def main():
    t0 = time.perf_counter()
    proc = psutil.Process(os.getpid())
    tax = json.loads(TAX_PATH.read_text(encoding="utf-8"))
    train_raw = json.loads((CORPUS_DIR / "train.json").read_text(encoding="utf-8"))
    val_raw = json.loads((CORPUS_DIR / "val.json").read_text(encoding="utf-8"))

    # Schema-grounded texts for all 218 fields (using ONLY schema metadata + train.json; zero val/dev stems)
    active_fields = tax["active_fields"]
    all_218_ids = [d["evidence_id"] for d in active_fields]
    bool_ids = sorted([d["evidence_id"] for d in active_fields if d["data_type"] == "B"])
    bool_set = set(bool_ids)

    proto_texts_by_eid = defaultdict(list)
    for d in active_fields:
        eid = d["evidence_id"]
        q = re.sub(r"[?:]+$", "", d["question_en"]).strip()
        disp = d.get("display_name", "")
        tags = ", ".join(d.get("semantic_tags", []))
        proto_texts_by_eid[eid].append(f"{disp}. {q}. {tags}".strip())

    # Add held training-only stems (maximum 3 diverse stems per field for compact dense training)
    seen_train_stems = defaultdict(list)
    for item in train_raw:
        if item.get("category") in ("single_B", "single_C", "single_M"):
            eid = item["evidence_id"]
            if len(seen_train_stems[eid]) < 6:
                seen_train_stems[eid].append(item["text"])
            if len(proto_texts_by_eid[eid]) < 4:
                proto_texts_by_eid[eid].append(item["text"])

    # Training pairs for dense classifier evaluation (distinct single_B train items + taxonomy definitions, sampled compactly so all 3 benchmark in ~2 mins)
    dense_train_texts = []
    dense_train_labels = []
    per_cls_cap = defaultdict(int)
    for d in active_fields:
        if d["data_type"] == "B":
            eid = d["evidence_id"]
            dense_train_texts.append(f"{d.get('display_name','')}. {d['question_en']} {' '.join(d.get('semantic_tags', []))}")
            dense_train_labels.append([eid])
    for item in train_raw:
        if item.get("category") == "single_B":
            eid = item["evidence_id"]
            if per_cls_cap[eid] < 12:
                dense_train_texts.append(item["text"])
                dense_train_labels.append([eid])
                per_cls_cap[eid] += 1

    # OOS negatives from train only
    train_oos_texts = [x["text"] for x in train_raw if x.get("category") in ("oos_unsupported", "ambiguous_control", "quarantined_probe")]

    # Validation partitions (retrieval across ALL 218 single fields + bool/multi + OOS)
    val_single_218 = [x for x in val_raw if x.get("category") in ("single_B", "single_C", "single_M")]
    val_B_and_multi = [x for x in val_raw if x.get("category") in ("single_B", "multi_symptom")]
    val_oos = [x for x in val_raw if x.get("category") in ("oos_unsupported", "ambiguous_control", "quarantined_probe")]

    val_B_clauses = [split_clauses_bench(x["text"]) for x in val_B_and_multi]
    val_B_flat = [c for cl in val_B_clauses for c in cl]

    mlb = MultiLabelBinarizer(classes=bool_ids)
    Y_train_bin = mlb.fit_transform(dense_train_labels)

    results = []
    for cand in CANDIDATES:
        print(f"\n=== Benchmarking {cand['name']} ({cand['repo_id']}) ===", flush=True)
        t_load = time.perf_counter()
        local_dir = CACHE_DIR / cand["name"]
        enc = OnnxSentenceEncoder(cand["repo_id"], cand["onnx_file"], cand["pooling"], local_dir)
        load_s = round(time.perf_counter() - t_load, 2)

        # 1. Precompute averaged L2-normalized prototypes across all 218 active fields
        t_proto = time.perf_counter()
        proto_flat_texts = []
        proto_slices = []
        for eid in all_218_ids:
            s_idx = len(proto_flat_texts)
            proto_flat_texts.extend(proto_texts_by_eid[eid])
            proto_slices.append((s_idx, len(proto_flat_texts)))
        proto_embs_raw = enc.encode(proto_flat_texts)
        proto_matrix = []
        for a, b in proto_slices:
            v = np.mean(proto_embs_raw[a:b], axis=0)
            v = v / max(1e-9, float(np.linalg.norm(v)))
            proto_matrix.append(v)
        P_218 = np.vstack(proto_matrix)  # (218, D)
        proto_s = round(time.perf_counter() - t_proto, 2)

        # 2. Benchmark latency on single + batch val_single_218 retrieval
        t_ret = time.perf_counter()
        V_218 = enc.encode([x["text"] for x in val_single_218], batch_size=64)
        ret_ms_per_item = round(((time.perf_counter() - t_ret) * 1000.0) / len(val_single_218), 3)

        # Single-item latency check (first 40 items one by one)
        t_one = time.perf_counter()
        for txt in [x["text"] for x in val_single_218[:40]]:
            _ = enc.encode([txt], batch_size=1)
        single_ms = round(((time.perf_counter() - t_one) * 1000.0) / 40.0, 2)

        sims_218 = V_218 @ P_218.T  # (654, 218)
        r1 = r3 = r5 = r8 = 0
        for idx_i, item in enumerate(val_single_218):
            target_idx = all_218_ids.index(item["evidence_id"])
            ranked = np.argsort(-sims_218[idx_i])
            if target_idx == ranked[0]:
                r1 += 1
            if target_idx in ranked[:3]:
                r3 += 1
            if target_idx in ranked[:5]:
                r5 += 1
            if target_idx in ranked[:8]:
                r8 += 1
        n218 = len(val_single_218)

        # 3. Train dense LinearSVC on train embeddings -> evaluate single_B + multi_symptom
        t_cls = time.perf_counter()
        X_dense_tr = enc.encode(dense_train_texts, batch_size=64)
        clf = OneVsRestClassifier(LinearSVC(C=1.5, class_weight="balanced", max_iter=2000), n_jobs=4)
        clf.fit(X_dense_tr, Y_train_bin)

        # Also OOS max-similarity rejection AUC on val_B vs val_oos
        V_B_flat = enc.encode(val_B_flat, batch_size=64)
        V_oos = enc.encode([x["text"] for x in val_oos], batch_size=64)
        dec_B = clf.decision_function(V_B_flat)
        prob_B = 1.0 / (1.0 + np.exp(-np.clip(dec_B * 2.0, -30.0, 30.0)))
        dec_OOS = clf.decision_function(V_oos)
        prob_OOS = 1.0 / (1.0 + np.exp(-np.clip(dec_OOS * 2.0, -30.0, 30.0)))

        # Cosine max prototype similarity for OOS vs in-domain
        in_max_cos = np.max(enc.encode([x["text"] for x in val_B_and_multi], batch_size=64) @ P_218.T, axis=1)
        oos_max_cos = np.max(V_oos @ P_218.T, axis=1)
        y_auc = np.concatenate([np.ones(len(in_max_cos)), np.zeros(len(oos_max_cos))])
        s_auc = np.concatenate([in_max_cos, oos_max_cos])
        oos_auc = round(float(roc_auc_score(y_auc, s_auc)), 4)

        best_exact = 0.0
        best_f1 = 0.0
        best_th = 0.45
        best_oos_fpr = 1.0
        for th in (0.35, 0.42, 0.48, 0.54):
            ptr = 0
            tp = fp = fn = exact = 0
            for item, cl in zip(val_B_and_multi, val_B_clauses):
                preds = set()
                for _c in cl:
                    row = prob_B[ptr]
                    ptr += 1
                    top_i = int(np.argmax(row))
                    if row[top_i] >= th:
                        preds.add(bool_ids[top_i])
                exp = {o["evidence_id"] for o in item["expected"]}
                tp += len(preds & exp)
                fp += len(preds - exp)
                fn += len(exp - preds)
                if preds == exp:
                    exact += 1
            p = tp / max(1, tp + fp)
            r = tp / max(1, tp + fn)
            f1 = (2 * p * r) / max(1e-9, p + r)
            ex_acc = exact / len(val_B_and_multi)
            oos_fp = sum(1 for row in prob_OOS if float(np.max(row)) >= th)
            if f1 + 0.5 * ex_acc > best_f1 + 0.5 * best_exact:
                best_exact = ex_acc
                best_f1 = f1
                best_th = th
                best_oos_fpr = oos_fp / max(1, len(val_oos))

        mem_mb = round(proc.memory_info().rss / (1024 * 1024), 2)
        entry = {
            "name": cand["name"],
            "repo_id": cand["repo_id"],
            "license": cand["license"],
            "domain": cand["domain"],
            "pooling": cand["pooling"],
            "embedding_dim": int(P_218.shape[1]),
            "model_size_mb": enc.model_size_mb,
            "load_seconds": load_s,
            "proto_218_seconds": proto_s,
            "batch_ms_per_item": ret_ms_per_item,
            "single_item_ms": single_ms,
            "rss_memory_mb": mem_mb,
            "retrieval_218_val": {
                "total": n218,
                "recall_at_1": round(r1 / n218, 4),
                "recall_at_3": round(r3 / n218, 4),
                "recall_at_5": round(r5 / n218, 4),
                "recall_at_8": round(r8 / n218, 4),
            },
            "dense_svc_val_bool_multi": {
                "best_threshold": best_th,
                "exact_match_pct": round(best_exact * 100, 2),
                "micro_f1": round(best_f1, 4),
                "oos_rejection_auc": oos_auc,
                "oos_fpr_pct_at_th": round(best_oos_fpr * 100, 2),
                "train_eval_seconds": round(time.perf_counter() - t_cls, 2),
            },
            "windows_onnx_compatible": True,
        }
        results.append(entry)
        print(json.dumps(entry, indent=2), flush=True)

    summary = {
        "schema_version": "medassist.phase2c-encoder-benchmark.v1",
        "benchmarked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_duration_seconds": round(time.perf_counter() - t0, 2),
        "candidates": results,
    }
    OUT_REPORT.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("\nSaved benchmark to", OUT_REPORT, flush=True)


if __name__ == "__main__":
    main()
