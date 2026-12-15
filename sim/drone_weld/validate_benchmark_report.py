from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

EXPECTED_SCHEMA = "drone-weld-sim-benchmark-v1"


def validate_report(report: dict[str, Any]) -> None:
    if report.get("schema") != EXPECTED_SCHEMA:
        raise ValueError(f"unexpected schema: {report.get('schema')!r}")
    if report.get("classification") != "SYNTHETIC":
        raise ValueError("benchmark report must be classified SYNTHETIC")
    if report.get("status") != "PASS":
        raise ValueError("benchmark report status is not PASS")
    counts = report.get("counts", {})
    requested = counts.get("packets_requested")
    if not isinstance(requested, int) or requested <= 0:
        raise ValueError("packets_requested must be a positive integer")
    if counts.get("packets_sealed") != requested:
        raise ValueError("not all requested packets were sealed")
    if counts.get("packets_verified") != requested:
        raise ValueError("not all requested packets were verified")
    if counts.get("verification_failures") != 0:
        raise ValueError("verification failures were reported")
    if counts.get("unique_packet_hashes") != requested:
        raise ValueError("packet hashes are not unique")
    integrity = report.get("integrity", {})
    if integrity.get("all_packets_classified_synthetic") is not True:
        raise ValueError("packet classification integrity check failed")
    if integrity.get("all_packets_hash_verified") is not True:
        raise ValueError("packet hash integrity check failed")


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("benchmark-report.json")
    try:
        validate_report(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"DRONE-WELD-RND benchmark validation: FAIL: {exc}", file=sys.stderr)
        return 1
    print(f"DRONE-WELD-RND benchmark validation: PASS ({path})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
