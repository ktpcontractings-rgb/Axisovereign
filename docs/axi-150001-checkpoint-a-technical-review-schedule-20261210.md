# Order #150001 — Checkpoint A technical review schedule

**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Revision under review:** `INTAKE-0.1`
**Status:** Draft schedule; Checkpoint A remains `PENDING / NOT PASSED`
**Review mode:** Internal, bounded, source-backed baseline definition

## Review objective

Close the unresolved definition fields in the Checkpoint A work packet, produce a reproducible baseline-definition packet, and obtain a technical reviewer disposition. The schedule ends at baseline acceptance. It does not schedule geometry generation, FEA execution, fabrication, physical testing, external disclosure, or patent filing.

Owners are role assignments until named reviewers are recorded in the manifest. A role owner may recommend a value, but only the designated technical reviewer can accept the baseline for the next authorized activity.

## Review sequence

### Session 0 — Intake freeze and review setup

**Timing:** Before technical field review
**Lead:** Archimedes / evidence custodian
**Participants:** Owner delegate, Lattice Engineer, Quality/Metrology lead, designated technical reviewer

**Tasks:**

- Hash and preserve the current baseline manifest and source-text exports.
- Confirm baseline ID, revision, source classes, and historical/new-design separation.
- Create the review register and assign named people to the role owners.
- Record the technical reviewer, review date, and disposition method.
- Carry forward the 0.25 mm wall and 0.5 mm strut conflict without selecting either value.

**Exit evidence:** Intake snapshot, reviewer roster, review register, and immutable manifest reference.

**Stop condition:** Any request to overwrite historical records, merge source classes, or relabel the new baseline as the historical artifact.

### Session 1 — Topology and feature representation

**Timing:** First technical session
**Lead:** Lattice Engineer
**Reviewers:** Analysis/FEA reviewer and Quality/Metrology lead
**Custodian:** Archimedes

**Fields:**

- Controlled mathematical topology representation.
- Feature convention: wall-based, strut-based, or another defined representation.
- Topology notation, domain, boundary behavior, and invalid-case rules.

**Required evidence:** Formal definition, notation glossary, reproducibility notes, alternatives considered, source references, and a short independent reconstruction or interpretation check.

**Exit decision:** `ACCEPT FOR BASELINE`, `RETURN FOR REVISION`, or `UNRESOLVED`.

**Dependency:** None beyond the frozen intake snapshot.

### Session 2 — Coordinate, envelope, and periodic geometry definition

**Timing:** After Session 1 accepts a topology representation
**Lead:** Lattice Engineer
**Reviewers:** Quality/Metrology lead and Process Development lead

**Fields:**

- Units.
- Coordinate system, axes, origin, orientation, and handedness.
- Envelope and boundary treatment.
- Cell period and directionality.
- Closure rules for clipping, intersections, boundaries, and minimum features.

**Required evidence:** Controlled definition sheet with units on every value, coordinate diagram or equivalent formal description, envelope limits, period definition, and deterministic closure rules.

**Exit decision:** `ACCEPT FOR BASELINE`, `RETURN FOR REVISION`, or `UNRESOLVED`.

**Dependency:** Session 1 topology and feature convention must be accepted or explicitly carried as a controlled alternative.

### Session 3 — Density, feature size, and tolerance definition

**Timing:** After Session 2
**Lead:** Lattice Engineer
**Reviewers:** Quality/Metrology lead and Analysis/FEA reviewer

**Fields:**

- Relative-density definition and calculation method.
- Feature-size definition under the selected convention.
- Geometric tolerances and measurement basis.
- Relationship between nominal values, controlled ranges, and acceptance limits.

**Required evidence:** Equations or algorithm, units, nominal values or ranges, tolerance rationale, measurement method, and a reproducibility check using a representative abstract case. The check must not be treated as a generated production geometry or performance result.

**Exit decision:** `ACCEPT FOR BASELINE`, `RETURN FOR REVISION`, or `UNRESOLVED`.

**Dependency:** Sessions 1 and 2.

### Session 4 — Material and process classification

**Timing:** In parallel with Session 3, after the design representation is sufficiently defined
**Lead:** Materials Specialist and Process Development lead jointly
**Reviewers:** Quality/Metrology lead and designated technical reviewer

**Fields:**

- Candidate material classification.
- Material condition and required certification fields.
- Candidate manufacturing process and machine classification.
- Process parameters that are selected, candidate, or deferred.

**Required evidence:** Source-backed classification for each item, explicit candidate/selected/deferred status, required material and process records, and a list of inputs that must exist before any future artifact generation or analysis.

**Exit decision:** `CANDIDATE`, `SELECTED`, or `DEFERRED` for each item. No process classification is a manufacturing qualification.

**Dependency:** The topology and feature convention must be understood well enough to identify relevant material/process constraints.

### Session 5 — Parameter provenance and conflict review

**Timing:** After Sessions 1–4 produce draft values or ranges
**Lead:** Archimedes / evidence custodian
**Reviewers:** Each field owner and designated technical reviewer

**Fields:**

- Source, value or range, unit, rationale, date, and reviewer for every selected parameter.
- Historical candidate values versus new-design selections.
- Unresolved conflicts and deferred parameters.
- Target values versus achieved evidence.

**Required evidence:** Complete parameter manifest, source IDs and hashes, conflict register, decision log, and explicit classification of 15,000 PSI as a historical target only.

**Exit decision:** `COMPLETE`, `INCOMPLETE`, or `CONFLICT REQUIRES REVIEW`.

**Dependency:** Draft outputs from Sessions 1–4.

### Session 6 — Deterministic execution identity

**Timing:** After the parameter set is internally coherent
**Lead:** Tooling / reproducibility owner
**Reviewers:** Lattice Engineer, Quality/Metrology lead, and designated technical reviewer

**Fields:**

- CAD or generator tool and version.
- Dependencies and execution environment.
- Deterministic settings and procedure.
- Input and output naming, hash, and custody requirements for later work.

**Required evidence:** Execution manifest, dependency lock or equivalent identity, environment digest or reproducible environment description, deterministic procedure, and a proposed receipt schema. This session defines future reproducibility controls; it does not run geometry generation.

**Exit decision:** `READY FOR LATER ARTIFACT WORK`, `RETURN FOR REVISION`, or `UNRESOLVED`.

**Dependency:** Parameter provenance review must identify the complete future input set.

### Session 7 — Integrated technical review

**Timing:** After Sessions 1–6 close or explicitly control every field
**Lead:** Designated qualified technical reviewer
**Participants:** Owner delegate, Lattice Engineer, Archimedes, Quality/Metrology, Materials, Process Development, Tooling

**Review questions:**

- Is the baseline one controlled revision rather than a mixture of historical alternatives?
- Can an independent technical reader reconstruct the definition without guessing?
- Does every selected parameter have a unit, source, rationale, and reviewer?
- Are material and process inputs classified without implying qualification?
- Is the execution identity sufficient for a later deterministic artifact run?
- Does the manifest state that it is not the historical STL?
- Does the manifest preserve 15,000 PSI as a target only?

**Output:** Written technical disposition: `PASS`, `FAIL`, or `OPEN`, with field-level reasons and evidence references.

**Dependency:** All prior sessions and the completed review register.

### Session 8 — Owner disposition and checkpoint record

**Timing:** After the integrated technical review
**Lead:** Owner delegate
**Reviewer:** Designated qualified technical reviewer

**Tasks:**

- Record the accepted baseline revision or return it for correction.
- Bind the disposition to the manifest hash and review packet hash.
- Update the Checkpoint A status and unresolved-field register.
- If passed, create a separate proposal for Checkpoint B. Do not treat this schedule as Checkpoint B authorization.

**Output:** Signed or authenticated owner disposition, technical-review record, and updated checkpoint status.

## Field-to-owner assignment register

| Field | Primary owner | Required reviewer | Schedule session |
|---|---|---|---|
| Baseline ID and revision | Archimedes | Owner delegate and technical reviewer | 0, 8 |
| Controlled topology | Lattice Engineer | Analysis/FEA reviewer | 1, 7 |
| Feature convention | Lattice Engineer | Quality/Metrology lead | 1, 7 |
| Units | Quality/Metrology lead | Technical reviewer | 2, 7 |
| Coordinate system | Lattice Engineer | Quality/Metrology lead | 2, 7 |
| Envelope | Lattice Engineer | Process Development lead | 2, 7 |
| Cell period | Lattice Engineer | Analysis/FEA reviewer | 2, 7 |
| Relative density | Lattice Engineer | Analysis/FEA reviewer and Metrology | 3, 7 |
| Feature size | Lattice Engineer | Metrology lead | 3, 7 |
| Tolerances | Quality/Metrology lead | Technical reviewer | 3, 7 |
| Closure rules | Lattice Engineer | Quality/Metrology lead | 2, 3, 7 |
| Candidate material | Materials Specialist | Quality lead | 4, 7 |
| Candidate process | Process Development lead | Quality lead | 4, 7 |
| Parameter provenance | Archimedes | Each field owner and technical reviewer | 5, 7 |
| Generator/CAD identity | Tooling/reproducibility owner | Lattice Engineer and technical reviewer | 6, 7 |
| Owner acceptance | Owner delegate | Technical reviewer | 8 |
| Technical acceptance | Designated qualified technical reviewer | Owner delegate | 7, 8 |

## Pass and stop criteria

Set Checkpoint A to `PASS` only when the integrated reviewer confirms that every required field is populated or controlled as an explicit range, every selected parameter has provenance, the execution identity is recorded, and owner and technical dispositions are attached to the same revision.

Set the checkpoint to `OPEN` when a field, source, reviewer, or execution detail remains incomplete. Set it to `FAIL` when the proposed definition is inconsistent, non-reproducible, or unsupported.

Stop the schedule if anyone proposes geometry generation, FEA, fabrication, physical testing, public disclosure, customer delivery, clinical claims, patent filing, or production release as part of these sessions. Route that proposal to a separately authorized downstream work order.

## Current schedule status

The schedule is drafted. No review session has been recorded as completed. Checkpoint A remains `PENDING / NOT PASSED`.
