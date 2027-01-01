"""Persistent CPU ONNX semantic embedder worker for MedAssist NLU.

Reads NDJSON lines from stdin:
  {"texts": ["..."]}
Writes NDJSON lines to stdout:
  {"embeddings": [[...384 floats...]], "rss_mb": 123.4, "elapsed_ms": 4.2}

Emits {"ready": true, "model": "bge-small-en-v1.5", "dim": 384, "rss_mb": ...}
immediately once the tokenizer and ONNX session finish initializing.
"""

from __future__ import annotations

import json
import os
import sys
import time
from typing import List

import numpy as np
import onnxruntime as ort
import psutil
from tokenizers import Padding, Tokenizer, Truncation


DEFAULT_MODEL_DIR = os.environ.get(
    "MEDASSIST_BGE_DIR",
    r"C:\apip_research\semantic_models\bge-small-en-v1.5",
)


class BgeOnnxWorker:
    """Loads quantized bge-small-en-v1.5 ONNX weights once per worker process."""

    def __init__(self, model_dir: str = DEFAULT_MODEL_DIR, max_length: int = 128) -> None:
        tok_path = os.path.join(model_dir, "tokenizer.json")
        onnx_path = os.path.join(model_dir, "onnx", "model_quantized.onnx")
        if not os.path.exists(onnx_path):
            onnx_path = os.path.join(model_dir, "model_quantized.onnx")
        if not os.path.exists(tok_path) or not os.path.exists(onnx_path):
            raise FileNotFoundError(f"BGE ONNX artifacts not found under {model_dir}")

        tokenizer = Tokenizer.from_file(tok_path)
        tokenizer.truncation = Truncation(max_length=max_length)
        tokenizer.padding = None
        self.compiled = tokenizer.compile()

        sess_options = ort.SessionOptions()
        sess_options.intra_op_num_threads = 4
        sess_options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            onnx_path,
            sess_options=sess_options,
            providers=["CPUExecutionProvider"],
        )
        self.input_names = {inp.name for inp in self.session.get_inputs()}
        self.proc = psutil.Process(os.getpid())

    def rss_mb(self) -> float:
        return round(self.proc.memory_info().rss / (1024 * 1024), 2)

    def embed_batch(self, texts: List[str], batch_size: int = 64) -> np.ndarray:
        if not texts:
            return np.zeros((0, 384), dtype=np.float32)

        # Embed each unpadded sequence independently (batch=1) so INT8 dynamic activation
        # scaling cannot shift embeddings depending on co-batched padding lengths.
        vecs: List[np.ndarray] = []
        for start in range(0, len(texts), batch_size):
            batch = texts[start : start + batch_size]
            encodings = self.compiled.encode_batch(batch)
            for enc in encodings:
                input_ids = np.array([enc.ids], dtype=np.int64)
                attention_mask = np.array([enc.attention_mask], dtype=np.int64)
                feeds = {
                    "input_ids": input_ids,
                    "attention_mask": attention_mask,
                }
                if "token_type_ids" in self.input_names:
                    feeds["token_type_ids"] = np.zeros_like(input_ids, dtype=np.int64)
                outputs = self.session.run(None, feeds)
                # bge-small-en-v1.5 uses normalized CLS pooling from last_hidden_state[:, 0, :].
                cls_vec = np.asarray(outputs[0][0, 0, :], dtype=np.float32)
                norm = max(float(np.linalg.norm(cls_vec)), 1e-12)
                vecs.append(cls_vec / norm)

        return np.vstack(vecs)


def main() -> int:
    try:
        worker = BgeOnnxWorker()
    except Exception as exc:  # pragma: no cover - startup failure reporting
        sys.stdout.write(json.dumps({"ready": False, "error": str(exc)}) + "\n")
        sys.stdout.flush()
        return 1

    sys.stdout.write(
        json.dumps(
            {
                "ready": True,
                "model": "bge-small-en-v1.5",
                "dim": 384,
                "rss_mb": worker.rss_mb(),
            }
        )
        + "\n"
    )
    sys.stdout.flush()

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            payload = json.loads(line)
            if payload.get("cmd") == "shutdown":
                break
            texts = [str(t) for t in payload.get("texts", [])]
            t0 = time.perf_counter()
            vecs = worker.embed_batch(texts)
            elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            out = {
                "embeddings": np.round(vecs, 6).tolist(),
                "rss_mb": worker.rss_mb(),
                "elapsed_ms": elapsed_ms,
            }
        except Exception as exc:
            out = {"error": str(exc)}
        sys.stdout.write(json.dumps(out) + "\n")
        sys.stdout.flush()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
