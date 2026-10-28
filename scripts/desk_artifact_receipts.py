#!/usr/bin/env python3
"""Create SHA-256 retrieval receipts for desk artifacts.

This utility is intentionally local and non-destructive:
- It reads source files in binary mode.
- It never modifies, executes, uploads, or deletes source files.
- It records actual byte length and SHA-256 for every artifact.
- It labels provenance; a hash proves byte identity, not technical truth.
- It emits a canonical manifest and a SHA-256 checksum for that manifest.

Example:
  python3 scripts/desk_artifact_receipts.py \
    --input ./desk-artifacts \
    --output ./desk-receipts \
    --source-label "Axi desk package 2026-10-27" \
    --classification "generated engineering specification"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import platform
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

CHUNK_SIZE = 1024 * 1024
SCRIPT_VERSION = "1.0.0"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def sha256_file(path: Path) -> tuple[str, int]:
    digest = hashlib.sha256()
    byte_count = 0
    with path.open("rb") as stream:
        while True:
            block = stream.read(CHUNK_SIZE)
            if not block:
                break
            digest.update(block)
            byte_count += len(block)
    return digest.hexdigest(), byte_count


def canonical_json(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def safe_relative(path: Path, root: Path) -> str:
    return path.relative_to(root).as_posix()


def iter_files(root: Path, recursive: bool) -> Iterable[Path]:
    candidates = root.rglob("*") if recursive else root.glob("*")
    for path in sorted(candidates):
        if path.is_file() and not path.is_symlink():
            yield path


def build_receipt(
    *,
    artifact_id: str,
    path: Path,
    root: Path,
    source_label: str,
    classification: str,
    retrieved_by: str,
    retrieved_at: str,
    source_reference: str | None,
) -> dict[str, Any]:
    digest, byte_count = sha256_file(path)
    relative_path = safe_relative(path, root)
    stat = path.stat()
    return {
        "schema": "axi-desk-artifact-retrieval-receipt/v1",
        "receiptStatus": "byte_integrity_recorded",
        "artifactId": artifact_id,
        "sourceLabel": source_label,
        "sourceReference": source_reference,
        "relativePath": relative_path,
        "fileName": path.name,
        "mimeType": mimetypes.guess_type(path.name)[0] or "application/octet-stream",
        "byteLength": byte_count,
        "sha256": digest,
        "retrievedAtUtc": retrieved_at,
        "retrievedBy": retrieved_by,
        "classification": classification,
        "sourceFileModifiedAtUtc": datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat().replace("+00:00", "Z"),
        "verificationBoundary": "Hash confirms the bytes read at this path; it does not establish authorship, technical validity, field performance, legal status, or approval.",
        "sourceWasModified": False,
        "sourceWasExecuted": False,
        "sourceWasUploaded": False,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Hash desk artifacts and generate local retrieval receipts.")
    parser.add_argument("--input", required=True, type=Path, help="File or directory containing artifacts to read.")
    parser.add_argument("--output", required=True, type=Path, help="Directory for receipts and manifest output.")
    parser.add_argument("--source-label", required=True, help="Human-readable provenance label for this intake.")
    parser.add_argument("--source-reference", help="Optional session, repository, Vault, or package reference.")
    parser.add_argument("--retrieved-by", default=os.environ.get("USER", "local-operator"), help="Operator or process identity recorded in receipts.")
    parser.add_argument("--classification", default="desk-artifact-not-field-validation", help="Evidence classification label.")
    parser.add_argument("--recursive", action="store_true", help="Recurse into subdirectories when input is a directory.")
    parser.add_argument("--include", action="append", default=[], help="Optional filename suffix filter, repeatable; e.g. --include .json --include .pdf")
    parser.add_argument("--overwrite", action="store_true", help="Allow replacing files in the output directory.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    input_path = args.input.expanduser().resolve()
    output_dir = args.output.expanduser().resolve()

    if not input_path.exists():
        print(f"ERROR: input does not exist: {input_path}", file=sys.stderr)
        return 2
    if input_path == output_dir or output_dir.is_relative_to(input_path):
        print("ERROR: output must not be inside the input path; this prevents receipts from being re-ingested.", file=sys.stderr)
        return 2

    if input_path.is_file():
        root = input_path.parent
        paths = [input_path]
    elif input_path.is_dir():
        root = input_path
        paths = list(iter_files(input_path, args.recursive))
    else:
        print(f"ERROR: input is not a regular file or directory: {input_path}", file=sys.stderr)
        return 2

    if args.include:
        suffixes = tuple(s.lower() for s in args.include)
        paths = [path for path in paths if path.suffix.lower() in suffixes]
    if not paths:
        print("ERROR: no regular files matched the input and filters.", file=sys.stderr)
        return 2

    output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = output_dir / "RETRIEVAL-MANIFEST.json"
    checksum_path = output_dir / "RETRIEVAL-MANIFEST.sha256"
    if not args.overwrite and (manifest_path.exists() or checksum_path.exists()):
        print("ERROR: output manifest already exists; use --overwrite or choose a new output directory.", file=sys.stderr)
        return 2

    retrieved_at = utc_now()
    intake_id = f"DESK-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}-{uuid.uuid4().hex[:8].upper()}"
    receipts: list[dict[str, Any]] = []
    receipt_dir = output_dir / "receipts"
    receipt_dir.mkdir(parents=True, exist_ok=True)

    for index, path in enumerate(paths, start=1):
        artifact_id = f"{intake_id}-A{index:04d}"
        receipt = build_receipt(
            artifact_id=artifact_id,
            path=path,
            root=root,
            source_label=args.source_label,
            classification=args.classification,
            retrieved_by=args.retrieved_by,
            retrieved_at=retrieved_at,
            source_reference=args.source_reference,
        )
        receipt_name = f"{artifact_id}.json"
        (receipt_dir / receipt_name).write_bytes(canonical_json(receipt))
        receipt["receiptFile"] = f"receipts/{receipt_name}"
        receipts.append(receipt)

    manifest = {
        "schema": "axi-desk-artifact-retrieval-manifest/v1",
        "manifestStatus": "byte_integrity_recorded",
        "intakeId": intake_id,
        "generatedAtUtc": retrieved_at,
        "sourceLabel": args.source_label,
        "sourceReference": args.source_reference,
        "retrievedBy": args.retrieved_by,
        "classification": args.classification,
        "inputRoot": str(root),
        "recursive": bool(args.recursive),
        "tool": {"name": "desk_artifact_receipts.py", "version": SCRIPT_VERSION, "python": platform.python_version()},
        "artifactCount": len(receipts),
        "artifacts": receipts,
        "boundaries": [
            "Source files were read only; no source file was modified, executed, uploaded, or deleted.",
            "The manifest records byte identity only; it does not certify technical, legal, physical, security, or commercial claims.",
            "Generated specifications must remain classified as generated artifacts, not field evidence.",
        ],
    }
    # The embedded digest covers the canonical manifest content before the
    # digest field is added; the checksum sidecar covers the exact final file.
    manifest["manifestContentSha256"] = hashlib.sha256(canonical_json(manifest)).hexdigest()
    manifest_bytes = canonical_json(manifest)
    manifest_path.write_bytes(manifest_bytes)
    final_manifest_hash = hashlib.sha256(manifest_bytes).hexdigest()
    checksum_path.write_text(f"{final_manifest_hash}  RETRIEVAL-MANIFEST.json\n", encoding="utf-8")

    print(json.dumps({
        "ok": True,
        "intakeId": intake_id,
        "artifactCount": len(receipts),
        "outputDirectory": str(output_dir),
        "manifest": str(manifest_path),
        "manifestSha256": final_manifest_hash,
        "receiptsDirectory": str(receipt_dir),
        "classification": args.classification,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
