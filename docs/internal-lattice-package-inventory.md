# Internal-Only Lattice Package Inventory

**Status:** Internal working inventory; **not approved for export, licensing, fabrication, inspection delivery, or external transmission**.

**Prepared:** 2026-09-25 UTC

## 1. Release disposition

No authoritative lattice release package has been identified in the currently inventoried workspace. In particular, no verified STL, STEP/IGES CAD package, production G-code, qualified FEA result set, metrology package, material certificate, process qualification record, or release manifest with artifact IDs was found in the project, export, or upload locations searched. Therefore, there is currently **no releasable lattice package to send**.

The existing files are separated below into: (a) controlled historical evidence, (b) repository source and research tools, and (c) missing release evidence. Nothing in this inventory is represented as physically validated, manufacturing-qualified, export-cleared, or licensed.

## 2. Controlled historical evidence package

| Filename | Observed version / identity | Owner or source | Intended use | Material/process information | Recipient/country | Classification | Artifact or Ledger IDs | Current hash/status |
|---|---|---|---|---|---|---|---|---|
| `/home/ubuntu/exports/axi-butterfly-archimedes.zip` | Controlled archive; modified 2026-09-18 07:25:11 UTC | Exported from Neon project `hidden-butterfly-74782380`, production branch `br-delicate-water-aqldjuv0` | Internal read-only research, provenance review, and chain-of-custody planning | Not a manufacturing package; historical database records and metadata | None; no external destination specified | Internal; sanitized owner-level evidence export | Contains source row/table identifiers where safe; no release artifact IDs established by this inventory | SHA-256 `12b373f203ace5b32ae956d6e4a84a9c419b164067f2f59473bdc8ecc7cb1298` |
| `ARCHIMEDES_EXPORT_MANIFEST.md` | Manifest in the controlled archive | Butterfly export process | Scope, omission, availability, and chain-of-custody reference | Explicitly says unavailable object bytes remain unavailable | Archimedes is the intended internal review role; no handoff is treated as externally delivered | Internal-only; no credentials | Historical IDs retained where safe; no authoritative lattice release IDs | Present; manifest states `external_api_keys` and protected content are excluded |
| `SIGMA_EVIDENCE_HANDOFF.md` | Bounded evidence handoff document | Butterfly export process | Internal synthesis only | Not a technical qualification record | Internal only | Internal-only | No new release IDs | Present |

The archive contains the 42-agent roster, R&D knowledge, Boardroom transcript pages, research and chain-of-custody records, document versions, forensic logs, Truth Tax ledger records, research handoffs/hypotheses/sprints/tasks, user-file metadata, meeting transcripts, projects, Vault metadata, remaining non-secret table records, and 43,431 tool-health snapshots. It is **not** an authoritative set of lattice fabrication artifacts.

## 3. Repository engineering and research artifacts

The following are present in the checked-out `main` baseline at commit `a4fecdc1ac266494ae9af32bf0a5ad03c9e5e2cb`. They are source or research artifacts, not a release package.

| Path | Size | Intended use | Material/process information | Classification | Artifact/Ledger ID | SHA-256 |
|---|---:|---|---|---|---|---|
| `server/dynamic-root/dynamicRootMonolith.ts` | 2,048 bytes | Internal bounded derived-output generation | No qualified material/process record | Internal trade-secret-adjacent source; server-side only | None recorded in this inventory | `a6bf94f95b3339b879928da312bdd13b35cfdee0affe56af14fe7277745bd0f8` |
| `server/dynamic-root/TDAMathProxy.ts` | 1,462 bytes | Internal mathematical proxy | No qualified material/process record | Internal source; protected | None recorded | `24f85208a6eb6121e3ec618cf22ffe4026b43366526da3d5fbb52ea0e16ad425` |
| `server/dynamic-root/Calibration.ts` | 1,557 bytes | Heuristic calibration metadata | Explicitly not physical validation | Internal source; review-only | None recorded | `1dd685761259167628d7045c553540597e56acef1932f576dd7a63103bd27e3c` |
| `server/dynamic-root/routers.ts` | 958 bytes | Internal payload routing | No manufacturing qualification | Internal source; protected | None recorded | `42b42b8578d99c249dbfbbdc5c981827e139213f4c1f5df400aa43afd40b5c0d` |
| `server/dynamic-root/patentPipeline.ts` | 1,579 bytes | Internal draft/pipeline baseline | No legal filing or technical acceptance implied | Internal source | None recorded | `08a7b5a9d557c0ef5e87f1ffb82225ed9e1e423d833b3d0efcd2ebbcfb617360` |
| `server/tda/dynamic_root.py` | 9,792 bytes | Internal TDA proxy for drone, bridge, weld, and metal inspection analysis | Analysis-only; no inspection certification or digital-twin acceptance implied | Internal source; owner-supplied/protected | None recorded | `c10cb3e5560742c526c5586d243334a00a1ae7d0e411768208c89300dbb07db7` |
| `server/tda/sequenceAnalysis.ts` | 3,146 bytes | Server adapter for bounded TDA workstreams | Does not establish metrology or DOT acceptance | Internal source | None recorded | `9362dc0b371405cfe196362d9c0a9beac4684b1f806d513b633de86059d0884a` |
| `scripts/kannan_lwe_audit.py` | 9,563 bytes | Reproducible toy LWE/Kannan audit | Cryptology experiment only; unrelated to physical lattice release | Internal research tool | None recorded | `3180ea68ea5d5e9b0df825127d8d76897dcafa1bb5ffb1a335f9151f849910d7` |
| `scripts/requirements-kannan-audit.txt` | 47 bytes | Dependency record for the toy audit | No engineering material/process data | Internal research support | None recorded | `c49a6e3168ea5164f5949a8e04b01e81544847d1ebc719de7e5991875ddb8757` |
| `docs/schedule-split-validation-gates.md` | 3,844 bytes | Evidence-gate and branch-boundary record | Explicitly rejects physical/PQC qualification claims | Internal governance record | None recorded | `50732789a09dd1a658f63e98b9c3266c2e6c7d6cb912fe8ce9236b51408548c0` |

The isolated `experimental-crypto-pqc` branch is at commit `ba072e69901b59a9f2c6e51dd132f09044354502`. It remains separate from `main`; no crypto branch files are treated as physical engineering release material.

## 3A. Additional local package and audit records

The local scan found the following records. They are **not** verified release artifacts:

| Path | Recorded identity/status | Intended use | IDs recorded | Classification | SHA-256 |
|---|---|---|---|---|---|
| `docs/technical-packages/AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_REGISTRATION.json` | Package `AXS-LIC-2026-MTIZ8JAN`, package version `0.1`, operations archive version `0.2`; status `draft`; manifest `open`; package artifact release status `engineering_draft` | Internal evidence-controlled development and separately authorized prototype planning | Package ID `1`; Vault document ID `60001`; package artifact ID `30001`; opportunity `AXS-OPP-2026-MTIY6O4U` | Confidential internal draft; prototype and delivery not approved; manufacturing and physical testing recorded false | `b4686c28aefa311ec17117cb09510c1a46ba5f21ecb06220789543a715dcece8` |
| `docs/technical-packages/AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_v0.2/PACKAGE_WORKBOOK.md` | Revision `v0.2`; 12 build-to-test work items; 0 complete; required inputs remain blank | Internal evidence-controlled development and preparation for an independently authorized prototype/test program | References package `AXS-LIC-2026-MTIZ8JAN` and opportunity `AXS-OPP-2026-MTIY6O4U` | Internal confidential engineering workbook; not a release approval | `68bfe5973f8281c91ab35be9988efb36f32472ebb4c79fe7efc21acbeeb2c593` |
| `/home/ubuntu/upload/PACKAGE_WORKBOOK.md` | Byte-identical copy of the repository workbook by SHA-256 | Uploaded working copy for internal review | Same package/opportunity references; no new artifact ID | Internal uploaded working copy | `68bfe5973f8281c91ab35be9988efb36f32472ebb4c79fe7efc21acbeeb2c593` |
| `scripts/kannan_lwe_audit.py` | Toy LWE/Kannan audit harness; public reproducible test vector; not a lattice fabrication artifact | Internal cryptology research and attack-audit experiment | None | Internal research tool; no PQC qualification claim | `3180ea68ea5d5e9b0df825127d8d76897dcafa1bb5ffb1a335f9151f849910d7` |
| `/home/ubuntu/upload/Kannan.txt` | Owner-supplied Kannan audit draft; not executed as a release package | Internal research proposal/review input | None; any identifiers in text are not promoted | Internal-only owner-supplied draft | `db4a728757652a20ad660b096345c5f17ab095b2d7a796a857cd949e76d4a961` |

The package workbook describes required fields for geometry, material lot, machine/process parameters, simulation, build readiness, inspection, physical testing, counsel review, and final disposition, but its completion fields are blank. The registration explicitly records `approvedForPrototype: false`, `approvedForDelivery: false`, `manufacturingExecuted: false`, and `physicalTestingExecuted: false`. No actual STL, CAD, production G-code, qualified FEA result, metrology report, or material certificate was found in the scan.

## 4. Missing authoritative release information

The following fields are currently **unknown or absent**, so no release decision can be made:

| Required field | Current status |
|---|---|
| Authoritative package filename and version | Not established |
| Complete STL/CAD/FEA/G-code file list | Not found in searched locations |
| Artifact IDs | None established for a lattice release package |
| Artifact owner and chain-of-title evidence | Not supplied in a release manifest |
| Intended use per artifact | Not assigned at release-package level |
| Material grade and condition | Not established in an authoritative package |
| Manufacturing process and parameters | Not established or qualified |
| Geometry revision and design-control status | Not established |
| Loads, boundary conditions, acceptance criteria | Not established for a release package |
| FEA solver, mesh, convergence, and result files | No authoritative qualified result set identified |
| Metrology or physical test reports | Not identified |
| Recipient, country, end user, and foreign-person status | Not applicable yet; no recipient selected |
| ITAR/EAR or other export classification | Not determined |
| Confidentiality/trade-secret marking for each artifact | Package-level marking not established; keep internal-only |
| Current SHA-256 recomputation versus Ledger | No current artifact-level results available |

### Identifier search result

The controlled export contains historical references to Ledger and artifact-like identifiers in preserved transcript/evidence text, including an explicitly labeled example PPA Ledger ID and historical attachment/file references. Those records are continuity evidence only; they are not authoritative identifiers for a current lattice release package. They were not promoted into this inventory as release IDs and were not routed to Archimedes. The application schema also contains historical fields such as `originalLedgerId`, `attachmentFileId`, and `licensePackageArtifactId`, but no populated, owner-confirmed lattice package identifier was established by this review.

## 5. Required controlled next steps

1. Freeze this inventory as an internal working record. Do not export, license, fabricate, send, or publish a lattice package.
2. Obtain the authoritative file list and artifact IDs from the owner-controlled source. Do not infer IDs from filenames or historical transcript claims.
3. Route only the confirmed artifact IDs through the authorized Archimedes recomputation path. A denied or unaccepted handoff is not evidence of delivery.
4. Record each recomputation as `match`, `mismatch`, or `unavailable`; retain historical hashes as historical evidence only until current bytes are available.
5. Have Sarah Mitchell or Robert Davis perform the legal/export-control pre-screen before any disclosure or foreign-person access.
6. Run engineering acceptance separately. Do not equate a Dynamic Root derived output, TDA analysis, LLL/BKZ result, or FEA assertion with physical validation or manufacturing qualification.

**Disposition:** Internal-only. No external recipient. No release authorization. No license authorization. No fabrication authorization.

## Transcript bundle checksum addendum

The final internal-only transcript bundle is `/home/ubuntu/exports/axi-boardroom-transcripts-internal.zip`. It contains 11,507 Boardroom message rows across 40 message sessions, metadata for 89 Boardroom sessions, 25 meeting-transcript records, 35 session summaries, and a byte-linked SHA-256 manifest. Final ZIP SHA-256: `f13cf337fdd9f9ad5b59d5394491cc069be8bc2b287d180d407b0df5ae34873d`. Included Boardroom message pages have content bytes; the meeting-transcript records remain metadata/hash-only in the recovered export.
