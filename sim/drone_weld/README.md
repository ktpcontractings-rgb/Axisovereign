# DRONE-WELD-RND simulation environment

This is a hardware-independent, deterministic Python simulator for the AXI exploratory drone/LiDAR micro-weld inspection lane. It generates synthetic reference geometry and synthetic sensor observations only. It does not represent a drone, vendor sensor, physical calibration, flight test, weld acceptance, or production validation.

## Run

From the repository root:

```bash
python3 -m unittest sim.drone_weld.test_simulator -v
python3 -m sim.drone_weld.run_demo
```

The demo writes `demo-output.json` beside the runner. The output contains a scenario hash, model hash, deterministic seed, range residual metrics, and the metrology derivation. All output records are classified `SYNTHETIC`.

## Implemented controls

- fail-closed scenario manifest validation with mission identity, frame, units, seed, revision, and input-hash fields;
- deterministic synthetic plane geometry;
- synthetic range bias, noise, return loss, timing offset/jitter, and motion-error injection;
- declared right-handed rigid transforms between named frames, including transformed synthetic geometry;
- deterministic timing events with offset, drift, jitter, quantization, dropped events, and reorder windows;
- bounded static, translation, rotation, sinusoidal, combined helical-translation-plus-vibration, and abrupt-transition/velocity-spike motion profiles;
- correspondence-based registration residuals with missing-point accounting;
- self-contained synthetic evidence-packet sealing with manifest, model, geometry, result, and SHA-256 integrity records;
- bounded memoization of canonical SHA-256 payloads for repeated geometry and sensor-model hashes;
- immutable sealing-context reuse across a packet batch, with context identity checks during validation;
- synthetic range residual and repeatability metrics;
- `p_max`, `p_nominal`, nominal density, usable density, RSS/bounded error, and effective-spacing calculations;
- Truth Tax validation requiring synthetic classification and mission/run/scenario/model/output provenance;
- deterministic replay: equal manifest, model, geometry, and seed produce equal output hashes.

The expanded regression suite currently covers fifteen checks, including transform residuals, timing drop/reorder determinism, bounded motion profiles, helical-vibration behavior, abrupt directional-transition/velocity-spike behavior, evidence-packet tamper rejection, hash-cache memoization, timed sealing identity, immutable-context mismatch rejection, and packet throughput benchmarking.

Evidence packets can be created with `seal_evidence_packet(...)` and checked with `validate_evidence_packet(...)`. A verified example is stored as `demo-evidence-packet.json`; its packet hash is `0859330dc08c84d510660f0be2ec0ee9e22f207479f4b4955810b09b034dd252`.

The throughput benchmark seals and verifies 64 packets over 144-point synthetic geometries. One observed run reported 2.034 ms average sealing latency, 2.072 ms p95 sealing latency, 0.753 ms average verification latency, 0.763 ms p95 verification latency, and 491.65 sealing packets/second. These are environment-specific software measurements, not deployment performance limits.

For automated CI integration, run:

```bash
python3 -m sim.drone_weld.run_benchmark
```

This writes `benchmark-report.json` using schema `drone-weld-sim-benchmark-v1`. The report includes workload parameters, counts, average/minimum/maximum/p50/p95/p99 latency in nanoseconds and milliseconds, sealing and verification throughput, packet-integrity counts, runtime metadata, and explicit CI interpretation fields. Latency thresholds are intentionally `NOT_SET` until a controlled CI baseline is approved.

The benchmark report also records hash-cache hits, misses, maximum size, current size, and phase-level sealing latency for scenario execution, input materialization, geometry hashing, packet assembly, packet hashing, and packet validation. This allows optimization targets to be identified without changing the packet-integrity contract. With one immutable context reused across the 64-packet batch, one observed run reduced report-level average sealing latency from approximately 2.03 ms to 1.67 ms; repeated controlled runs are still required before treating that as a stable baseline.

The workflow validates the report with the reusable command:

```bash
python3 -m sim.drone_weld.validate_benchmark_report sim/drone_weld/benchmark-report.json
```

The validator fails closed on schema, classification, status, packet-count, uniqueness, or integrity violations. A tampered verification-failure count was rejected during local validation.

## Truth Tax boundary

The simulator must not be used to claim physical sensor capability, point-density sufficiency, drone performance, weld quality, inspection acceptance, regulatory compliance, or production readiness. Numeric values in the demo are deterministic placeholders for exercising software paths. They remain assumptions/synthetic values until replaced by controlled physical calibration, sensor/vendor data, reference artifacts, and approved ground truth.

## Next implementation increments

The setup document calls for additional registration, explicit timing-event reorder/drop models, motion/vibration profiles, calibration/boresight transforms, scenario manifests for SIM-001 through SIM-010, replay manifests, and independent report sealing. Those are intentionally separate increments so each can be reviewed without silently turning synthetic outputs into evidence.
