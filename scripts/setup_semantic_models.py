"""Reproducible setup and offline verification for MedAssist BGE ONNX semantic encoder.

Usage:
  Verify existing installation & checksums offline:
    python scripts/setup_semantic_models.py --verify-only

  Install/download model weights outside Git (default C:/apip_research/semantic_models/bge-small-en-v1.5):
    python scripts/setup_semantic_models.py --model-dir C:/apip_research/semantic_models/bge-small-en-v1.5
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = ROOT / "models/medassist_ai/nlu/semantic-encoder-manifest.json"
REQUIREMENTS_PATH = ROOT / "models/medassist_ai/nlu/requirements-nlu.txt"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().upper()


def check_pinned_packages() -> list[dict]:
    results = []
    for raw in REQUIREMENTS_PATH.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "==" not in line:
            continue
        pkg, expected = line.split("==", 1)
        try:
            installed = importlib.metadata.version(pkg)
            ok = installed == expected
        except importlib.metadata.PackageNotFoundError:
            installed = None
            ok = False
        results.append({"package": pkg, "expected": expected, "installed": installed, "exact_match": ok})
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Setup/verify MedAssist BGE ONNX semantic model.")
    parser.add_argument(
        "--model-dir",
        default=os.environ.get("MEDASSIST_BGE_DIR", r"C:\apip_research\semantic_models\bge-small-en-v1.5"),
        help="Target directory outside Git for cached ONNX weights.",
    )
    parser.add_argument("--verify-only", action="store_true", help="Do not download; verify offline artifacts only.")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    model_dir = Path(args.model_dir)
    pkg_status = check_pinned_packages()

    if not args.verify_only:
        from huggingface_hub import hf_hub_download

        model_dir.mkdir(parents=True, exist_ok=True)
        for entry in manifest["files"]:
            hf_hub_download(
                repo_id=manifest["repo_id"],
                filename=entry["path"],
                local_dir=str(model_dir),
            )

    file_checks = []
    checksum_ok = True
    for entry in manifest["files"]:
        fpath = model_dir / entry["path"]
        exists = fpath.exists()
        actual_sha = sha256_file(fpath) if exists else None
        matched = bool(exists and actual_sha == entry["sha256"].upper())
        if not matched:
            checksum_ok = False
        file_checks.append(
            {
                "file": entry["path"],
                "exists": exists,
                "size_mb": round(fpath.stat().st_size / (1024 * 1024), 2) if exists else 0.0,
                "expected_sha256": entry["sha256"].upper(),
                "actual_sha256": actual_sha,
                "checksum_match": matched,
            }
        )

    smoke_ok = False
    smoke_ms = None
    smoke_dim = None
    smoke_error = None
    if checksum_ok:
        try:
            sys.path.insert(0, str(ROOT / "server"))
            from semantic_embedder import BgeOnnxWorker

            t0 = time.perf_counter()
            worker = BgeOnnxWorker(model_dir=str(model_dir), max_length=int(manifest.get("max_length", 128)))
            vecs = worker.embed_batch(["persistent dry cough and fever"])
            smoke_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            smoke_dim = int(vecs.shape[1]) if vecs.ndim == 2 else 0
            smoke_ok = vecs.shape == (1, int(manifest.get("embedding_dim", 384)))
        except Exception as exc:
            smoke_error = str(exc)

    summary = {
        "schema_version": "medassist.semantic-setup-check.v1",
        "repo_id": manifest["repo_id"],
        "license": manifest["license"],
        "model_dir": str(model_dir),
        "offline_verify_only": args.verify_only,
        "all_packages_exact": all(p["exact_match"] for p in pkg_status),
        "packages": pkg_status,
        "all_checksums_valid": checksum_ok,
        "files": file_checks,
        "onnx_smoke_ok": smoke_ok,
        "onnx_smoke_dim": smoke_dim,
        "onnx_smoke_ms": smoke_ms,
        "onnx_smoke_error": smoke_error,
    }
    print(json.dumps(summary, indent=2))
    return 0 if (checksum_ok and smoke_ok and all(p["exact_match"] for p in pkg_status)) else 1


if __name__ == "__main__":
    raise SystemExit(main())
