# Master Evidence Register — deterministic product-line routing review

**Reviewed:** 2026-10-18  
**Scope:** Owner-scoped Master Evidence Register routing metadata only  
**Boundary:** No historical message, memory, transcript, or artifact body is reproduced in this report. No model, embedding, external lookup, or raw-byte retrieval is used in the routing logic.

## Why the routing rule changed

The original first-match keyword order could silently assign a mixed-domain historical record to the first product line it matched. That was unsafe for an evidence register because it can make a product-line label look like a technical conclusion.

The revised classifier is pure local TypeScript and uses this conservative decision order:

1. Normalize the text and test the title or attachment filename using strong, boundary-aware product-line anchors.
2. Accept a title classification only when it has exactly one strong product-line match and the supporting notes have no conflicting product line.
3. When the title does not classify, test the bounded routing text using the same strong anchors.
4. Route zero-match, multi-match, or title/note-conflict records to **Secure Documents** rather than forcing an engineering, cryptographic, medical, materials, or inspection classification.

## Rule refinements

| Product line | Retained strong anchors | Broad/ambiguous terms removed or constrained |
|---|---|---|
| Medical | medical, clinical, patient, HIPAA, diagnostic, laboratory, healthcare, biomedical, in-vitro | bare `health`; bare `lab` |
| Inspection | inspection/inspect, LiDAR, RTK, NDT/NDE, ultrasonic, thermal capture/imaging; contextual weld/bridge/drone patterns | standalone weld, bridge, drone, acoustic |
| Cryptographic | cryptographic terms, PQC, LWE, BKZ, LLL, Kannan, cipher, private key, post-quantum; contextual entropy | standalone entropy |
| Materials | tungsten, alloy, metallurgy, powder, additive manufacturing; contextual materials and stealth-material terms | standalone material; standalone stealth |
| Lattice | lattice, gyroid, TPMS, Femap, Simcenter, finite element, AMIL, QRLS, IPDL; contextual STL/mesh/geometry/FEA | standalone STL, mesh, geometry, FEA |
| Secure Documents | explicit fallback for zero, multiple, or conflicting matches | no forced priority assignment |

## Read-only routing sample audit

The audit examined **11,507** historical Boardroom records without outputting message bodies, filenames, or internal identifiers.

| Measure | Record count |
|---|---:|
| Existing-rule zero-match / Secure Documents fallback | 3,986 |
| Existing-rule exactly one-track match | 3,088 |
| Existing-rule multi-track match | 4,433 |
| Revised strong-rule zero match | 6,051 |
| Revised strong-rule exactly one-track match | 3,004 |
| Revised strong-rule multi-track match | 2,452 |

A reproducible review sample is selected per weak-keyword stratum by the lowest five SHA-256 digests of `MER-product-line-audit-v1:<internal record id>`. The sample body remains in the owner-scoped application and is not exported by this report.

| Ambiguous-token stratum | Eligible records | Deterministic sample size |
|---|---:|---:|
| Bare material/stealth without a materials anchor | 1,370 | 5 |
| Weld/bridge/drone/acoustic without an inspection anchor | 467 | 5 |
| Bare lab without a medical/laboratory anchor | 189 | 5 |
| Generic STL/mesh/geometry/FEA without a lattice anchor | 113 | 5 |
| Bare health without a medical anchor | 61 | 5 |
| Bare entropy without a cryptographic anchor | 10 | 5 |

## Validation requirements

- Fixture tests must cover positive anchors, excluded broad terms, collision cases, punctuation, and acronym boundaries.
- The classifier must run twice on the same snapshot with byte-identical `(sourceKey, productTrack, productLine)` output.
- Record ordering must not alter the result.
- Product-track and product-line fields must always be derived from the same classifier result.
- Product-line routing remains a discovery aid and does not validate a claim, provenance, engineering result, cryptographic construction, legal status, or commercial readiness.

## Evidence posture

This review changes only deterministic categorization rules. It does not retrieve Vault bytes, recompute any historical artifact digest, modify artifact availability, approve a package, or authorize external distribution.
