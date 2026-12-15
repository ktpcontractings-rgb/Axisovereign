# DRONE-WELD-RND Simulation Test Results Summary

**Status:** PASS
**Classification:** SYNTHETIC
**Mission lane:** `DRONE-WELD-RND`
**Scope:** Internal, hardware-independent pre-stage simulation only

## Execution result

The simulator suite was executed with Python `unittest` and completed successfully.

| Metric | Result |
|---|---:|
| Tests collected | 10 |
| Tests passed | 10 |
| Tests failed | 0 |
| Tests skipped | 0 |
| Test errors | 0 |
| Suite status | `OK` |
| Runtime | 0.013 s under trace instrumentation |

## Test inventory

| Test case | Result |
|---|---|
| `test_abrupt_transition_reversal_and_velocity_spike` | PASS |
| `test_declared_motion_profiles_are_bounded` | PASS |
| `test_helical_translation_plus_vibration_profile` | PASS |
| `test_invalid_density_factor_fails_closed` | PASS |
| `test_manifest_rejects_physical_classification` | PASS |
| `test_metrology_derivation_uses_interval_convention` | PASS |
| `test_replay_is_deterministic` | PASS |
| `test_seed_changes_observation_result` | PASS |
| `test_timing_drop_and_reorder_are_deterministic` | PASS |
| `test_transform_and_registration_residuals` | PASS |

## Coverage metrics

Coverage was collected with Python's built-in `trace` module because the external `coverage` package is not installed in the current environment. The trace run used:

```bash
python3 -m trace --count --summary --coverdir=/tmp/drone-weld-trace \
  --module unittest sim.drone_weld.test_simulator
```

| Module | Executable lines reported | Trace line coverage |
|---|---:|---:|
| `sim/drone_weld/simulator.py` | 357 | 100% |
| `sim/drone_weld/test_simulator.py` | 119 | 100% |

This is **line coverage for this test execution**, not branch, mutation, numerical-tolerance, or physical-validation coverage. Branch coverage was not measured.

## Verified behaviors

The suite covers deterministic replay, seeded synthetic observations, metrology interval conventions, invalid-input rejection, named-frame transforms, registration residuals, timing offset/drift/drop/reorder paths, bounded sinusoidal motion, combined helical translation plus vibration, and abrupt directional transition with a transient velocity spike.

## Evidence and boundary controls

All generated values remain classified `SYNTHETIC`. The results do not establish physical LiDAR performance, sensor point-density sufficiency, platform dynamics, drone capability, calibration acceptance, weld detection, weld acceptance, flight readiness, regulatory compliance, production readiness, or customer reliance.

The abrupt-transition and velocity-spike case is a deterministic software-path test. Its declared rates and durations are not measured aircraft or sensor limits.

## Reproduction

From `/home/ubuntu/hive-cc-recovery`:

```bash
python3 -m unittest sim.drone_weld.test_simulator -v
python3 -m trace --count --summary --coverdir=/tmp/drone-weld-trace \
  --module unittest sim.drone_weld.test_simulator
```

## Source artifacts

- Simulator: `sim/drone_weld/simulator.py`
- Tests: `sim/drone_weld/test_simulator.py`
- Package documentation: `sim/drone_weld/README.md`
