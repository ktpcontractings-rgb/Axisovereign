# Axi-Sovereign — separate mission and evidence-register structures

**Status:** Draft structures for internal use
**Projects:** New lattice design and bridge/drone weld inspection
**Boundary:** Separate mission identities, evidence namespaces, reviewers, and acceptance decisions

## Design rule

The existing Hive database uses an auto-incremented numeric `autonomy_missions.id`. Keep that database ID as the authoritative internal row identity. Add a deterministic project mission key and evidence namespace inside the existing mission metadata and `evidenceRefs` JSON rather than creating a second runtime architecture.

The two projects must never share a mission key, evidence namespace, baseline ID, artifact ID, reviewer disposition, or output directory. A shared specialist may work on both projects only through separate assignments and separate handoff packets.

## Common mission envelope

Use this envelope for every new mission. The numeric `autonomy_missions.id` is assigned by the existing database. The remaining fields are mission metadata stored in the objective/constraints and evidence-reference JSON until a narrow metadata migration is separately authorized.

```json
{
  "missionKey": "AXI-<PROJECT>-<ORDER>-M<SEQUENCE>",
  "projectNamespace": "axi.<project>.<order>",
  "orderId": "150001 or separate inspection order",
  "projectType": "lattice_new_design or drone_weld_inspection",
  "lane": "exploration",
  "contract": "axi-rnd-lanes/1",
  "state": "queued",
  "finiteBudget": {
    "maxCycles": 8,
    "maxAgentsPerRun": 4
  },
  "objective": "One bounded internal objective with a measurable output",
  "constraints": [
    "internal-only",
    "unvalidated",
    "not-physical-evidence",
    "not-professional-approval",
    "not-production-ready"
  ],
  "assignments": [],
  "evidenceRefs": [],
  "nextAction": "One bounded next action",
  "reviewBoundary": "technical review required before any downstream transition",
  "externalActionsAuthorized": false
}
```

The mission’s existing `dedupeKey` must include the project namespace and mission key. A retry must create a new cycle receipt under the same mission key, not a second mission with ambiguous identity.

## Lattice design mission structure

### Mission identity

```json
{
  "missionKey": "AXI-LAT-150001-M001",
  "projectNamespace": "axi.lattice.150001",
  "orderId": "150001",
  "projectType": "lattice_new_design",
  "baselineId": "AXI-150001-NEW-DESIGN-001",
  "baselineRevision": "INTAKE-0.1",
  "lane": "exploration",
  "purpose": "Close Checkpoint A definition fields only",
  "historicalLineageClaimed": false,
  "geometryGenerationAuthorized": false,
  "feaExecutionAuthorized": false,
  "fabricationAuthorized": false,
  "externalReleaseAuthorized": false,
  "patentFilingAuthorized": false
}
```

`baselineRevision` must change when the controlled definition changes. Do not overwrite the intake revision. The historical records and new-design baseline remain separate evidence classes.

### Lattice assignment structure

```json
{
  "assignmentId": "AXI-LAT-150001-M001-A01",
  "missionKey": "AXI-LAT-150001-M001",
  "specialistRole": "lattice-engineer",
  "agentId": "<registered-agent-id>",
  "task": "Propose and source a controlled topology representation",
  "allowedOutputs": [
    "definition-note",
    "parameter-provenance",
    "conflict-record",
    "reproducibility-note"
  ],
  "prohibitedOutputs": [
    "generated-geometry",
    "fea-result",
    "fabrication-instruction",
    "performance-claim",
    "patent-conclusion"
  ],
  "status": "assigned"
}
```

Use separate assignments for topology, coordinate/envelope definition, density/feature/tolerance definition, materials/process classification, provenance, and execution identity. Each assignment must identify its required reviewer.

### Lattice evidence-register structure

```json
{
  "registerType": "axi-lattice-checkpoint-a-evidence-register",
  "registerId": "AXI-LAT-150001-ER-001",
  "version": "1.0",
  "projectNamespace": "axi.lattice.150001",
  "missionKey": "AXI-LAT-150001-M001",
  "baselineId": "AXI-150001-NEW-DESIGN-001",
  "baselineRevision": "INTAKE-0.1",
  "status": "open",
  "entries": [],
  "requiredReviewers": [
    "owner-delegate",
    "qualified-technical-reviewer"
  ],
  "checkpoint": "A",
  "prohibitedInterpretations": [
    "not-the-historical-STL",
    "not-qualified-gyroid",
    "15,000-PSI-target-only",
    "not-FEA",
    "not-physical-validation",
    "not-patent-filing-readiness"
  ]
}
```

Each lattice evidence entry must use this structure:

```json
{
  "entryId": "AXI-LAT-150001-ER-001-E001",
  "field": "controlledTopologyDefinition",
  "evidenceClass": "design-definition | source-context | parameter-provenance | execution-identity | review-disposition",
  "sourceRefs": [
    {
      "sourceId": "SRC-194",
      "sourceClass": "exact_database_text_export",
      "sha256": "<hash>"
    }
  ],
  "valueOrRange": "<value, range, or unresolved>",
  "unit": "<unit or not-applicable>",
  "rationale": "<plain technical rationale>",
  "assumptions": [],
  "conflicts": [],
  "artifactRefs": [],
  "receipt": {
    "producer": "<agent or owner>",
    "createdAt": "<UTC timestamp>",
    "inputHashes": [],
    "outputSha256": "<hash of exact bytes>",
    "executionIdentity": "<tool/version/environment or not-applicable>"
  },
  "review": {
    "status": "open | accepted-for-baseline | returned | unresolved",
    "reviewerRole": "<role>",
    "reviewerId": "<registered reviewer or null>",
    "reviewedAt": null,
    "notes": ""
  },
  "labels": [
    "exploratory",
    "internal-only",
    "unvalidated",
    "not-physical-evidence",
    "not-professional-approval",
    "not-production-ready"
  ]
}
```

Required lattice fields are the baseline identity, topology, feature convention, units, coordinate system, envelope, cell period, relative density, feature size, tolerances, closure rules, material classification, process classification, parameter provenance, execution identity, owner disposition, and technical disposition.

## Drone weld-inspection mission structure

### Mission identity

```json
{
  "missionKey": "AXI-DRONE-WELD-INSPECT-M001",
  "projectNamespace": "axi.drone-weld-inspection.bridge",
  "projectType": "drone_weld_inspection",
  "workOrderClass": "fresh-integrated-internal-r-and-d",
  "purpose": "Produce Baseline Evidence Register v1 and System Interface Map v1",
  "historicalWorkOrderSuperseded": "60001 execution only; history preserved",
  "lane": "exploration",
  "maxAgentsPerRun": 4,
  "flightAuthorized": false,
  "swarmCommandAuthorized": false,
  "inspectionCertificationAuthorized": false,
  "externalReleaseAuthorized": false
}
```

The drone mission key must not contain the lattice order ID unless the projects are intentionally linked by a separate approved program record. The existing directive’s `projectNamespace` is the controlling separation key.

### Drone assignment structure

```json
{
  "assignmentId": "AXI-DRONE-WELD-INSPECT-M001-A01",
  "missionKey": "AXI-DRONE-WELD-INSPECT-M001",
  "specialistRole": "drone-uas-specialist",
  "agentId": "<registered-agent-id>",
  "task": "Define capture, CRS, RTK, transform, and acquisition requirements",
  "allowedOutputs": [
    "requirements-note",
    "interface-map-entry",
    "synthetic-test-plan",
    "evidence-gap-record"
  ],
  "prohibitedOutputs": [
    "flight-command",
    "swarm-command",
    "inspection-certification",
    "field-performance-claim",
    "regulatory-conclusion"
  ],
  "status": "assigned"
}
```

Other assignments may cover weld/NDE/materials, digital twin/MBSE interfaces, zero-trust edge/cloud security, Truth Tax evidence receipts, and calibration/error budgets. Each assignment must remain tied to the drone mission key.

### Drone evidence-register structure

```json
{
  "registerType": "axi-drone-weld-inspection-baseline-evidence-register",
  "registerId": "AXI-DRONE-WELD-INSPECT-ER-001",
  "version": "1.0",
  "projectNamespace": "axi.drone-weld-inspection.bridge",
  "missionKey": "AXI-DRONE-WELD-INSPECT-M001",
  "status": "open",
  "deliverables": [
    "baseline-evidence-register-v1",
    "system-interface-map-v1",
    "smallest-reproducible-synthetic-demonstration"
  ],
  "entries": [],
  "requiredReviewers": [
    "system-architecture-reviewer",
    "qualified-NDE-reviewer-for-inspection-claims"
  ],
  "prohibitedInterpretations": [
    "surface-LiDAR-does-not-establish-subsurface-weld-acceptance",
    "synthetic-demonstration-is-not-field-validation",
    "hashes-do-not-by-themselves-establish-immutability-or-authorship",
    "requirements-are-not-achieved-capabilities"
  ]
}
```

Each drone evidence entry must use this structure:

```json
{
  "entryId": "AXI-DRONE-WELD-INSPECT-ER-001-E001",
  "assetScope": {
    "bridgeId": "<id or unresolved>",
    "componentId": "<id or unresolved>",
    "weldId": "<id or unresolved>",
    "inspectionId": "<id or synthetic-fixture-id>"
  },
  "evidenceClass": "original-file | database-text-export | historical-lead | requirement | synthetic-input | synthetic-output | review-disposition",
  "sourceRefs": [],
  "modality": "<LiDAR, NDE, RTK, digital-twin, security, or other>",
  "valueOrDescription": "<what the record contains>",
  "unitsAndCRS": "<units, CRS, transforms, or not-applicable>",
  "calibrationAndUncertainty": "<record or unresolved>",
  "rawByteHash": "<SHA-256 of actual bytes or null>",
  "derivedInputHashes": [],
  "derivedOutputHashes": [],
  "receipt": {
    "producer": "<agent, device, or owner>",
    "acquiredAt": "<UTC timestamp or synthetic timestamp>",
    "receivedAt": "<UTC timestamp>",
    "parameters": {},
    "sourceRevision": "<revision>",
    "supersedesEntryId": null
  },
  "review": {
    "status": "open | accepted-for-architecture | returned | unresolved",
    "reviewerRole": "<role>",
    "reviewerId": "<registered reviewer or null>",
    "reviewedAt": null,
    "notes": ""
  },
  "labels": [
    "exploratory",
    "internal-only",
    "unvalidated",
    "not-physical-evidence",
    "not-professional-approval",
    "not-production-ready"
  ]
}
```

## Cross-project rejection rules

Reject an evidence reference when:

- its project namespace does not match the receiving register;
- its mission key belongs to the other project;
- its source class is changed during import;
- its raw bytes or receipt hash are absent when required;
- a synthetic output is presented as physical evidence;
- a target, requirement, or architecture note is presented as achieved performance;
- a reviewer disposition is copied across projects; or
- the entry would authorize geometry, FEA, flight, fabrication, inspection certification, filing, or external release.

## Implementation boundary

The existing `autonomyMissions` row remains the runtime work-order record. Its numeric `id`, owner, worker, session, dedupe key, objective, constraints, assignments, evidence references, state, run count, and hashes remain authoritative. This draft does not require a new Hive runtime or a new database table.

If implementation is later authorized, add only a narrow typed metadata adapter that validates `missionKey`, `projectNamespace`, and `projectType` before mission creation and before evidence-reference append. Add focused tests for cross-project reference rejection, missing namespace, duplicate mission keys, wrong baseline/project binding, and synthetic-versus-physical label enforcement.

No mission is created and no evidence register is marked accepted by this draft.
