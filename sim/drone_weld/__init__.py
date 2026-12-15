"""Hardware-independent DRONE-WELD-RND calibration simulator."""

from .simulator import (
    ManifestError,
    MotionProfile,
    RigidTransform,
    ScenarioManifest,
    SensorModel,
    TimingModel,
    build_synthetic_plane,
    generate_timing_events,
    registration_residuals,
    run_scenario,
    seal_evidence_packet,
    sha256_json,
    transform_geometry,
    validate_evidence_packet,
)

__all__ = [
    "ManifestError",
    "MotionProfile",
    "RigidTransform",
    "ScenarioManifest",
    "SensorModel",
    "TimingModel",
    "build_synthetic_plane",
    "generate_timing_events",
    "registration_residuals",
    "run_scenario",
    "seal_evidence_packet",
    "sha256_json",
    "transform_geometry",
    "validate_evidence_packet",
]
