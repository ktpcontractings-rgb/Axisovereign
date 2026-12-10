# Order #150001 — Checkpoint A closure work packet

**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Current revision:** `INTAKE-0.1`
**Gate status:** `PENDING / NOT PASSED`
**Work mode:** Internal exploration and definition only

## Purpose

Use this packet to close the missing definition fields for Checkpoint A. It is a coordination and evidence-collection packet. It does not accept the baseline, generate geometry, authorize FEA, authorize fabrication, establish performance, or establish patent readiness.

## Required work sequence

1. Preserve the current manifest and source hashes as the intake snapshot.
2. Resolve the controlled topology representation.
3. Select the feature convention.
4. Define the units, coordinate system, envelope, and cell period.
5. Define relative density, feature size, tolerances, and closure rules.
6. Classify candidate material and process inputs.
7. Record the deterministic generator or CAD execution identity.
8. Assemble parameter provenance and reviewer assignments.
9. Submit the completed packet for owner and technical-review disposition.

A missing value must remain `OPEN`, `DEFERRED`, or `UNRESOLVED`. Do not substitute a historical candidate value without recording a deliberate new-design selection and its reviewer.

## Field closure matrix

| Checkpoint A field | Current status | Required evidence | Internal owner | Exit condition |
|---|---|---|---|---|
| Baseline ID and revision | Present, not accepted | Immutable baseline record and revision history | Archimedes / evidence custodian | Owner fixes the revision for review |
| Mathematical topology | Open | Equation or equivalent reproducible formal representation, notation, domain, and boundary definition | Lattice Engineer | Independent reader can reconstruct the topology definition |
| Feature convention | Unselected | Wall-based, strut-based, or another defined convention with feature interpretation | Lattice Engineer | One convention selected and alternatives recorded as rejected or deferred |
| Units | Open | Unit registry for geometry, material, process, loads, and measurements | Quality / Metrology | Every selected parameter has an explicit unit |
| Coordinate system | Open | Axes, origin, orientation, handedness, and reference frame | Lattice Engineer | A generated coordinate can be interpreted without assumption |
| Envelope | Open | Dimensions, origin, boundary treatment, and allowable extent | Lattice Engineer | Envelope is fixed or controlled as an explicit range |
| Cell period | Open | Period definition, directionality, and source/rationale | Lattice Engineer | Period is fixed or controlled as an explicit range |
| Relative density | Open | Definition, calculation method, tolerance, and provenance | Lattice Engineer / Analysis reviewer | Density definition is reproducible and reviewed |
| Feature size | Open | Wall or strut measurement definition, nominal range, and tolerance | Lattice Engineer / Metrology | Feature size is unambiguous under the selected convention |
| Tolerances | Open | Geometric tolerance model and measurement basis | Quality / Metrology | Tolerances are stated with units and acceptance method |
| Closure rules | Open | Rules for clipping, intersections, minimum features, boundaries, and invalid geometry | Lattice Engineer | Edge and invalid-case behavior is deterministic |
| Material classification | Candidate only | Candidate, selected, or deferred status with source and condition | Materials specialist | Classification and reviewer are recorded |
| Process classification | Candidate only | Candidate, selected, or deferred process with machine/process identity | Process Development | Classification and reviewer are recorded |
| Parameter provenance | Open | Source, value, unit, rationale, date, and reviewer for every selected field | Archimedes | No selected field lacks provenance |
| Execution identity | Open | Generator/CAD tool, version, dependencies, OS/container identity, settings, and procedure | Tooling / reproducibility owner | A later run can be repeated from the recorded identity |
| Owner acceptance | Open | Owner disposition tied to manifest hash | Ted Pridemore / owner delegate | Acceptance is recorded for the defined revision |
| Technical review | Open | Named qualified reviewer and written disposition | Technical reviewer | Reviewer accepts, rejects, or returns the defined revision |

## Source and historical separation

Documents 194 and 674 remain exact database-text exports with recorded hashes. Their current use is design context only. The packet must preserve the distinction between the historical 0.25 mm wall description and the later 0.5 mm strut description. Neither value is selected for the new design by this work packet.

The historical STL, later metadata, and the new-design baseline remain separate evidence classes. The baseline must continue to state that it is not the recovered historical STL. The 15,000-PSI value remains a historical target only.

## Specialist packet requirements

Each specialist response must include:

- the exact field or decision addressed;
- the proposed value, range, or explicit unresolved status;
- units and definitions;
- source references and source hashes where applicable;
- reasoning and assumptions;
- conflicts with earlier records;
- a reproducible calculation or tool receipt when a tool is used;
- a negative finding when no defensible selection is possible; and
- the next bounded action.

The Hive must label every packet `exploratory`, `internal-only`, `unvalidated`, `not-physical-evidence`, `not-professional-approval`, and `not-production-ready`.

## Checkpoint A decision rule

Set Checkpoint A to `PASS` only after all required fields are populated or explicitly controlled as ranges, every selected parameter has provenance, the execution identity is recorded, and both owner and named technical reviewer dispositions are present.

Set it to `OPEN` when any definition or review remains incomplete. Set it to `FAIL` when the proposed definition is internally inconsistent, non-reproducible, or unsupported by its cited source.

A `PASS` decision advances only to a separately authorized Checkpoint B work order for controlled artifact generation and custody. It does not authorize FEA, physical testing, fabrication, public disclosure, customer delivery, clinical claims, patent filing, or production release.

## Current exit assessment

Checkpoint A remains **PENDING / NOT PASSED** because the controlled topology, feature convention, units, coordinate system, envelope, cell period, density, feature size, tolerances, closure rules, execution identity, selected parameter set, owner approval, and technical acceptance are not yet populated in the baseline manifest.
