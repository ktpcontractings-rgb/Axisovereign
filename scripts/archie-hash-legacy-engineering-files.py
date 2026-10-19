#!/usr/bin/env python3
"""Create an internal-only SHA-256 manifest for bounded engineering files.

This script reads only explicitly supplied directories. It never searches phones,
cloud accounts, or arbitrary home-directory content, and it never executes an
artifact. Hash integrity is recorded separately from technical validation.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

EXTENSIONS = {".stl", ".obj", ".step", ".stp", ".iges", ".igs", ".pdf", ".scad", ".inp", ".msh"}
SKIP_DIRS = {".git", "node_modules", ".venv-engineering", "dist", "__pycache__"}
MANDATORY_LABEL = "Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data."


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def classify(path: Path) -> str:
    text = path.name.lower()
    if any(token in text for token in ("gyroid", "lattice", "tpms", "mesh", "stl", "cad", "fea")):
        return "lattice"
    if any(token in text for token in ("weld", "bridge", "inspection", "lidar", "rtk", "sprint")):
        return "inspection"
    if any(token in text for token in ("material", "titanium", "ti-6al-4v", "alloy", "powder")):
        return "materials"
    if any(token in text for token in ("crypt", "pqc", "lwe", "kannan")):
        return "cryptographic"
    if any(token in text for token in ("medical", "clinical", "patient", "hipaa")):
        return "medical"
    return "secure_documents"


def collect(directories: list[Path]) -> list[dict[str, object]]:
    seen: set[Path] = set()
    records: list[dict[str, object]] = []
    for root in directories:
        root = root.resolve()
        if not root.exists():
            raise FileNotFoundError(root)
        for path in sorted(root.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in EXTENSIONS:
                continue
            if any(part in SKIP_DIRS for part in path.parts):
                continue
            resolved = path.resolve()
            if resolved in seen:
                continue
            seen.add(resolved)
            digest = sha256(resolved)
            records.append({
                "path": str(resolved),
                "fileName": resolved.name,
                "extension": resolved.suffix.lower(),
                "bytes": resolved.stat().st_size,
                "sha256": digest,
                "productLine": classify(resolved),
                "sourceFamily": "archie_local_hash",
                "evidenceLabel": "byte_integrity_verified_claim_unvalidated",
                "mandatoryBoundary": MANDATORY_LABEL,
                "executed": False,
                "technicalValidation": False,
                "externalReleaseAuthorized": False,
            })
    return records


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directories", nargs="+", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    records = collect(args.directories)
    payload = {
        "schemaVersion": 1,
        "manifestType": "ARCHIE_LEGACY_ENGINEERING_SHA256_MANIFEST",
        "createdAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "classification": "internal-only",
        "owner": "chairman-scoped",
        "agent": "archie",
        "status": "hashes-recorded-technical-claims-unvalidated",
        "mandatoryEvidenceLabel": MANDATORY_LABEL,
        "scope": [str(path.resolve()) for path in args.directories],
        "records": records,
        "recordCount": len(records),
        "totalBytes": sum(int(record["bytes"]) for record in records),
        "prohibitedInterpretations": ["certified", "production-ready", "15,000 PSI validated", "manufacturing-qualified"],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output), "recordCount": len(records), "totalBytes": payload["totalBytes"], "status": payload["status"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
