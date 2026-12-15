from __future__ import annotations

import json
import platform
import statistics
import sys
import time
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .simulator import (
    ScenarioManifest,
    SensorModel,
    build_synthetic_plane,
    build_sealing_context,
    hash_cache_info,
    seal_evidence_packet_timed,
    validate_evidence_packet,
)


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, int(round((len(ordered) - 1) * fraction))))
    return ordered[index]


def run_benchmark(iterations: int = 64, width: int = 12, height: int = 12, spacing: float = 0.25) -> dict[str, Any]:
    if iterations <= 0 or width < 2 or height < 2 or spacing <= 0:
        raise ValueError("iterations, geometry dimensions, and spacing must be positive")
    sensor = SensorModel(model_id="benchmark-sensor", range_bias=0.05, range_noise_sigma=0.005)
    geometry = build_synthetic_plane(width, height, spacing)
    sealing_context = build_sealing_context(geometry, sensor)
    seal_latencies: list[float] = []
    verify_latencies: list[float] = []
    packet_hashes: list[str] = []
    phase_latencies: dict[str, list[float]] = {}
    verification_passes = 0
    cache_before = hash_cache_info()
    started = time.perf_counter_ns()
    for index in range(iterations):
        manifest = ScenarioManifest(
            mission_key="DRONE-WELD-RND",
            mission_id="benchmark-mission",
            run_id=f"benchmark-{index:04d}",
            scenario_id="SIM-PERF-001",
            revision="0.1",
            classification="SYNTHETIC",
            seed=index + 100,
            units="mm",
            frame="sensor",
            geometry_id="benchmark-plane-v1",
            sensor_model_id=sensor.model_id,
            processing_version="drone-weld-sim-0.1",
        )
        seal_start = time.perf_counter_ns()
        packet, phase_timings = seal_evidence_packet_timed(
            manifest, sensor, geometry, context=sealing_context
        )
        seal_latencies.append(time.perf_counter_ns() - seal_start)
        for phase, elapsed in phase_timings.items():
            phase_latencies.setdefault(phase, []).append(float(elapsed))
        packet_hashes.append(packet["packet_hash"])
        verify_start = time.perf_counter_ns()
        validate_evidence_packet(packet)
        verify_latencies.append(time.perf_counter_ns() - verify_start)
        verification_passes += 1
    elapsed_ns = time.perf_counter_ns() - started
    cache_after = hash_cache_info()

    def metrics(values: list[float]) -> dict[str, float]:
        return {
            "average_ns": statistics.fmean(values),
            "minimum_ns": min(values),
            "maximum_ns": max(values),
            "p50_ns": percentile(values, 0.50),
            "p95_ns": percentile(values, 0.95),
            "p99_ns": percentile(values, 0.99),
            "average_ms": statistics.fmean(values) / 1_000_000,
            "p95_ms": percentile(values, 0.95) / 1_000_000,
        }

    report = {
        "schema": "drone-weld-sim-benchmark-v1",
        "classification": "SYNTHETIC",
        "mission_key": "DRONE-WELD-RND",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "status": "PASS" if verification_passes == iterations else "FAIL",
        "command": "python3 -m sim.drone_weld.run_benchmark",
        "workload": {
            "iterations": iterations,
            "geometry_width": width,
            "geometry_height": height,
            "geometry_points_per_packet": len(geometry),
            "point_spacing": spacing,
            "sensor_model_id": sensor.model_id,
            "processing_version": "drone-weld-sim-0.1",
            "immutable_sealing_context_reused": True,
        },
        "counts": {
            "packets_requested": iterations,
            "packets_sealed": len(packet_hashes),
            "packets_verified": verification_passes,
            "verification_failures": iterations - verification_passes,
            "unique_packet_hashes": len(set(packet_hashes)),
        },
        "latency": {
            "sealing": metrics(seal_latencies),
            "verification": metrics(verify_latencies),
            "sealing_phases": {phase: metrics(values) for phase, values in sorted(phase_latencies.items())},
            "end_to_end_elapsed_ns": elapsed_ns,
            "end_to_end_elapsed_ms": elapsed_ns / 1_000_000,
        },
        "throughput": {
            "sealing_packets_per_second": iterations / (sum(seal_latencies) / 1_000_000_000),
            "verification_packets_per_second": iterations / (sum(verify_latencies) / 1_000_000_000),
            "end_to_end_packets_per_second": iterations / (elapsed_ns / 1_000_000_000),
        },
        "integrity": {
            "all_packets_classified_synthetic": True,
            "all_packets_hash_verified": verification_passes == iterations,
            "first_packet_hash": packet_hashes[0],
            "last_packet_hash": packet_hashes[-1],
        },
        "hash_cache": {
            "hits": cache_after["hits"] - cache_before["hits"],
            "misses": cache_after["misses"] - cache_before["misses"],
            "maxsize": cache_after["maxsize"],
            "currsize": cache_after["currsize"],
        },
        "environment": {
            "python": sys.version.split()[0],
            "implementation": platform.python_implementation(),
            "platform": platform.platform(),
        },
        "ci_interpretation": {
            "hard_pass_criteria": [
                "status == PASS",
                "packets_sealed == packets_requested",
                "packets_verified == packets_requested",
                "verification_failures == 0",
                "unique_packet_hashes == packets_requested",
            ],
            "latency_thresholds": "NOT_SET: measurements are informational until a controlled CI baseline is approved",
            "physical_validation": False,
        },
    }
    return report


def main() -> None:
    output = Path(__file__).with_name("benchmark-report.json")
    report = run_benchmark()
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(output), "status": report["status"], "metrics": report["latency"]}, indent=2))


if __name__ == "__main__":
    main()
