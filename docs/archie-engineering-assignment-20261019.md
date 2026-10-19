# Archimedes / Archie — Engineering Pipeline Assignment

**Classification:** Restricted, internal engineering and validation track  
**Product lines:** Lattice, materials, inspection, and secure documents  
**Current state:** Hash integrity recorded; technical claims unvalidated.

## Responsibilities

Archie maintains the local `axi_engineering_pipeline.py` and the bounded legacy-file hash manifest. The pipeline may validate mesh topology, generate a Gmsh volume mesh, and produce a CalculiX study deck. It does not certify geometry, material properties, manufacturability, strength, safety, or physical performance.

Every output must retain this evidence label:

> Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data.

The system must not describe an unsimulated or untested geometry as certified, production-ready, manufacturing-qualified, or 15,000 PSI validated.

## Current toolchain

- `trimesh` and `meshio`: bounded surface parsing, cleanup, round-trip, and topology checks.
- Gmsh Python API: tetrahedral volume meshing after a watertight/volume check.
- CalculiX 2.21: optional study-deck execution only; execution is opt-in and does not create acceptance evidence by itself.
- SHA-256: deterministic provenance for every input and generated output.

## Controlled study controls

The pipeline now loads four hashed, revision-controlled control files before it can generate a CalculiX deck or run CalculiX:

- `engineering/ti-6al-4v-study-card-v1.json` — linear-elastic internal study input: 113.8 GPa midpoint modulus, Poisson ratio 0.31, density 4.42 g/cm³. Yield and ultimate strength remain unset because lot, process, orientation, and heat-treatment data are not established.
- `engineering/mesh-acceptance-v1.json` — hard gates: at least 100 tetrahedra, zero zero-volume or negative-volume elements, minimum scaled Jacobian 0.20, maximum edge aspect ratio 8.0, and zero boundary edges for a volume-ready surface.
- `engineering/compression-boundary-conditions-v1.json` — bottom face fully fixed; top face laterally restrained and driven by -0.10 mm global-Z displacement; friction and platen contact are explicitly not modeled in this screening study.
- `engineering/mesh-convergence-plan-v1.json` — three runs at 2.0, 1.5, and 1.0 mm target size using identical material, boundary, solver, and output settings. Successive changes in reaction force, peak von Mises stress, displacement, and strain energy must each be at most 5%.

These controls are approved for an internal screening study only. A failed mesh gate blocks deck generation and solver execution. A passing study still does not establish material qualification, physical correlation, manufacturing readiness, or a 15,000 PSI result.

## Current controlled record

Archie’s initial manifest contains five local engineering/document files totaling 17,109,368 bytes. Five corresponding hash records were inserted into the owner-scoped Master Evidence Register under IDs 150001–150005. They remain `pending_review`, internal-only, and non-qualifying.

## Next queue

1. Dr. Kael Struthers / lattice engineering: execute Gate G0 in `docs/engineering/controlled-geometry-work-order-20261019.md` and decide whether controlled repair or authoritative re-export is warranted. The original Vault 3930003–3930009 records are immutable and must not be overwritten.
2. Materials/AM review: replace placeholder material inputs with a cited, revision-controlled Ti-6Al-4V material model.
3. FEA review: approve mesh sizing, element quality thresholds, platen/contact assumptions, load units, and convergence plan before any solver run.
4. Metrology/physical test: define correlation coupons and acceptance criteria. No 15,000 PSI result is inferred from the current package.
5. Commercial/legal: keep all artifacts internal until provenance, engineering qualification, and disclosure review are complete.

The controlled work order is the source of truth for revision lineage, independent mesh acceptance, solver-input binding, three-level convergence, and physical correlation. Until Gate G0 is recorded, Archie may prepare metadata and bounded reports but must not represent a new geometry revision as authoritative or run a release-oriented analysis.
