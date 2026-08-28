# Axi Sovereign, LLC — Engineering Execution Input Gates

**Status:** Administrator operating control; no engineering job is executed by this document.  
**Prepared by:** Manus AI  
**Last updated:** 2026-08-28

> **No simulation result, machine-ready G-code, physical-test result, certification, safety determination, or manufacturing-readiness conclusion is created here.** This document defines the minimum evidence required before Axi Sovereign records work performed by a separate, real tool environment or independent fabricator.

NASA’s model-and-simulation credibility guidance emphasizes intended use, input pedigree, uncertainty, sensitivity, and clear results reporting. A completed solver run therefore remains a simulation result, not physical validation. [1] NIST’s additive-manufacturing digital-thread research supports linking design, build, and inspection records across the lifecycle. [2] The application implements these concepts as controlled metadata and checksum-linked Vault references, without claiming compliance certification.

## 1. Universal input gate

Every engineering job record must identify the exact verified Vault source, SHA-256 checksum, source version, units, proposed use, external executor, tool/vendor/version, execution environment, immutable parameters, log reference, result artifact checksum when available, and review state. Provenance explains what was used and what was returned; it does not prove correctness, safety, novelty, fitness, or performance. [3]

| Input | Required record | Blocking condition |
|---|---|---|
| Geometry or source artifact | Verified Vault document ID, filename, checksum, revision, coordinate convention, and explicit units | Missing or ambiguous units; pending/rejected Vault status; checksum mismatch |
| Intended use | Bounded research, inspection, simulation, slicing, or proof-of-concept purpose | Production, safety-critical, medical, regulatory, or scale-manufacturing use without separate qualified review |
| External execution | Named organization/operator, environment identity, actual tool/vendor/version, and external receipt/log reference | Managed application is represented as having run a tool it did not run |
| Parameters | Canonical machine-readable manifest and manifest checksum | Parameters are incomplete, mutable, or only described conversationally |
| Returned output | Separately ingested and verified Vault artifact with checksum | Output is absent, unverified, overwritten, or represented by a screenshot alone |
| Review | Named reviewer role, scope, reference, caveats, and timestamp | Automatic or anonymous approval; review credentials or authority are merely assumed |

## 2. Physics simulation gate

The following records are mandatory before a simulation may be represented as reproducible. “Completed” means only that the identified external tool reported completion and returned checksum-linked output.

| Category | Required evidence |
|---|---|
| Solver and model | Solver name/version, analysis type, model revision, environment/container digest when available, and execution log reference |
| Geometry | Verified geometry artifact, checksum, units, coordinate system, preprocessing/repair actions, and idealizations |
| Materials | Source-backed material definition, units, temperature/rate dependence where relevant, uncertainty/ranges, and material-data source reference |
| Loads and boundaries | Complete boundary/initial conditions, contacts/interfaces, constraints, load histories, symmetries, and assumptions in an immutable manifest |
| Mesh/discretization | Element or discretization type, characteristic sizes, quality indicators, local refinement, degrees of freedom, and mesh artifact/reference |
| Convergence | Residual/termination criteria, mesh-independence or refinement evidence where applicable, solver warnings, and non-convergence disclosure |
| Outputs | Verified output artifact/checksum, requested quantities, units, extraction method, and log/error record |
| Credibility | Uncertainty statement, sensitivity record where applicable, validation status, review scope, and stated domain of use |

Simulation statuses must remain explicit: `not_validated`, `independent_review_pending`, `review_recorded`, or `rejected`. A simulation must never be labeled a physical test. Physical validation requires separately supplied real-world specimen, machine, procedure, measurement, calibration, environmental, and result evidence from a named originator.

## 3. G-code machine-specific review gate

Generic G-code approval is prohibited. A G-code record may be reviewed only for one identified machine/material/tooling configuration and one checksum-locked file. Slicer command-line capability does not itself establish that generated machine instructions are safe or correct; the real slicer/post-processor version and all selected settings must be captured. [4]

| Required input | Minimum machine-specific record |
|---|---|
| G-code artifact | Verified Vault document, exact SHA-256, source model/package version, generator, generation timestamp, and immutable parameter manifest |
| Machine | Manufacturer/model, unique machine or configuration identifier, controller/firmware version, build volume, axes/kinematics, and current maintenance/calibration reference |
| Process/tooling | Process type, nozzle/tool diameter or equivalent tooling, build plate/fixture, temperatures/speeds/feeds, cooling/shielding/environment, and machine limits |
| Material | Exact material designation, supplier/lot when available, condition, dimensional form, process window source, and handling/safety documentation reference |
| Slicer/post-processor | Tool/vendor/version, machine profile checksum, material profile checksum, post-processor name/version/configuration checksum, and full settings manifest |
| Safety envelope | Travel, temperature, speed/feed, acceleration, pressure/power, collision, purge/start/end, interlock, ventilation/PPE, and emergency-stop review appropriate to the process |
| Dry run | Independently returned dry-run or machine-simulation evidence, checksum, date, operator/originator, deviations, warnings, and disposition |
| Qualified human review | Reviewer identity/role as supplied, review reference, scope, caveats, and recorded acceptance or rejection for the exact machine/material/file combination |

The application must always keep `productionReady = false`. A recorded machine-specific review is not certification, regulatory clearance, scale-production readiness, or a warranty. Any change to the G-code checksum, machine, firmware, material, tooling, slicer/post-processor, safety envelope, or dry-run evidence requires a new review record.

## 4. Inputs still required from the owner or independent fabricator

The recovered gyroid STL is archive-only metadata; the present record does not supply a target printer, firmware, material, process, tooling, slicer profile, safety envelope, or verified G-code. Before real execution planning, provide the exact files or records listed below through controlled intake. Do not use the protected architect’s-scale image unless the owner separately authorizes a checksum-only operation; it must not be reopened, rendered, or OCR’d.

| Priority | Needed input | Current treatment |
|---|---|---|
| 1 | Exact simulation question and accepted-use decision | Not supplied; no solver should be selected merely from the geometry |
| 2 | Material identity and source-backed properties | Not supplied; no property values will be invented |
| 3 | Load cases, boundary/initial conditions, contacts, environment, and validation target | Not supplied; no physics result can be claimed |
| 4 | Target machine, controller/firmware, tooling/nozzle, build volume, process, and safety documentation | Not supplied; generic G-code review remains blocked |
| 5 | Slicer/post-processor and complete machine/material profiles | Not supplied; no machine instructions will be generated or approved |
| 6 | Original G-code and any prior simulation/test package | Not presently verified in the clean Vault; intake requires checksum, attribution, and classification before use |
| 7 | Independent dry-run, build, inspection, and physical-test evidence | Not supplied; any future evidence must retain third-party attribution |

## References

[1]: https://ntrs.nasa.gov/api/citations/20160011121/downloads/20160011121.pdf "NASA-STD-7009A: Standard for Models and Simulations"
[2]: https://www.nist.gov/publications/towards-digital-thread-and-data-package-metals-additive-manufacturing "NIST: Towards a Digital Thread and Data Package for Metals Additive Manufacturing"
[3]: https://slsa.dev/spec/v1.0/provenance "SLSA Provenance Specification v1.0"
[4]: https://www.prusa3d.com/p/prusaslicer/ "PrusaSlicer"
