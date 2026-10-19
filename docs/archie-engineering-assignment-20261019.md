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

## Current controlled record

Archie’s initial manifest contains five local engineering/document files totaling 17,109,368 bytes. Five corresponding hash records were inserted into the owner-scoped Master Evidence Register under IDs 150001–150005. They remain `pending_review`, internal-only, and non-qualifying.

## Next queue

1. Dr. Kael Struthers / lattice engineering: review the concept surface and decide whether controlled repair or re-export is warranted.
2. Materials/AM review: replace placeholder material inputs with a cited, revision-controlled Ti-6Al-4V material model.
3. FEA review: approve mesh sizing, element quality thresholds, platen/contact assumptions, load units, and convergence plan before any solver run.
4. Metrology/physical test: define correlation coupons and acceptance criteria. No 15,000 PSI result is inferred from the current package.
5. Commercial/legal: keep all artifacts internal until provenance, engineering qualification, and disclosure review are complete.
