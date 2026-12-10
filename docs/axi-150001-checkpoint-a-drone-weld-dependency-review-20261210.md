# Order #150001 — Checkpoint A and drone weld-inspection dependency review

**Review date:** 2026-12-10
**Lattice baseline:** `AXI-150001-NEW-DESIGN-001` / `INTAKE-0.1`
**Drone project:** Fresh bridge/weld/LiDAR/RTK inspection work order; first-cycle outputs are Baseline Evidence Register v1 and System Interface Map v1
**Disposition:** Run both projects in parallel with separate evidence namespaces and separate acceptance decisions

## Finding

The two projects do not have a technical dependency that requires one to finish before the other. The lattice schedule defines a controlled design baseline. The drone project defines an inspection-system architecture and evidence workflow. Neither project supplies the missing technical definition of the other.

The practical dependency is organizational. Both projects use the Hive, evidence custody, specialist routing, metrology input, and bounded synthetic demonstrations. Those shared resources must be scheduled so that work remains attributable to the correct project and one project’s exploratory output is not reused as evidence for the other.

## Drone project timeline currently available

The existing directive defines this order:

1. Establish one integrated internal bridge/weld inspection project.
2. Produce Baseline Evidence Register v1 and System Interface Map v1.
3. Recover at most three relevant managed artifacts through bounded evidence requests.
4. Define capture, registration, digital-twin, defect-finding, evidence-receipt, and reviewer interfaces.
5. Define acquisition requirements for CRS, units, transforms, calibration, time synchronization, RTK states, GNSS-denied coverage, occlusion, and swarm communication loss.
6. Define weld/NDE requirements, including modality, method, uncertainty, defect taxonomy, and qualified ground truth.
7. Define Truth Tax receipt and lineage requirements.
8. Define zero-trust identity, authorization, audit, and adversarial test requirements.
9. Produce one reproducible synthetic demonstration from capture fixture to registered twin to evidence-linked finding and review.

The directive prohibits flight, swarm command, hardware purchase, inspection certification, official filing, licensing, external release, and claims that immutable storage or inspection performance has been achieved.

## Dependency matrix

| Dependency area | Lattice Checkpoint A | Drone weld-inspection work | Relationship | Control |
|---|---|---|---|---|
| Baseline identity | New-design baseline ID and revision | Separate drone project and mission ID | Shared pattern, not shared evidence | Use distinct IDs, hashes, and output directories |
| Source custody | Documents 194/674 remain design-context exports | Historical inspection records and managed artifacts require byte hashes and receipts | Same custody discipline | Reuse the custody method, never the source classification |
| Topology or system definition | Mathematical topology, feature convention, geometry rules | Capture-to-review interfaces and system boundaries | Parallel definition work | Do not use a system interface map as lattice topology evidence |
| Units and coordinate systems | Geometry units and design coordinate frame | CRS, transforms, RTK/LiDAR frames, and time synchronization | Potentially useful method overlap | Review independently; record project-specific frames |
| Metrology | Feature size and tolerance definitions | Calibration, registration error, defect detectability, and uncertainty | Shared specialist capacity | Schedule Metrology as separate project assignments |
| Materials/process | Candidate lattice material and manufacturing process | Weld/NDE modality, material context, and qualified ground truth | Domain overlap only | Do not treat weld-inspection findings as lattice material/process qualification |
| Reproducibility | Future generator/CAD execution identity | Synthetic inspection prototype inputs, outputs, and receipt hashes | Shared reproducibility standard | Use separate execution manifests and artifact namespaces |
| Technical review | Qualified reviewer for baseline definition | Qualified NDE/inspection review for later acceptance | Separate authority | Name reviewers separately; no cross-approval |
| Hive scheduling | Sessions 0–8, ending at Checkpoint A disposition | First cycle through evidence register, interface map, and synthetic prototype | Shared worker and specialist pool | Run bounded cycles in separate missions |
| Public or external release | Not permitted | Not permitted | Same boundary | Keep both internal-only |

## Blocking dependencies

### Dependencies that block Checkpoint A

Checkpoint A remains blocked by the lattice-specific items already recorded:

- controlled mathematical topology;
- feature convention;
- units and coordinate system;
- envelope, cell period, density, feature size, tolerances, and closure rules;
- material and process classification;
- parameter provenance;
- deterministic generator or CAD identity; and
- owner and technical reviewer dispositions.

No drone project output can close these fields.

### Dependencies that block the first drone cycle

The drone project can begin internal architecture work without waiting for Checkpoint A. Its first cycle depends on:

- a distinct mission and evidence namespace;
- an owner-scoped evidence service and bounded retrieval limit;
- an assigned specialist set;
- an explicit distinction between original files, database-text exports, and historical leads; and
- a synthetic-prototype boundary that does not imply field performance.

The drone project does not need a physical drone flight, live bridge access, or a completed NDE ground-truth dataset to produce its first architecture and evidence register. Those are later inputs.

## Shared-resource conflicts

The main risk is contention for the same specialist roles and review capacity:

- Archimedes may be needed for source custody and receipt indexing in both projects.
- Quality/Metrology may be needed for lattice tolerances and drone calibration/error budgets.
- Process Development may support lattice manufacturing classification and drone inspection workflow constraints.
- The designated technical reviewer for the lattice cannot automatically serve as the qualified NDE or inspection reviewer.
- The Hive worker must not combine two project objectives in one mission packet.

Resolve this by assigning separate mission IDs, session IDs, output directories, evidence registers, and reviewer assignments. A specialist may contribute to both projects only through two separately labeled handoffs.

## Recommended parallel sequence

### Lane L — New lattice design

Continue Sessions 0–6 in the existing Checkpoint A schedule. The next lattice work is topology and feature representation, followed by coordinate/envelope definition and density/feature/tolerance definition. Do not generate geometry while the baseline remains incomplete.

### Lane D — Drone weld inspection

Run the first bounded cycle to produce Baseline Evidence Register v1 and System Interface Map v1. Route acquisition, NDE/materials, digital-twin, security, and Truth Tax questions to the assigned specialists. Preserve missing evidence as explicit gaps and produce one smallest reproducible synthetic demonstration only if its inputs and outputs can be retained and hashed.

### Coordination point

After each lane completes a bounded cycle, perform a coordination-only review of shared resource load, evidence custody conventions, and unresolved blockers. Do not merge the technical results. The coordination review may standardize packet structure, hash receipt format, and owner/project authorization fields.

### Later coordination

Once Checkpoint A passes, the lattice may propose a separate Checkpoint B artifact-generation work order. The drone project may separately propose a prototype or qualified inspection-readiness review. Neither proposal authorizes the other project’s downstream work.

## Exit criteria for this dependency review

This dependency review is complete when:

- the two projects have separate mission and evidence identities;
- shared owners and reviewers are assigned without cross-approval ambiguity;
- the lattice schedule remains the sole authority for Checkpoint A;
- the drone directive remains the sole authority for the drone project’s first cycle;
- no drone output is cited as lattice evidence;
- no lattice output is cited as weld-inspection or field-performance evidence; and
- any later physical, external, legal, or production action remains separately authorized.

## Current disposition

The recommended path is **parallel bounded exploration**. Begin the drone first-cycle architecture/evidence work and the lattice Session 1 definition work as separate Hive missions. Keep Checkpoint A `PENDING / NOT PASSED` until the lattice-specific deliverables and reviews are complete.
