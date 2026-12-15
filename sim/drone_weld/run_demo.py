from __future__ import annotations

import json
from pathlib import Path

from .simulator import ScenarioManifest, SensorModel, build_synthetic_plane, metrology_derivation, run_scenario


def main() -> None:
    manifest = ScenarioManifest(
        mission_key="DRONE-WELD-RND",
        mission_id="sim-demo",
        run_id="sim-001",
        scenario_id="SIM-001",
        revision="0.1",
        classification="SYNTHETIC",
        seed=17,
        units="mm",
        frame="sensor",
        geometry_id="synthetic-plane-v1",
        sensor_model_id="synthetic-lidar-v1",
        processing_version="drone-weld-sim-0.1",
    )
    sensor = SensorModel(
        model_id="synthetic-lidar-v1",
        range_bias=0.12,
        range_noise_sigma=0.03,
        angular_resolution_rad=0.001,
        return_probability=0.97,
        timestamp_jitter_sigma=0.0001,
    )
    geometry = build_synthetic_plane(width=8, height=8, spacing=0.5)
    result = run_scenario(manifest, sensor, geometry)
    derived = metrology_derivation(
        d_target=1.0,
        n_across=4,
        range_value=100.0,
        theta_rad=sensor.angular_resolution_rad,
        eta=0.97,
        g_reflectivity=1.0,
        g_occlusion=1.0,
        g_motion=1.0,
        error_terms={"e_sensor": 0.03, "e_cal": 0.0, "e_reg": 0.0, "e_motion": 0.0, "e_sync": 0.0, "e_model": 0.0},
    )
    report = {"scenario": result, "metrology": derived, "classification": "SYNTHETIC"}
    output = Path(__file__).with_name("demo-output.json")
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(output), "scenario": result, "metrology": derived}, indent=2))


if __name__ == "__main__":
    main()
