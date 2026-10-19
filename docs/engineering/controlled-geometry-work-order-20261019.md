# Controlled Geometry Work Order

**Work order:** AXI-LATTICE-GEO-20261019-01  
**Package:** `AXI-SCAD-BOUNDED-LATTICE-20261019-v3`  
**Status:** `PENDING_QUALIFIED_ENGINEERING_REVIEW`  
**Classification:** Internal-only; no manufacturing, licensing, or external release authorization

## Purpose

Create a supportable geometry-and-analysis evidence chain for the Ti-6Al-4V lattice concept while preserving the original evidence package unchanged. This work order does **not** approve the existing STL, infer a 15,000 PSI result, or authorize fabrication.

## Immutable baseline

The following managed records are the unchanged baseline and must remain read-only:

- Vault `3930003`: `axi_lattice_coupon_v0_1_concept.stl`
- Vault `3930004`: `axi_lattice_coupon_v0_1.scad`
- Vault `3930005`: `FEA_INPUT_TEMPLATE.inp`
- Vault `3930006`: Ti-6Al-4V study card
- Vault `3930007`: mesh acceptance criteria
- Vault `3930008`: compression boundary conditions
- Vault `3930009`: mesh convergence plan

Any new file must receive a new revision identifier, SHA-256 digest, creation receipt, and parent-reference to the baseline. No repair, cleanup, re-export, or normalization may be written over the baseline bytes.

## Gate 0 — Qualified review decision

**Owner:** Dr. Kael Struthers or another explicitly designated qualified lattice/AM reviewer.  
**Required decision:**

1. **Preferred path: authoritative re-export** from a validated parametric source that defines topology, units, envelope, cell size, tolerances, and intended manufacturing process; or
2. **Exception path: justified repair study** only if the source is unavailable or demonstrably non-authoritative.

The decision must state why the selected path preserves design intent, what inputs are authoritative, and what limitations remain. The current SCAD wrapper is not sufficient as an authoritative parametric source because it imports the defective STL.

## Gate 1 — Controlled geometry revision

Deliver a new revision such as `axi_lattice_coupon_v0_2` with:

- source or repair-study identifier and parent hashes;
- authoritative units and coordinate convention;
- envelope, unit-cell dimensions, strut/wall parameters, porosity, and tolerances;
- deterministic generation or repair parameters;
- native/source artifact plus exported STL/3MF/STEP where applicable;
- before/after topology report;
- independent SHA-256 manifest;
- reviewer disposition: `ACCEPT_FOR_MESH_STUDY`, `REVISE`, or `BLOCKED`.

A revision is not authoritative merely because it is watertight. It must also be traceable to approved design intent and units.

## Gate 2 — Independent mesh acceptance

A reviewer other than the person generating the mesh must verify:

- watertightness, consistent winding, manifoldness, self-intersection checks, duplicate/degenerate facet checks;
- minimum feature/strut dimensions and scale/unit sanity;
- tetrahedral element count, zero/negative volumes, duplicate IDs, orphan nodes;
- scaled Jacobian and aspect-ratio thresholds;
- zero free surface edges for the volume model;
- mesh input/output hashes and tool versions.

A failed hard gate blocks deck generation and solver execution. A passing mesh is mesh-ready evidence only, not engineering qualification.

## Gate 3 — Material assignment and solver inputs

Create a new solver deck; never modify `FEA_INPUT_TEMPLATE.inp` in place. The deck must bind:

- exact geometry and volume-mesh hashes;
- material-card revision, provenance, product form, heat treatment, build orientation, and lot assumptions;
- element formulation and solver/version;
- compression boundary conditions, load units, contact/friction assumptions, and output requests;
- failure criteria and uncertainty limitations;
- reproducible command, environment lock, return code, and input manifest.

The current Ti-6Al-4V card is an internal elastic study input, not a qualified strength/allowable model. Any strength claim requires material-specific evidence and review.

## Gate 4 — Three-level convergence

Run the approved 2.0 mm, 1.5 mm, and 1.0 mm target meshes using identical geometry revision, material, boundary conditions, solver settings, and output definitions. Record for each run:

- mesh metrics and exact hashes;
- solver version, command, return code, stdout/stderr hashes;
- displacement, reaction force, peak stress, strain energy, and relevant field outputs;
- result-file hashes and reviewer checks.

The current plan requires successive changes in reaction force, peak von Mises stress, displacement, and strain energy to be no more than 5%. If a metric fails, the study remains non-converged and cannot proceed to correlation.

## Gate 5 — Physical correlation

Before any performance or manufacturing statement, define and execute a controlled coupon correlation plan with:

- exact geometry revision and dimensional metrology;
- material product form, powder lot, machine/build record, orientation, thermal treatment, and surface condition;
- test fixture, platen/contact convention, loading rate, instrumentation, calibration, and environmental conditions;
- failure mode and location, uncertainty, repeat count, and raw-test-file hashes;
- like-for-like comparison between measured and simulated quantities using identical units and definitions;
- independent engineering review of discrepancies and model updates.

No 15,000 PSI claim is supportable until the applicable stress definition, test method, material state, geometry revision, analysis, and physical evidence are all reconciled.

## Required evidence package

The closeout package must contain, at minimum:

1. qualified-review decision;
2. authoritative source or repair-study record;
3. revisioned geometry files and parent-hash manifest;
4. independent topology and mesh-acceptance report;
5. material assignment and provenance record;
6. solver deck, environment, command, and input manifest;
7. three mesh-level convergence reports and solver outputs;
8. physical-correlation protocol, raw-data hashes, and comparison matrix;
9. reviewer identities, dates, dispositions, and signed response hashes;
10. final claim boundary and release decision.

## Current disposition

`BLOCKED_FOR_FEA_AND_MANUFACTURING_USE` remains the correct status for Vaults `3930003–3930009`. No controlled geometry revision has been created by this work order yet. The next action is the qualified-review decision at Gate 0, followed by a separately versioned re-export or justified repair study.

**Mandatory label:** Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data.
