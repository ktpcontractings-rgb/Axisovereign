from __future__ import annotations

from dataclasses import asdict, dataclass, field
import hashlib
import json
import math
import random
import time
from functools import lru_cache
from typing import Any, Iterable


class ManifestError(ValueError):
    """Raised when a scenario cannot be safely executed."""


@dataclass(frozen=True)
class ScenarioManifest:
    mission_key: str
    mission_id: str
    run_id: str
    scenario_id: str
    revision: str
    classification: str
    seed: int
    units: str
    frame: str
    geometry_id: str
    sensor_model_id: str
    processing_version: str
    timeout_seconds: int = 15
    input_hashes: tuple[str, ...] = ()

    def validate(self) -> None:
        required = {
            "mission_key": self.mission_key,
            "mission_id": self.mission_id,
            "run_id": self.run_id,
            "scenario_id": self.scenario_id,
            "revision": self.revision,
            "classification": self.classification,
            "units": self.units,
            "frame": self.frame,
            "geometry_id": self.geometry_id,
            "sensor_model_id": self.sensor_model_id,
            "processing_version": self.processing_version,
        }
        missing = [name for name, value in required.items() if not value]
        if missing:
            raise ManifestError(f"missing manifest fields: {', '.join(missing)}")
        if self.mission_key != "DRONE-WELD-RND":
            raise ManifestError("unsupported mission key")
        if self.classification != "SYNTHETIC":
            raise ManifestError("simulation inputs must be classified SYNTHETIC")
        if not isinstance(self.seed, int):
            raise ManifestError("deterministic integer seed is required")
        if self.timeout_seconds <= 0:
            raise ManifestError("timeout must be positive")
        if not self.units or not self.frame:
            raise ManifestError("units and coordinate frame are required")
        if any(len(h) != 64 for h in self.input_hashes):
            raise ManifestError("input hashes must be SHA-256 hex strings")

    def to_json(self) -> dict[str, Any]:
        self.validate()
        return asdict(self) | {"input_hashes": list(self.input_hashes)}


@dataclass(frozen=True)
class SensorModel:
    model_id: str
    range_bias: float = 0.0
    range_noise_sigma: float = 0.0
    angular_resolution_rad: float = 0.001
    angular_bias_rad: float = 0.0
    return_probability: float = 1.0
    timestamp_offset: float = 0.0
    timestamp_jitter_sigma: float = 0.0
    motion_error_sigma: float = 0.0

    def validate(self) -> None:
        if not self.model_id:
            raise ManifestError("sensor model identity is required")
        if self.angular_resolution_rad <= 0:
            raise ManifestError("angular resolution must be positive")
        if not 0 <= self.return_probability <= 1:
            raise ManifestError("return probability must be between 0 and 1")
        if self.range_noise_sigma < 0 or self.timestamp_jitter_sigma < 0 or self.motion_error_sigma < 0:
            raise ManifestError("noise terms cannot be negative")


@dataclass(frozen=True)
class SealingContext:
    """Immutable canonical inputs for one synthetic packet-sealing batch."""

    geometry_payload: bytes
    sensor_model_payload: bytes
    geometry_digest: str
    sensor_model_digest: str


def _canonical_json_bytes(value: Any) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")


@lru_cache(maxsize=128)
def _sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def sha256_json(value: Any) -> str:
    return _sha256_bytes(_canonical_json_bytes(value))


def geometry_hash(geometry: list[dict[str, Any]]) -> str:
    return sha256_json(geometry)


def sensor_model_hash(sensor: SensorModel) -> str:
    return sha256_json(asdict(sensor))


def build_sealing_context(geometry: list[dict[str, Any]], sensor: SensorModel) -> SealingContext:
    sensor.validate()
    geometry_payload = _canonical_json_bytes(geometry)
    sensor_model_payload = _canonical_json_bytes(asdict(sensor))
    return SealingContext(
        geometry_payload=geometry_payload,
        sensor_model_payload=sensor_model_payload,
        geometry_digest=_sha256_bytes(geometry_payload),
        sensor_model_digest=_sha256_bytes(sensor_model_payload),
    )


def hash_cache_info() -> dict[str, int]:
    info = _sha256_bytes.cache_info()
    return {"hits": info.hits, "misses": info.misses, "maxsize": info.maxsize or 0, "currsize": info.currsize}


def build_synthetic_plane(width: int, height: int, spacing: float, z: float = 0.0) -> list[dict[str, Any]]:
    if width < 2 or height < 2 or spacing <= 0:
        raise ValueError("plane dimensions and spacing must be positive")
    points: list[dict[str, Any]] = []
    for row in range(height):
        for col in range(width):
            points.append({
                "point_id": f"P-{row:04d}-{col:04d}",
                "x": round(col * spacing, 12),
                "y": round(row * spacing, 12),
                "z": round(z, 12),
                "normal": [0.0, 0.0, 1.0],
            })
    return points


@dataclass(frozen=True)
class RigidTransform:
    """Synthetic right-handed Z-Y-X transform between declared frames."""

    transform_id: str
    source_frame: str
    target_frame: str
    tx: float = 0.0
    ty: float = 0.0
    tz: float = 0.0
    roll_rad: float = 0.0
    pitch_rad: float = 0.0
    yaw_rad: float = 0.0

    def validate(self) -> None:
        if not self.transform_id or not self.source_frame or not self.target_frame:
            raise ManifestError("transform identity and source/target frames are required")
        if self.source_frame == self.target_frame:
            raise ManifestError("source and target frames must differ")

    def _rotation(self) -> tuple[tuple[float, float, float], ...]:
        cr, sr = math.cos(self.roll_rad), math.sin(self.roll_rad)
        cp, sp = math.cos(self.pitch_rad), math.sin(self.pitch_rad)
        cy, sy = math.cos(self.yaw_rad), math.sin(self.yaw_rad)
        return (
            (cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr),
            (sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr),
            (-sp, cp * sr, cp * cr),
        )

    def apply(self, point: tuple[float, float, float]) -> tuple[float, float, float]:
        self.validate()
        rotation = self._rotation()
        x, y, z = point
        return tuple(round(value, 12) for value in (
            rotation[0][0] * x + rotation[0][1] * y + rotation[0][2] * z + self.tx,
            rotation[1][0] * x + rotation[1][1] * y + rotation[1][2] * z + self.ty,
            rotation[2][0] * x + rotation[2][1] * y + rotation[2][2] * z + self.tz,
        ))

    def inverse(self) -> "RigidTransform":
        self.validate()
        rotation = self._rotation()
        # The inverse translation is -R^T t; inverse Euler values are retained
        # as a declared transform record and applied through the matrix below.
        inverse = RigidTransform(
            transform_id=f"{self.transform_id}:inverse",
            source_frame=self.target_frame,
            target_frame=self.source_frame,
            tx=-(rotation[0][0] * self.tx + rotation[1][0] * self.ty + rotation[2][0] * self.tz),
            ty=-(rotation[0][1] * self.tx + rotation[1][1] * self.ty + rotation[2][1] * self.tz),
            tz=-(rotation[0][2] * self.tx + rotation[1][2] * self.ty + rotation[2][2] * self.tz),
            roll_rad=-self.roll_rad,
            pitch_rad=-self.pitch_rad,
            yaw_rad=-self.yaw_rad,
        )
        return inverse


def transform_geometry(geometry: Iterable[dict[str, Any]], transform: RigidTransform) -> list[dict[str, Any]]:
    transform.validate()
    transformed: list[dict[str, Any]] = []
    for point in geometry:
        x, y, z = transform.apply((point["x"], point["y"], point["z"]))
        row = dict(point)
        row.update({"x": x, "y": y, "z": z, "frame": transform.target_frame, "classification": "SYNTHETIC"})
        transformed.append(row)
    return transformed


@dataclass(frozen=True)
class TimingModel:
    model_id: str
    source_clock: str = "synthetic-clock"
    fixed_offset: float = 0.0
    drift_per_second: float = 0.0
    jitter_sigma: float = 0.0
    drop_probability: float = 0.0
    reorder_window: int = 0
    quantization_seconds: float = 0.0

    def validate(self) -> None:
        if not self.model_id or not self.source_clock:
            raise ManifestError("timing model identity and source clock are required")
        if self.jitter_sigma < 0 or self.quantization_seconds < 0 or self.reorder_window < 0:
            raise ManifestError("timing uncertainty and reorder window cannot be negative")
        if not 0 <= self.drop_probability <= 1:
            raise ManifestError("drop probability must be between 0 and 1")


def generate_timing_events(count: int, model: TimingModel, seed: int, period: float = 1.0) -> list[dict[str, Any]]:
    if count <= 0 or period <= 0:
        raise ManifestError("event count and period must be positive")
    model.validate()
    rng = random.Random(seed)
    events: list[dict[str, Any]] = []
    for index in range(count):
        reference_timestamp = index * period
        timestamp = reference_timestamp + model.fixed_offset + model.drift_per_second * reference_timestamp
        timestamp += rng.gauss(0, model.jitter_sigma)
        if model.quantization_seconds:
            timestamp = round(timestamp / model.quantization_seconds) * model.quantization_seconds
        dropped = rng.random() < model.drop_probability
        events.append({
            "event_id": f"E-{index:06d}",
            "source_clock": model.source_clock,
            "source_timestamp": timestamp,
            "reference_timestamp": reference_timestamp,
            "injected_offset": model.fixed_offset,
            "injected_drift": model.drift_per_second,
            "injected_jitter": model.jitter_sigma,
            "ordering_status": "dropped" if dropped else "in_order",
        })
    if model.reorder_window > 1:
        reordered: list[dict[str, Any]] = []
        for start in range(0, len(events), model.reorder_window):
            block = events[start:start + model.reorder_window]
            if len(block) > 1:
                block = list(reversed(block))
                for row in block:
                    if row["ordering_status"] != "dropped":
                        row["ordering_status"] = "reordered"
            reordered.extend(block)
        events = reordered
    return events


@dataclass(frozen=True)
class MotionProfile:
    profile_id: str
    profile_type: str
    amplitude: float = 0.0
    frequency_hz: float = 0.0
    rate: float = 0.0
    duration_seconds: float = 1.0
    axis: str = "x"
    phase_rad: float = 0.0
    seed: int = 0
    units: str = "mm"
    helix_radius: float = 0.0
    angular_rate_rad_s: float = 0.0
    axial_rate: float = 0.0
    vibration_amplitude: float = 0.0
    vibration_frequency_hz: float = 0.0
    vibration_axis: str = "z"
    vibration_phase_rad: float = 0.0
    transition_time: float = 0.0
    pre_rate: float = 0.0
    post_rate: float = 0.0
    spike_rate: float = 0.0
    spike_duration: float = 0.0

    def validate(self) -> None:
        if not self.profile_id or self.duration_seconds <= 0:
            raise ManifestError("motion identity and positive duration are required")
        if self.profile_type not in {
            "static", "translation", "rotation", "sinusoidal", "helical_vibration", "abrupt_transition"
        }:
            raise ManifestError("unsupported declared motion profile")
        if self.axis not in {"x", "y", "z"}:
            raise ManifestError("motion axis must be x, y, or z")
        if self.vibration_axis not in {"x", "y", "z"}:
            raise ManifestError("vibration axis must be x, y, or z")
        if self.amplitude < 0 or self.frequency_hz < 0:
            raise ManifestError("motion amplitude and frequency cannot be negative")
        if self.helix_radius < 0 or self.angular_rate_rad_s < 0:
            raise ManifestError("helix radius and angular rate cannot be negative")
        if self.vibration_amplitude < 0 or self.vibration_frequency_hz < 0:
            raise ManifestError("vibration amplitude and frequency cannot be negative")
        if self.profile_type == "abrupt_transition":
            if not 0 <= self.transition_time <= self.duration_seconds:
                raise ManifestError("transition time must be within the motion duration")
            if self.spike_duration < 0:
                raise ManifestError("spike duration cannot be negative")

    def displacement(self, time_seconds: float) -> tuple[float, float, float]:
        self.validate()
        t = max(0.0, min(time_seconds, self.duration_seconds))
        if self.profile_type == "static":
            value = 0.0
        elif self.profile_type == "translation":
            value = self.rate * t
        elif self.profile_type == "rotation":
            value = self.rate * t
        elif self.profile_type == "helical_vibration":
            angle = self.angular_rate_rad_s * t + self.phase_rad
            vibration = self.vibration_amplitude * math.sin(
                2 * math.pi * self.vibration_frequency_hz * t + self.vibration_phase_rad
            )
            values = {
                "x": self.helix_radius * math.cos(angle),
                "y": self.helix_radius * math.sin(angle),
                "z": self.axial_rate * t,
            }
            values[self.vibration_axis] += vibration
            return tuple(round(values[axis], 12) for axis in ("x", "y", "z"))
        elif self.profile_type == "abrupt_transition":
            transition_elapsed = max(0.0, t - self.transition_time)
            base = self.pre_rate * min(t, self.transition_time)
            base += self.post_rate * transition_elapsed
            spike_elapsed = min(max(0.0, transition_elapsed), self.spike_duration)
            value = base + self.spike_rate * spike_elapsed

        else:
            value = self.amplitude * math.sin(2 * math.pi * self.frequency_hz * t + self.phase_rad)
        values = {"x": 0.0, "y": 0.0, "z": 0.0}
        values[self.axis] = value
        return (values["x"], values["y"], values["z"])


def registration_residuals(reference: Iterable[dict[str, Any]], observed: Iterable[dict[str, Any]]) -> dict[str, Any]:
    ref = {row["point_id"]: row for row in reference}
    obs = {row["point_id"]: row for row in observed}
    common = sorted(set(ref) & set(obs))
    if not common:
        raise ManifestError("registration has no common synthetic correspondences")
    residual_vectors = []
    for point_id in common:
        residual_vectors.append({
            "point_id": point_id,
            "dx": obs[point_id]["x"] - ref[point_id]["x"],
            "dy": obs[point_id]["y"] - ref[point_id]["y"],
            "dz": obs[point_id]["z"] - ref[point_id]["z"],
        })
    magnitudes = [math.sqrt(row["dx"] ** 2 + row["dy"] ** 2 + row["dz"] ** 2) for row in residual_vectors]
    return {
        "classification": "SYNTHETIC",
        "correspondence_count": len(common),
        "missing_reference_count": len(set(ref) - set(obs)),
        "missing_observed_count": len(set(obs) - set(ref)),
        "mean_residual": sum(magnitudes) / len(magnitudes),
        "max_residual": max(magnitudes),
        "residual_vectors": residual_vectors,
    }


def _distance(point: dict[str, Any], range_origin: float) -> float:
    return range_origin + float(point["z"])


def generate_observations(
    geometry: Iterable[dict[str, Any]],
    sensor: SensorModel,
    seed: int,
    range_origin: float = 100.0,
    timestamp: float = 0.0,
) -> list[dict[str, Any]]:
    sensor.validate()
    rng = random.Random(seed)
    observations: list[dict[str, Any]] = []
    for point in geometry:
        ideal_range = _distance(point, range_origin)
        observed_range = ideal_range + sensor.range_bias + rng.gauss(0, sensor.range_noise_sigma)
        returned = rng.random() <= sensor.return_probability
        event_time = timestamp + sensor.timestamp_offset + rng.gauss(0, sensor.timestamp_jitter_sigma)
        motion_error = rng.gauss(0, sensor.motion_error_sigma)
        observations.append({
            "point_id": point["point_id"],
            "classification": "SYNTHETIC",
            "ideal_range": ideal_range,
            "observed_range": observed_range + motion_error,
            "event_time": event_time,
            "return_status": "usable" if returned else "missing",
            "injected": {
                "range_bias": sensor.range_bias,
                "range_noise_sigma": sensor.range_noise_sigma,
                "motion_error": motion_error,
                "timestamp_offset": sensor.timestamp_offset,
                "timestamp_jitter_sigma": sensor.timestamp_jitter_sigma,
            },
        })
    return observations


def range_metrics(observations: Iterable[dict[str, Any]]) -> dict[str, Any]:
    rows = [row for row in observations if row["return_status"] == "usable"]
    if not rows:
        raise ManifestError("no usable synthetic returns")
    residuals = [row["observed_range"] - row["ideal_range"] for row in rows]
    mean = sum(residuals) / len(residuals)
    variance = sum((value - mean) ** 2 for value in residuals) / len(residuals)
    return {
        "sample_count": len(rows),
        "bias": mean,
        "repeatability_sigma": math.sqrt(variance),
        "min_residual": min(residuals),
        "max_residual": max(residuals),
        "usable_return_fraction": len(rows) / len(list(observations)) if not isinstance(observations, list) else len(rows) / len(observations),
    }


def metrology_derivation(
    *,
    d_target: float,
    n_across: int,
    range_value: float,
    theta_rad: float,
    eta: float,
    g_reflectivity: float,
    g_occlusion: float,
    g_motion: float,
    error_terms: dict[str, float],
    sampling_convention: str = "intervals",
    error_model: str = "rss",
) -> dict[str, Any]:
    if d_target <= 0 or n_across <= 0 or range_value <= 0 or theta_rad <= 0:
        raise ManifestError("target, sample, range, and angular inputs must be positive")
    factors = (eta, g_reflectivity, g_occlusion, g_motion)
    if any(value < 0 or value > 1 for value in factors):
        raise ManifestError("usable-density factors must be between 0 and 1")
    if sampling_convention == "including_boundaries":
        intervals = n_across - 1
    elif sampling_convention == "intervals":
        intervals = n_across
    else:
        raise ManifestError("unknown sampling convention")
    if intervals <= 0:
        raise ManifestError("sampling convention produced no intervals")
    if error_model == "rss":
        total_error = math.sqrt(sum(value * value for value in error_terms.values()))
    elif error_model == "bounded":
        total_error = sum(abs(value) for value in error_terms.values())
    else:
        raise ManifestError("covariance model requires an explicit covariance matrix")
    p_max = d_target / intervals
    p_nominal = range_value * theta_rad
    rho_nominal = 1 / (p_nominal**2)
    rho_usable = rho_nominal * eta * g_reflectivity * g_occlusion * g_motion
    p_effective = math.sqrt(p_nominal**2 + total_error**2)
    return {
        "classification": "SYNTHETIC",
        "sampling_convention": sampling_convention,
        "interval_count": intervals,
        "p_max": p_max,
        "p_nominal": p_nominal,
        "rho_nominal_square": rho_nominal,
        "rho_usable": rho_usable,
        "e_total": total_error,
        "p_effective": p_effective,
        "error_model": error_model,
        "error_terms": dict(error_terms),
    }


def validate_truth_tax(payload: dict[str, Any]) -> None:
    if payload.get("classification") != "SYNTHETIC":
        raise ManifestError("synthetic simulator output has an invalid classification")
    required = ("mission_id", "run_id", "scenario_id", "seed", "model_hash", "output_hash")
    missing = [key for key in required if key not in payload]
    if missing:
        raise ManifestError(f"Truth Tax record missing: {', '.join(missing)}")


def run_scenario(manifest: ScenarioManifest, sensor: SensorModel, geometry: list[dict[str, Any]], *, range_origin: float = 100.0) -> dict[str, Any]:
    manifest.validate()
    sensor.validate()
    if manifest.sensor_model_id != sensor.model_id:
        raise ManifestError("manifest and sensor model identity mismatch")
    observations = generate_observations(geometry, sensor, manifest.seed, range_origin=range_origin)
    metrics = range_metrics(observations)
    model_hash = sensor_model_hash(sensor)
    output = {
        "mission_key": manifest.mission_key,
        "mission_id": manifest.mission_id,
        "run_id": manifest.run_id,
        "scenario_id": manifest.scenario_id,
        "classification": "SYNTHETIC",
        "seed": manifest.seed,
        "model_hash": model_hash,
        "metrics": metrics,
        "observation_count": len(observations),
    }
    output["output_hash"] = sha256_json(output)
    validate_truth_tax(output)
    return output


def seal_evidence_packet(
    manifest: ScenarioManifest,
    sensor: SensorModel,
    geometry: list[dict[str, Any]],
    *,
    range_origin: float = 100.0,
    context: SealingContext | None = None,
) -> dict[str, Any]:
    """Create a self-contained synthetic packet with immutable content hashes."""
    manifest.validate()
    sensor.validate()
    context = context or build_sealing_context(geometry, sensor)
    result = run_scenario(manifest, sensor, geometry, range_origin=range_origin)
    packet = {
        "packet_schema": "drone-weld-sim-evidence-v1",
        "classification": "SYNTHETIC",
        "evidence_namespace": f"axi:drone-weld:{manifest.mission_id}:{manifest.run_id}",
        "manifest": manifest.to_json(),
        "sensor_model": asdict(sensor),
        "geometry": geometry,
        "geometry_hash": context.geometry_digest,
        "scenario_result": result,
    }
    packet["packet_hash"] = sha256_json(packet)
    validate_evidence_packet(packet, context=context)
    return packet


def seal_evidence_packet_timed(
    manifest: ScenarioManifest,
    sensor: SensorModel,
    geometry: list[dict[str, Any]],
    *,
    range_origin: float = 100.0,
    context: SealingContext | None = None,
) -> tuple[dict[str, Any], dict[str, int]]:
    """Seal an identical packet while returning phase timings in nanoseconds."""
    manifest.validate()
    sensor.validate()
    context = context or build_sealing_context(geometry, sensor)
    timings: dict[str, int] = {}

    started = time.perf_counter_ns()
    result = run_scenario(manifest, sensor, geometry, range_origin=range_origin)
    timings["scenario_execution_ns"] = time.perf_counter_ns() - started

    started = time.perf_counter_ns()
    manifest_json = manifest.to_json()
    sensor_json = asdict(sensor)
    timings["packet_input_materialization_ns"] = time.perf_counter_ns() - started

    started = time.perf_counter_ns()
    geometry_digest = context.geometry_digest
    timings["geometry_hash_ns"] = time.perf_counter_ns() - started

    started = time.perf_counter_ns()
    packet = {
        "packet_schema": "drone-weld-sim-evidence-v1",
        "classification": "SYNTHETIC",
        "evidence_namespace": f"axi:drone-weld:{manifest.mission_id}:{manifest.run_id}",
        "manifest": manifest_json,
        "sensor_model": sensor_json,
        "geometry": geometry,
        "geometry_hash": geometry_digest,
        "scenario_result": result,
    }
    timings["packet_assembly_ns"] = time.perf_counter_ns() - started

    started = time.perf_counter_ns()
    packet["packet_hash"] = sha256_json(packet)
    timings["packet_hash_ns"] = time.perf_counter_ns() - started

    started = time.perf_counter_ns()
    validate_evidence_packet(packet, context=context)
    timings["packet_validation_ns"] = time.perf_counter_ns() - started
    timings["total_sealing_ns"] = sum(timings.values())
    return packet, timings


def validate_evidence_packet(packet: dict[str, Any], *, context: SealingContext | None = None) -> None:
    """Reject missing, altered, non-synthetic, or internally inconsistent packets."""
    required = (
        "packet_schema", "classification", "evidence_namespace", "manifest",
        "sensor_model", "geometry", "geometry_hash", "scenario_result", "packet_hash",
    )
    missing = [key for key in required if key not in packet]
    if missing:
        raise ManifestError(f"evidence packet missing: {', '.join(missing)}")
    if packet["packet_schema"] != "drone-weld-sim-evidence-v1":
        raise ManifestError("unsupported evidence packet schema")
    if packet["classification"] != "SYNTHETIC":
        raise ManifestError("evidence packet classification must be SYNTHETIC")
    geometry_payload = _canonical_json_bytes(packet["geometry"])
    expected_geometry_hash = context.geometry_digest if context is not None else _sha256_bytes(geometry_payload)
    if context is not None and geometry_payload != context.geometry_payload:
        raise ManifestError("geometry does not match sealing context")
    if packet["geometry_hash"] != expected_geometry_hash:
        raise ManifestError("geometry hash mismatch")
    unsigned = {key: value for key, value in packet.items() if key != "packet_hash"}
    if packet["packet_hash"] != sha256_json(unsigned):
        raise ManifestError("evidence packet hash mismatch")
    manifest = ScenarioManifest(**{
        key: tuple(value) if key == "input_hashes" else value
        for key, value in packet["manifest"].items()
    })
    manifest.validate()
    result = packet["scenario_result"]
    validate_truth_tax(result)
    sensor_payload = _canonical_json_bytes(packet["sensor_model"])
    expected_sensor_hash = context.sensor_model_digest if context is not None else _sha256_bytes(sensor_payload)
    if context is not None and sensor_payload != context.sensor_model_payload:
        raise ManifestError("sensor model does not match sealing context")
    if result["model_hash"] != expected_sensor_hash:
        raise ManifestError("sensor model hash mismatch")
    if result["mission_id"] != manifest.mission_id or result["run_id"] != manifest.run_id:
        raise ManifestError("scenario result identity mismatch")
