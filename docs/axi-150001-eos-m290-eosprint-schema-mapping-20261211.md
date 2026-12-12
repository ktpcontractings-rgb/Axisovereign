# EOSPRINT schema review and staging-field mapping

**Reviewed staging file:** `axi-150001-eos-m290-build-matrix-orientations.csv`

**Target:** EOSPRINT 2 / EOS M 290 workflow

**Status:** Pre-import mapping; no EOSPRINT native job file generated

## Finding

The reviewed public EOS documentation does not define a native EOSPRINT CSV import schema for part placement, rotation, build vectors, process parameters, or job creation. EOS describes EOSPRINT as CAM and job/process-management software with CAD/CAM and simulation integrations, an EOS ParameterEditor, and EOS machine/process compatibility controls. [1]

The EOSPRINT release notes document EOS M 290 support, material-set identities, version compatibility, and selected file-format behavior. They do not provide a public CSV header specification for importing a build matrix. [2]

The existing CSV therefore remains a **staging and review file**. It must not be renamed or represented as an EOSPRINT-native job file. A native EOSPRINT job must be created or exported through the EOSPRINT or approved CAD/CAM workflow after the geometry, machine, material set, process parameters, and placement have been reviewed.

## Mapping status

| Staging field | Intended meaning | EOSPRINT-native status | Mapping action |
|---|---|---|---|
| `condition_id` | Internal experiment-cell identifier | No public native CSV field verified | Retain in external experiment manifest and job naming convention |
| `baseline_id` | Axi-Sovereign baseline identity | No public native CSV field verified | Retain in evidence manifest and job metadata outside EOSPRINT |
| `baseline_revision` | Baseline revision | No public native CSV field verified | Retain in revision-controlled project record |
| `relative_density_level` | `RD-L`, `RD-M`, or `RD-H` experimental factor | No public native CSV field verified | Use as an external condition identifier; do not substitute it for geometry or process parameters |
| `planned_relative_density_percent` | Numeric design density | Not populated; no native mapping | Keep blank until the new-design revision selects and reviews the values |
| `orientation_id` | `O-1` or `O-2` factor identifier | No public native CSV field verified | Retain in the external manifest and job name |
| `rotation_axis` | Specimen-axis rotation axis | No public native CSV field verified | Convert through the approved CAD/CAM or EOSPRINT placement interface |
| `rotation_angle_deg` | Proposed rotation angle | No public native CSV field verified | Apply as a reviewed placement transform; record the resulting native job or placement receipt |
| `build_vector_x` | X component of build direction in specimen frame | No public native CSV field verified | Use for external verification of the placement transform, not as a claimed EOSPRINT import token |
| `build_vector_y` | Y component of build direction in specimen frame | No public native CSV field verified | Same as `build_vector_x` |
| `build_vector_z` | Z component of build direction in specimen frame | No public native CSV field verified | Same as `build_vector_x` |
| `vector_frame` | Coordinate-frame declaration | No public native CSV field verified | Preserve in the placement record and verify against machine coordinates |
| `build_vector_direction` | Vector direction convention | No public native CSV field verified | Preserve as an external convention; confirm sign and machine-axis orientation before placement |
| `post_processing_state` | Open post-processing condition | Not an EOSPRINT placement field | Track in the manufacturing and evidence plan |
| `machine_target` | Target machine, `EOS M 290` | EOSPRINT supports EOS M 290, but no public CSV header syntax was verified | Select the machine inside EOSPRINT and capture the native job/process identity |
| `eosprint_import_status` | Internal staging status | Not an EOSPRINT field | Retain for workflow control; it must not be interpreted as import success |
| `review_status` | Axi-Sovereign technical status | No public native CSV field verified | Retain in the evidence register and review packet |
| `source_artifact` | Source artifact digest | No public native CSV field verified | Retain in provenance records and bind it to the generated job manifest if authorized |
| `notes` | Human-readable condition notes | No public native CSV field verified | Retain externally; copy into EOSPRINT job notes only if the installed version exposes a reviewed notes field |

## Proposed native-workflow transformation

The staging CSV should be used as an input to a controlled preparation checklist rather than as a direct EOSPRINT import file.

1. **Select the new-design geometry.** Use only a separately identified and authorized new-design artifact. Record its file name, revision, byte count, and SHA-256.
2. **Open the geometry in the approved EOSPRINT or CAD/CAM integration.** Confirm the installed EOSPRINT version and EOSYSTEM compatibility for the target EOS M 290.
3. **Apply the placement transform.** For `O-1`, apply the identity rotation. For `O-2`, apply the proposed `+45°` right-hand rotation about specimen `Y`. Confirm the resulting machine-frame orientation visually and numerically.
4. **Select the machine and material set inside the native workflow.** Do not infer a process parameter set from the CSV. Material, layer thickness, exposure strategy, support strategy, and other process values require explicit selection and review.
5. **Review support and build preparation.** Confirm support access, down-facing geometry, build-plate connection, recoater clearance, powder evacuation, and inspection access.
6. **Generate the native EOSPRINT job or approved build artifact.** Record the native file type, job identifier, software version, machine identity, material-set identity, and output hash if the workflow provides them.
7. **Bind the native job to the external condition manifest.** The binding must include `condition_id`, baseline revision, orientation definition, geometry digest, process-set identity, reviewer, and date.

## Native-field gaps that remain open

The following values are not present in the staging file and must not be guessed:

- EOSPRINT version;
- EOSYSTEM version;
- EOS M 290 machine or machine-connection identity;
- Ti-6Al-4V material-set identifier and version;
- layer thickness;
- laser power and scan speed;
- hatch spacing and exposure strategy;
- contour, upskin, and downskin settings;
- support-generation method and support parameters;
- build-plate position and nesting plan;
- powder lot and reuse state;
- calibration status; and
- native job/build output identity.

## Disposition of the current CSV

Keep `axi-150001-eos-m290-build-matrix-orientations.csv` as the versioned staging manifest. Its `eosprint_import_status=STAGING_ONLY` value is correct.

Do not convert blank relative-density values into numerical settings. Do not treat the orientation vectors as machine-native syntax until the EOSPRINT or CAD/CAM coordinate transform has been verified. Do not create a native job, generate build files, or start a machine workflow from this document.

## References

[1]: https://www.eos.info/04_consulting_service_software/software/pdf_software/brochure_eosprint_en_web.pdf "EOSPRINT 2 product brochure"

[2]: https://www.eos.info/04_consulting_service_software/software/pdf_software/release_notes_eosprint2_en.pdf "EOSPRINT 2 release notes"
