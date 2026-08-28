# Axi Sovereign Real-System Research Record

## Scope and evidence rule

This research record supports the clean Axi Sovereign licensing and independent proof-of-concept architecture. It distinguishes authoritative requirements and established standards from optional design patterns. It does not determine patent validity, trade-secret ownership, license enforceability, engineering approval, regulatory status, physical performance, or commercial value.

## Models, simulations, and physical evidence

NASA-STD-7009A establishes practices for model and simulation development, use, credibility assessment, uncertainty characterization, sensitivity analysis, and results reporting. It emphasizes complete communication of model credibility, especially when results influence critical decisions, and defines data pedigree as traceability from source through transmission, storage, processing, and final use. [1]

For Axi Sovereign, every simulation record should preserve a context or proposed use, the real-world system or referent, assumptions and abstractions, input pedigree, model and solver versions, geometry and mesh, material definitions, boundary and initial conditions, convergence behavior, uncertainty and sensitivity information, outputs, caveats, reviewer scope, and accepted-use decision. A successful solver exit is not a physical validation or engineering approval.

| Evidence status | Meaning in Axi Sovereign |
|---|---|
| `simulation_completed_unreviewed` | A named solver completed and produced checksum-linked results; credibility is not established. |
| `simulation_reviewed` | A human reviewer assessed the record for a stated use and documented limitations. |
| `prototype_fabricated` | An independent fabricator returned build evidence for the exact licensed package; no performance conclusion follows automatically. |
| `physical_test_received` | A named originator submitted real test evidence and method records. |
| `validated_against_physical_test` | A qualified reviewer linked simulation predictions to physical results for a defined domain and use. |

## Additive-manufacturing digital thread

NIST describes a metals-additive-manufacturing digital thread and data package that links design, build, and inspection information. Its smart-manufacturing traceability work provides a reference model for securing product-data transactions and lifecycle linkage. [2] [3]

The Axi Sovereign data model should therefore link the original design, revision, technical specification, license package, recipient, agreement state, machine and material profiles, slicer or post-processor, G-code, build report, deviations, inspection, physical tests, and returned evidence. Blockchain is not required merely to achieve this linkage; an append-oriented ledger, signed attestations, immutable object versions, and independent backups can provide a simpler portable foundation.

## Trade-secret and license controls

WIPO's trade-secret management guidance identifies source code, prototypes, manufacturing processes, and business methods as information that may be protected when applicable law's criteria are satisfied. It emphasizes identifying secrets, controlling access, preventing leakage, protecting against contamination with third-party secrets, applying proportionate measures, and aligning licensing with a documented protection plan. WIPO specifically describes a non-manufacturing company licensing a secret process to another company, with the licensee responsible for using and protecting it within the license scope. [4]

The clean platform should maintain a trade-secret catalogue by category, not place complete secret content in a broadly visible description. Each licensing package must identify the exact recipient, permitted purpose, approved file versions, agreement reference and status, confidentiality classification, expiration and revocation state, and required evidence returns. Incoming files require origin and contamination review before they are mixed with Axi Sovereign records.

## Artifact provenance and attestations

The SLSA provenance model records what artifact was produced, the build type, externally controlled parameters, internally controlled parameters, resolved dependencies, builder identity, invocation identity, start and finish times, and byproducts. It is expressed through an in-toto attestation statement. [5]

The same structure can be adapted to engineering artifacts without claiming formal SLSA certification. Axi Sovereign should record a versioned `buildType`, complete external parameters, immutable input hashes, resolved tool and profile dependencies, worker or fabricator identity, invocation timestamps, output hashes, logs, and byproducts. Provenance demonstrates how an artifact was produced; it does not prove that the source design is safe, correct, novel, or fit for use.

## Zero-trust and remote fabricator exchange

NIST SP 800-207 states that zero trust provides no implicit trust based solely on network location or asset ownership and performs authentication and authorization for subjects and devices before establishing access to a resource. [6]

For Axi Sovereign, licensees, fabricators, engineering workers, administrators, devices, and services need distinct identities and least-privilege policies. Technical-package access should be time- and purpose-bounded, encrypted, logged, revocable, and tied to the package version. Owner-controlled infrastructure should preserve the same identity and policy boundaries rather than assuming that an internal network is trusted.

## Real CAD, solver, and slicer automation

OpenSCAD documents command-line operation for scripted solid-model generation. CalculiX is a finite-element package supporting model construction, calculation, and post-processing, including linear, nonlinear, static, dynamic, and thermal analyses. PrusaSlicer provides command-line automation for batch slicing and manufacturing pipelines. [7] [8] [9]

These programs do not establish the safety or validity of an output by themselves. A production worker must capture exact tool versions, container or environment digest, sanitized commands, parameters, dependencies, exit status, stdout/stderr, output hashes, and review state. Machine-specific G-code should be generated only after a real target machine and material profile are attached; Axi Sovereign can alternatively deliver approved STL/specification material and require the independent fabricator to generate and return its own G-code and build evidence.

## Architecture implications

| Control plane | Required design |
|---|---|
| Web application | Authorization, licensing-package records, Vault references, provenance, review status, revocation, and evidence return. |
| Object storage | Checksum-linked originals and derivatives, immutable or versioned retention, export manifests, encryption, and no public technical-file URLs. |
| Relational database | Versioned migrations and portable records for packages, artifacts, engagements, reviews, attestations, and audit events. |
| Engineering worker | Isolated real tools; no embedded secrets; exact version and invocation capture; resource and timeout limits. |
| Fabricator portal | Recipient identity, acknowledged terms, package-hash verification, return-evidence upload, and third-party attribution. |
| Ledger | Append-oriented receipts and hash chaining; not a substitute for signatures, independent review, or legal evidence rules. |
| Sovereign migration | Exportable SQL, S3-compatible object manifests, portable job payloads, source-controlled policies, documented recovery tests, and independently restorable backups. |

## Research limitations

Several ISO/ASTM and ASME standards are not fully public; references to their detailed requirements require licensed copies or qualified professional review. Secondary sources about G-code security and material traceability were not treated as binding standards. Public Sigstore infrastructure may not fit a future private or air-gapped deployment; the platform should keep attestation formats portable and choose public or owner-operated signing infrastructure later.

## References

[1]: https://ntrs.nasa.gov/api/citations/20160011121/downloads/20160011121.pdf "NASA-STD-7009A: Standard for Models and Simulations"
[2]: https://www.nist.gov/publications/towards-digital-thread-and-data-package-metals-additive-manufacturing "NIST: Towards a Digital Thread and Data Package for Metals Additive Manufacturing"
[3]: https://nvlpubs.nist.gov/nistpubs/ams/NIST.AMS.300-6.pdf "NIST AMS 300-6: Product Data Traceability Reference Model"
[4]: https://www.wipo.int/web-publications/wipo-guide-to-trade-secrets-and-innovation/en/part-iv-trade-secret-management.html "WIPO Guide to Trade Secrets and Innovation: Trade Secret Management"
[5]: https://slsa.dev/spec/v1.0/provenance "SLSA Provenance Specification v1.0"
[6]: https://csrc.nist.gov/pubs/sp/800/207/final "NIST SP 800-207: Zero Trust Architecture"
[7]: https://openscad.org/documentation.html "OpenSCAD Documentation"
[8]: https://www.calculix.de/ "CalculiX: A Three-Dimensional Structural Finite Element Program"
[9]: https://www.prusa3d.com/p/prusaslicer/ "PrusaSlicer"
