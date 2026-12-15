from __future__ import annotations

from dataclasses import replace
import time
import unittest

from .simulator import (
    ManifestError,
    MotionProfile,
    RigidTransform,
    ScenarioManifest,
    SensorModel,
    TimingModel,
    build_synthetic_plane,
    build_sealing_context,
    generate_timing_events,
    geometry_hash,
    hash_cache_info,
    metrology_derivation,
    registration_residuals,
    run_scenario,
    seal_evidence_packet,
    seal_evidence_packet_timed,
    sensor_model_hash,
    transform_geometry,
    validate_evidence_packet,
)


def manifest(seed: int = 17) -> ScenarioManifest:
    return ScenarioManifest(
        mission_key="DRONE-WELD-RND",
        mission_id="test-mission",
        run_id="test-run",
        scenario_id="SIM-001",
        revision="0.1",
        classification="SYNTHETIC",
        seed=seed,
        units="mm",
        frame="sensor",
        geometry_id="plane-v1",
        sensor_model_id="sensor-v1",
        processing_version="test-0.1",
    )


class SimulatorTests(unittest.TestCase):
    def test_manifest_rejects_physical_classification(self) -> None:
        bad = manifest().__class__(**{**manifest().__dict__, "classification": "PHYSICAL"})
        with self.assertRaises(ManifestError):
            bad.validate()

    def test_replay_is_deterministic(self) -> None:
        sensor = SensorModel(model_id="sensor-v1", range_bias=0.1, range_noise_sigma=0.01)
        geometry = build_synthetic_plane(4, 4, 0.5)
        first = run_scenario(manifest(), sensor, geometry)
        second = run_scenario(manifest(), sensor, geometry)
        self.assertEqual(first, second)

    def test_seed_changes_observation_result(self) -> None:
        sensor = SensorModel(model_id="sensor-v1", range_noise_sigma=0.01)
        geometry = build_synthetic_plane(4, 4, 0.5)
        self.assertNotEqual(run_scenario(manifest(1), sensor, geometry)["output_hash"], run_scenario(manifest(2), sensor, geometry)["output_hash"])

    def test_metrology_derivation_uses_interval_convention(self) -> None:
        result = metrology_derivation(
            d_target=1.0,
            n_across=5,
            range_value=100.0,
            theta_rad=0.001,
            eta=1.0,
            g_reflectivity=1.0,
            g_occlusion=1.0,
            g_motion=1.0,
            error_terms={"e_sensor": 0.0},
            sampling_convention="including_boundaries",
        )
        self.assertEqual(result["interval_count"], 4)
        self.assertAlmostEqual(result["p_max"], 0.25)
        self.assertAlmostEqual(result["p_nominal"], 0.1)

    def test_invalid_density_factor_fails_closed(self) -> None:
        with self.assertRaises(ManifestError):
            metrology_derivation(
                d_target=1.0, n_across=4, range_value=100.0, theta_rad=0.001,
                eta=1.2, g_reflectivity=1.0, g_occlusion=1.0, g_motion=1.0,
                error_terms={"e_sensor": 0.0},
            )

    def test_transform_and_registration_residuals(self) -> None:
        geometry = build_synthetic_plane(3, 3, 1.0)
        transform = RigidTransform(
            transform_id="fixture-to-target", source_frame="fixture", target_frame="target", tx=1.0
        )
        shifted = transform_geometry(geometry, transform)
        result = registration_residuals(geometry, shifted)
        self.assertEqual(result["correspondence_count"], 9)
        self.assertAlmostEqual(result["mean_residual"], 1.0)
        self.assertEqual(result["classification"], "SYNTHETIC")

    def test_timing_drop_and_reorder_are_deterministic(self) -> None:
        model = TimingModel(
            model_id="clock-v1", fixed_offset=0.1, drift_per_second=0.01,
            jitter_sigma=0.0, drop_probability=0.2, reorder_window=3,
        )
        first = generate_timing_events(12, model, seed=7)
        second = generate_timing_events(12, model, seed=7)
        self.assertEqual(first, second)
        self.assertTrue(any(row["ordering_status"] == "dropped" for row in first))
        self.assertTrue(any(row["ordering_status"] == "reordered" for row in first))
        self.assertTrue(all("reference_timestamp" in row for row in first))

    def test_declared_motion_profiles_are_bounded(self) -> None:
        profile = MotionProfile(
            profile_id="vibration-v1", profile_type="sinusoidal", amplitude=2.0,
            frequency_hz=5.0, duration_seconds=1.0, axis="z",
        )
        values = [profile.displacement(time)[2] for time in (0.0, 0.1, 0.25, 1.0, 2.0)]
        self.assertTrue(all(abs(value) <= 2.0 for value in values))

    def test_helical_translation_plus_vibration_profile(self) -> None:
        profile = MotionProfile(
            profile_id="helix-vibration-v1",
            profile_type="helical_vibration",
            helix_radius=2.0,
            angular_rate_rad_s=1.5,
            axial_rate=0.75,
            vibration_amplitude=0.1,
            vibration_frequency_hz=4.0,
            vibration_axis="z",
            duration_seconds=4.0,
            phase_rad=0.2,
            vibration_phase_rad=0.4,
        )
        first = [profile.displacement(time) for time in (0.0, 0.25, 1.0, 2.0, 4.0)]
        second = [profile.displacement(time) for time in (0.0, 0.25, 1.0, 2.0, 4.0)]
        self.assertEqual(first, second)
        for x, y, _ in first:
            self.assertAlmostEqual((x * x + y * y) ** 0.5, 2.0, places=9)
        self.assertGreater(first[-1][2], first[0][2])
        self.assertTrue(any(abs(first[index][2] - 0.75 * time) > 0 for index, time in enumerate((0.0, 0.25, 1.0, 2.0, 4.0))))

    def test_abrupt_transition_reversal_and_velocity_spike(self) -> None:
        profile = MotionProfile(
            profile_id="abrupt-transition-v1",
            profile_type="abrupt_transition",
            duration_seconds=2.0,
            axis="x",
            transition_time=1.0,
            pre_rate=2.0,
            post_rate=-1.0,
            spike_rate=5.0,
            spike_duration=0.2,
        )
        samples = [profile.displacement(time)[0] for time in (0.9, 1.0, 1.1, 1.2, 1.3, 2.0)]
        replay = [profile.displacement(time)[0] for time in (0.9, 1.0, 1.1, 1.2, 1.3, 2.0)]
        self.assertEqual(samples, replay)
        self.assertAlmostEqual(samples[0], 1.8)
        self.assertAlmostEqual(samples[1], 2.0)
        self.assertGreater(samples[2] - samples[1], 0.0)
        self.assertGreater(samples[3] - samples[2], 0.0)
        self.assertLess(samples[4] - samples[3], 0.0)
        self.assertAlmostEqual(samples[-1], 2.0)

    def test_evidence_packet_sealing_and_tamper_rejection(self) -> None:
        sensor = SensorModel(model_id="sensor-v1", range_bias=0.1, range_noise_sigma=0.01)
        geometry = build_synthetic_plane(3, 3, 0.5)
        packet = seal_evidence_packet(manifest(), sensor, geometry)
        self.assertEqual(packet["classification"], "SYNTHETIC")
        self.assertEqual(packet["evidence_namespace"], "axi:drone-weld:test-mission:test-run")
        validate_evidence_packet(packet)
        tampered = {**packet, "geometry_hash": "0" * 64}
        with self.assertRaises(ManifestError):
            validate_evidence_packet(tampered)

    def test_packet_sealing_and_verification_throughput_benchmark(self) -> None:
        sensor = SensorModel(model_id="benchmark-sensor", range_bias=0.05, range_noise_sigma=0.005)
        geometry = build_synthetic_plane(12, 12, 0.25)
        iterations = 64
        seal_latencies: list[float] = []
        verify_latencies: list[float] = []
        packets = []
        for index in range(iterations):
            scenario_manifest = replace(
                manifest(seed=index + 100),
                run_id=f"benchmark-{index:04d}",
                scenario_id="SIM-PERF-001",
                sensor_model_id=sensor.model_id,
            )
            start = time.perf_counter()
            packet = seal_evidence_packet(scenario_manifest, sensor, geometry)
            seal_latencies.append(time.perf_counter() - start)
            packets.append(packet)
        for packet in packets:
            start = time.perf_counter()
            validate_evidence_packet(packet)
            verify_latencies.append(time.perf_counter() - start)

        def percentile(values: list[float], fraction: float) -> float:
            ordered = sorted(values)
            index = min(len(ordered) - 1, max(0, int(round((len(ordered) - 1) * fraction))))
            return ordered[index]

        self.assertEqual(len(packets), iterations)
        self.assertEqual(len(verify_latencies), iterations)
        self.assertTrue(all(packet["classification"] == "SYNTHETIC" for packet in packets))
        self.assertGreater(sum(seal_latencies), 0.0)
        self.assertGreater(sum(verify_latencies), 0.0)
        print(
            "BENCHMARK packets=%d geometry_points=%d seal_avg_ms=%.3f seal_p95_ms=%.3f "
            "verify_avg_ms=%.3f verify_p95_ms=%.3f throughput_packets_per_s=%.2f"
            % (
                iterations,
                len(geometry),
                1000 * sum(seal_latencies) / iterations,
                1000 * percentile(seal_latencies, 0.95),
                1000 * sum(verify_latencies) / iterations,
                1000 * percentile(verify_latencies, 0.95),
                iterations / sum(seal_latencies),
            )
        )

    def test_geometry_and_sensor_hash_memoization(self) -> None:
        geometry = build_synthetic_plane(4, 4, 0.25)
        sensor = SensorModel(model_id="cache-sensor", range_noise_sigma=0.01)
        before = hash_cache_info()
        geometry_first = geometry_hash(geometry)
        geometry_second = geometry_hash(geometry)
        sensor_first = sensor_model_hash(sensor)
        sensor_second = sensor_model_hash(sensor)
        after = hash_cache_info()
        self.assertEqual(geometry_first, geometry_second)
        self.assertEqual(sensor_first, sensor_second)
        self.assertGreaterEqual(after["hits"] - before["hits"], 2)
        self.assertLessEqual(after["currsize"], after["maxsize"])

    def test_timed_sealing_preserves_packet_and_reports_phases(self) -> None:
        sensor = SensorModel(model_id="timed-sensor", range_noise_sigma=0.01)
        geometry = build_synthetic_plane(3, 3, 0.5)
        scenario_manifest = replace(manifest(), sensor_model_id=sensor.model_id)
        baseline = seal_evidence_packet(scenario_manifest, sensor, geometry)
        timed, timings = seal_evidence_packet_timed(scenario_manifest, sensor, geometry)
        self.assertEqual(timed, baseline)
        for phase in (
            "scenario_execution_ns", "packet_input_materialization_ns", "geometry_hash_ns",
            "packet_assembly_ns", "packet_hash_ns", "packet_validation_ns", "total_sealing_ns",
        ):
            self.assertIn(phase, timings)
            self.assertGreater(timings[phase], 0)

    def test_immutable_sealing_context_reuse_fails_closed_on_mismatch(self) -> None:
        sensor = SensorModel(model_id="context-sensor", range_noise_sigma=0.01)
        geometry = build_synthetic_plane(3, 3, 0.5)
        context = build_sealing_context(geometry, sensor)
        packet = seal_evidence_packet(
            replace(manifest(), sensor_model_id=sensor.model_id), sensor, geometry
        )
        validate_evidence_packet(packet, context=context)
        tampered = {**packet, "geometry": build_synthetic_plane(3, 3, 0.75)}
        with self.assertRaises(ManifestError):
            validate_evidence_packet(tampered, context=context)


if __name__ == "__main__":
    unittest.main()
