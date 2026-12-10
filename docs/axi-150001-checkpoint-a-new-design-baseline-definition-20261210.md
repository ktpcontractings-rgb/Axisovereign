# Order #150001 — Checkpoint A: new-design baseline definition

**Checkpoint:** A
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Revision:** `INTAKE-0.1`
**Checkpoint date:** 2026-12-10
**Current result:** **PENDING / NOT PASSED**

## Purpose

Checkpoint A is the first technical evidence-closure checkpoint for the separate new-design lane. It occurs before geometry generation, FEA execution, fabrication, external release, or patent filing.

The checkpoint confirms that the design can be defined as one controlled revision. It does not approve the design’s engineering performance, manufacturing qualification, clinical safety, patentability, or filing readiness.

## Entry evidence already present

- A separate baseline ID and revision exist.
- Historical lineage is explicitly not claimed.
- The historical STL and related G-code metadata remain separate unresolved records.
- The 0.25-mm historical wall description and 0.5-mm later strut description remain unreconciled.
- The 15,000-PSI value remains a target.
- Geometry generation, FEA, fabrication, external release, and filing are not authorized by the current manifest.
- The evidence-closure checklist defines the requirements for later gates.

## Pass criteria

Checkpoint A may pass only when all of the following are documented and reviewed:

1. The baseline ID and revision are fixed.
2. The topology is defined mathematically or by an equivalent reproducible formal representation.
3. The feature convention is selected as wall-based, strut-based, or another defined representation.
4. Units and coordinate system are fixed.
5. Envelope, cell period, relative density, feature size, tolerances, and closure rules are fixed or explicitly represented as controlled ranges.
6. The material and manufacturing process are identified as candidate, selected, or deferred, with the classification recorded.
7. Every selected parameter has a source, unit, rationale, and reviewer.
8. The CAD or generator tool, version, dependencies, execution environment, and deterministic procedure are recorded.
9. The owner and technical reviewer approve the baseline definition for the next authorized activity.
10. The baseline record states that it is not the historical STL and that the 15,000-PSI value remains a target pending analysis or testing.

## Current blockers

- The controlled mathematical topology definition is empty.
- The wall-based or strut-based feature convention is not selected.
- Units and coordinate system are not fixed.
- Envelope, cell period, density, feature size, tolerances, and closure rules are not fixed.
- No CAD or generator revision or execution environment is recorded.
- No owner-approved parameter set exists.
- No technical reviewer has accepted the baseline definition.

## What Checkpoint A does not authorize

Passing Checkpoint A would not authorize FEA, physical testing, fabrication, customer delivery, public disclosure, patent filing, or production release. Those activities require later gates, separate evidence, and any required owner or practitioner authorization.

## Next action after Checkpoint A

If Checkpoint A passes, the next checkpoint is **Checkpoint B — controlled artifact generation and custody**. Checkpoint B would verify the newly generated geometry artifact, parameter manifest, execution receipt, artifact ID, byte count, and SHA-256 digest. It would not establish 15,000-PSI performance.

If Checkpoint A does not pass, the baseline remains `PROPOSED / NOT ACCEPTED`, and no geometry or FEA work should proceed under this lane.

## Current status

Checkpoint A is **PENDING / NOT PASSED**. The baseline and Order #150001 remain **OPEN / NOT READY**.

## References

- `docs/axi-150001-new-design-baseline-manifest-20261210.json`
- `docs/axi-150001-controlled-design-baseline-intake-20261210.md`
- `docs/axi-150001-new-design-evidence-closure-checklist-20261210.md`
