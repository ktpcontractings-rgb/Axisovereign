# Axi Sovereign Real Engineering Toolchain Architecture

## Purpose

This architecture converts Boardroom engineering directives into **real, inspectable tool jobs**. A text model may help formulate requirements or explain results, but it does not create an STL, finite-element result, slicer output, or G-code merely by saying that it did. Every engineering artifact must come from a named deterministic tool execution or a preserved user-supplied original.

The web application remains the control, authorization, provenance, and review surface. CAD, finite-element, slicing, and G-code processes run in an isolated worker environment with the actual engineering programs installed.

## Execution-host options

| Approach | Tradeoffs | Cost | Setup Complexity |
|---|---|---:|---:|
| Owner-controlled engineering workstation | Highest immediate data control and direct access to the actual printer/CNC profiles. The machine must be online for jobs and requires controlled remote access, backups, and patching. | Uses existing hardware and electricity | Medium |
| Dedicated owner-controlled server or future mainframe worker | Best long-term sovereignty, reproducibility, isolation, queue processing, and storage control. Requires server administration and enough CPU/RAM for CAD/FEA workloads. | Hardware, power, and maintenance | High |
| Managed web control plane with manual artifact registration | Lightest interim route. The application records externally generated artifacts and checksums, but does not claim that it ran CAD, a solver, or a slicer. | No separate worker required | Low |

The first two approaches support real tool calls. The third is a safe interim mode until an engineering worker is attached. The current managed web runtime is not treated as the CAD/solver host because production needs system binaries, job isolation, machine profiles, and potentially resources beyond a request-scoped Node process.

## Initial deterministic tool adapters

| Stage | Candidate adapter | Real output | Evidence captured |
|---|---|---|---|
| Parametric geometry | OpenSCAD CLI or a separately approved CAD adapter | Source model and STL/3MF export | Tool name/version, source hash, parameters, command arguments, stdout/stderr, exit code, output hash, geometry receipt |
| Mesh inspection | Deterministic mesh analyzer | Triangle count, bounds, manifold/orientation checks, units declaration, surface/volume estimates where mathematically supported | Analyzer version, input hash, assumptions, warnings, report hash |
| Structural/thermal physics | CalculiX solver | Solver input deck and result files | Solver/version, material model source, units, geometry/mesh hashes, loads, constraints, contact assumptions, convergence, residuals, result hashes |
| Additive slicing | PrusaSlicer CLI or a machine-approved alternative | Machine-specific G-code and slicing report | Slicer/version, STL hash, printer/firmware profile hash, material profile hash, nozzle, layer, support, speed, temperature, start/end scripts, output hash |
| CNC post-processing | Controller-specific approved post-processor | Controller-specific G-code | CAM/post-processor/version, stock, work coordinate system, tool library, feeds/speeds, controller profile, simulation/dry-run evidence, output hash |

OpenSCAD provides documented command-line operation for scripted solid-model generation. [1] CalculiX is a finite-element package supporting model building, solving, and post-processing for linear, nonlinear, static, dynamic, and thermal analyses. [2] PrusaSlicer documents command-line automation for batch slicing and manufacturing-pipeline integration. [3]

## Artifact provenance contract

Every engineering job must preserve the following immutable fields:

| Evidence class | Required fields |
|---|---|
| Identity | Job UUID, owning user, project, stage, parent job, created/started/completed timestamps |
| Tool | Adapter ID, tool name, exact version, worker ID, container or environment digest |
| Inputs | Original file IDs and SHA-256 hashes, units, parameters, source references, machine/material/profile IDs and version hashes |
| Execution | Sanitized command/arguments, working-directory policy, resource limits, timeout, stdout/stderr object keys and hashes, exit code |
| Outputs | Artifact type, MIME type, byte count, object-storage key, SHA-256, generated-by-job relationship |
| Review | Automated checks, warnings, simulation status, physical-test status, reviewer identity, review scope, decision, timestamp |
| Chain | Prior event hash, current event hash, ledger receipt, supersession/revocation links |

Secrets never appear in commands, logs, source files, job parameters, or artifacts. The worker authenticates with a dedicated rotated credential stored only in managed secret controls.

## Physics simulation record

A simulation is a numerical result, not a physical test. The application must preserve:

| Simulation evidence | Required contents |
|---|---|
| Problem definition | Geometry revision and hash, units, coordinate system, physics domain, analysis type |
| Materials | Constitutive model, property values, temperature dependence, source/citation, uncertainty |
| Boundary conditions | Loads, constraints, contacts, initial conditions, symmetry and simplifications |
| Discretization | Mesher/version, element types, mesh size/distribution, element/node counts, quality checks |
| Solver | Solver/version, method, increments, tolerances, convergence history, warnings and failures |
| Results | Requested quantities, raw result artifacts, derived calculations, units, plots, uncertainty/sensitivity analysis |
| Validation | Mesh-convergence study, benchmark/analytical comparison where applicable, physical-test comparison only when real test evidence exists |

Statuses remain distinct: `draft`, `queued`, `running`, `completed_unreviewed`, `reviewed_simulation`, `validated_against_test`, `rejected`, and `superseded`. A successful solver exit is not equivalent to engineering approval.

## G-code production gate

G-code remains `engineering_draft` until all applicable gates pass:

1. The exact machine make/model, controller/firmware, kinematics, build volume or travel limits, and emergency-stop procedure are recorded.
2. The material, stock/filament, tool/nozzle, fixtures, offsets, feeds/speeds, temperatures, supports, and safety envelope are versioned.
3. The generating STL/CAD/CAM source and all profiles are checksum-linked.
4. The slicer or post-processor exact version and sanitized command are preserved.
5. Static checks find no unsupported commands, out-of-envelope travel, missing homing/coordinate assumptions, or unsafe thermal/spindle states.
6. A machine-specific preview/simulation is reviewed.
7. A controlled dry run or approved first-article procedure is recorded.
8. A qualified human reviewer approves the exact output hash for the exact machine profile.

The application must never label G-code `production_ready` merely because generation completed.

## Sovereign portability contract

The application control plane must not depend on a proprietary worker. Tool adapters use a versioned HTTP/queue contract and object-storage references so the worker can move from an interim workstation to an owner-controlled mainframe.

| Component | Portability requirement |
|---|---|
| Relational data | Versioned SQL migrations, exportable schema and records, no hidden platform-only business state |
| Artifact storage | S3-compatible object keys and checksum-based receipts, with export manifests |
| Job queue | Versioned job payloads, lease/heartbeat semantics, idempotent completion, retry history |
| Agent configuration | Source-controlled profile metadata and explicit evidence references; secrets externalized |
| Audit/ledger | Append-oriented event export with previous/current hashes and verification utility |
| Tool workers | Containerizable adapters with pinned versions, resource limits, reproducible test fixtures, and no embedded credentials |
| Networking | Mutual authentication, least-privilege service identities, allowlisted endpoints, TLS, and revocable worker enrollment |

## Present implementation boundary

The clean Axi Sovereign application currently preserves supplied STL metadata and source-backed agent/profile records. It does **not** yet claim to run CAD, finite-element analysis, slicing, G-code generation, physical testing, or autonomous production. Activation requires selection and enrollment of a real worker host plus the exact target machine and material profile.

## References

[1]: https://openscad.org/documentation.html "OpenSCAD Documentation"
[2]: https://www.calculix.de/ "CalculiX: A Three-Dimensional Structural Finite Element Program"
[3]: https://www.prusa3d.com/p/prusaslicer/ "PrusaSlicer"
