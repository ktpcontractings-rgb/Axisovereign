# Order #150001 — controlled design-baseline intake record

**Record date:** 2026-12-10
**Purpose:** Start technical evidence closure by defining the controlled design baseline required for any future analysis, validation, manufacturing, or claim-support work.
**Status:** Intake and gate definition only. No geometry was generated, repaired, re-exported, measured, fabricated, or released.

## Current baseline disposition

The historical lattice evidence does not identify one controlling CAD or generator revision that binds the primary source texts, the measured STL metadata, the repeated STL records, and the G-code metadata into one reproducible artifact chain.

The historical STL remains a separate unresolved artifact family. It must not be silently repaired, regenerated, relabeled, or used as the output of the placeholder generator. The repeated 6,480-triangle and 324,084-byte STL metadata records remain historical metadata only.

The 15,000-PSI value remains a target. No future analysis or test may inherit that value as an achieved result without a new evidence record tied to the selected design, material, process, specimen, and measurement method.

## Baseline lanes

### Historical-lineage lane

This lane remains **UNRESOLVED**. To close it, the evidence custodian would need a recoverable historical CAD or generator source, revision identity, complete parameter manifest, units and coordinate conventions, topology definition, execution environment, conversion history, source-to-output receipt, and an independently retrievable artifact object.

A checksum of a database-text export or a repeated metadata record cannot close this lane. The original stored objects for documents 194 and 674 remain unretrieved.

### New-design lane

A new design may be created only as a separately identified artifact with a new design ID, revision, parameter manifest, source code or CAD identity, execution environment, output hash, and owner-approved assumptions. It must not be labeled as the recovered historical STL or as a continuation of the historical artifact without a documented technical and practitioner determination.

This intake record does not authorize geometry generation. It defines the controls that would apply if a separate new-design work order is authorized.

## Required baseline record

A controlled baseline record must contain, at minimum:

- baseline ID and revision;
- source class: recovered historical, new design, or unresolved;
- topology representation and mathematical definition;
- wall-based or strut-based feature convention;
- units, coordinate system, envelope, cell period, relative density, feature size, tolerances, and closure rules;
- CAD or generator name, version, commit or immutable source digest;
- dependency and execution-environment manifest;
- material grade, condition, supplier or lot when applicable;
- manufacturing process, machine, orientation, support strategy, layer and post-processing assumptions;
- deterministic export parameters;
- output artifact type, filename, artifact ID, byte count, and SHA-256 digest;
- source-to-output receipt linking the baseline revision to the output;
- reviewer, review date, unresolved issues, and disposition.

## Current known conflicts to preserve

The June source text identifies a nominal 2.0-mm cell, 25% relative density, and 0.25-mm nominal wall thickness, each subject to optimization. The August source text leaves cell size and strut diameter to be determined. Later STL metadata identifies a 2-mm cell and 0.5-mm strut diameter. These descriptions remain separate until a controlled topology and conversion definition resolves them.

The related G-code metadata contains both 334-layer and 1,667-layer variants. No controlling G-code revision or executable body is established. These variants remain separate records and must not be merged into one manufacturing parameter set.

## Acceptance gate for technical work

No FEA, physical test, manufacturing run, or performance claim should proceed under the historical baseline until one of the following is recorded:

1. **Historical baseline accepted:** The required source, revision, parameter, environment, conversion, and artifact-custody evidence is recovered and independently reviewed; or
2. **New baseline accepted:** A new design receives a new identity and revision, its assumptions are owner-approved, and its source, parameters, environment, output hash, and reviewer assignments are recorded.

If neither condition is met, downstream technical work remains blocked or must be explicitly labeled as exploratory work on an unqualified new artifact.

## Evidence-closure owners

- **Archimedes:** source identity, custody, hashes, artifact lineage, and discrepancy preservation.
- **Lattice Engineer:** topology, geometry, parameter definition, CAD or generator revision, and technical baseline review.
- **Quality/metrology reviewer:** measurement plan, fixture and calibration requirements, uncertainty, and inspection controls.
- **Process-development reviewer:** material, machine, build, post-processing, and manufacturing records.
- **Registered patent practitioner:** disclosure classification, new matter, written description, enablement, inventorship, ownership, priority, and claim consequences.

No owner assignment in this record represents completion or practitioner approval.

## Next bounded evidence action

The next bounded action is to populate the baseline manifest from an owner-authorized historical source recovery or a separately authorized new-design work order. Until that authorization and evidence exist, the repository should preserve the current historical records unchanged and should not create replacement geometry.

Overall Order #150001 status remains **OPEN / NOT READY**.

## References

[1]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-consolidated-practitioner-preparation-draft-20261210.md "Consolidated practitioner-preparation draft"
[2]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-preliminary-claim-support-matrix-20261210.md "Preliminary claim-support matrix"
[3]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-trace-linked-record-review-20261210.md "Trace-linked related-record review"
[4]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-practitioner-evidence-index-20261210.md "Practitioner evidence index"
