# Order #150001 — candidate inventory and stable-identifier search

**Execution date:** 2026-12-10
**Scope:** Recovery-chain steps 2 and 3 only.
**Mode:** Read-only inventory and exact-identifier search.
**Baseline impact:** No evidence baseline entry, source byte, production system, geometry, filing record, or checkpoint was changed.

## Target identifiers

The search used the following stable identifiers for the two missing technical source records:

- Document ID **194**; Vault **3150001**; memory **30235**; source date **2026-06-24**; source label `SIGMA-LATTICE-TS-20260624-001`; title beginning `Technical Specification: Ti-6Al-4V TPMS Gyroid Lattice for 15,000 PSI Compressive Load`.
- Document ID **674**; Vault **3150002**; memory **30713**; source date **2026-08-05**; title `Technical Specification - 15000 PSI Ti-6Al-4V Gyroid Lattice`.

## Candidate-location inventory

### Authorized Neon source project

**Location:** Project `hidden-butterfly-74782380`, branch `br-delicate-water-aqldjuv0` (`production`), database `neondb`, table `public.agent_documents`.

**Search result:** Exact positive matches were returned for IDs **194** and **674**. Their titles, source timestamps, storage keys, storage URLs, and text byte counts match the recorded recovery metadata. This is the authoritative exact-record location used for the prior database-text exports.

A title-based search also returned **65 related records**. These are candidates for a later, separately scoped source-family review, not substitutes for documents 194 or 674. The related IDs were:

`60, 83, 100, 101, 102, 228, 229, 235, 315, 316, 317, 318, 321, 338, 340, 445, 446, 447, 449, 524, 525, 526, 540, 541, 542, 673, 675, 676, 677, 678, 679, 680, 681, 682, 683, 685, 686, 687, 688, 689, 690, 691, 693, 695, 696, 697, 698, 699, 703, 718, 719, 724, 830, 971, 994, 1012, 1014, 1029, 1031, 1032, 1038, 1065, 1133, 1134, 1136`.

The related set includes planning records, STL/G-code metadata, manufacturing and FEA summaries, and other lattice records. It must not be merged into the two historical source-text records without a separate identity and provenance review.

### Managed local source exports

**Location:** `/home/ubuntu/exports/lattice-source-recovery-2026-12-09/`.

**Search result:** Exact private exports for documents 194 and 674 are present. They are database-text exports recovered from the authorized Neon rows, not original stored file objects. Their prior receipt records exact byte counts and matching SHA-256 values.

### Earlier local recovery path

**Location:** `/home/ubuntu/exports/lattice-source-recovery-2026-10-13/`.

**Search result:** The historical manifest refers to this path, but the exact files are not present in the current local workspace. The newer December recovery directory is the present local evidence location.

### Project documentation and source-trace records

**Locations:** `docs/recovered-gyroid-database-text-manifest.json`, `docs/lattice-source-comparison-registration.json`, `docs/lattice-source-recovery-specification-comparison.md`, `docs/lattice-generation-source-trace.json`, and the source-review receipts.

**Search result:** These records contain source identifiers, summaries, hashes, lineage statements, and related document references. They are metadata and review records, not additional original source bytes. They corroborate the exact IDs and prior HTTP 403 status for original stored objects.

### Archives and reconstruction packages

**Locations:** `/home/ubuntu/exports/axi-butterfly-archimedes.zip`, the `axi-g2-*` archives, and `axi-lattice-reconstruction-*` packages.

**Search result:** These are related engineering-review, reconstruction, or evidence packages. Filename and path searches returned no separate exact file named for document 194 or 674. Their contents remain separate from the historical source-text baseline. Reconstruction geometry is not a recovered original source text.

### OneDrive shared folder

**Location:** User-provided shared folder: `https://1drv.ms/f/c/b5ab58f4653d9546/IgB83OfjB47LQpOEtSBt487cAY43ctZE5353aETQOZ-0heM`.

**Inventory result:** The folder exposes 12 shared Word files: `Document (4).docx`, `Document (5).docx`, `Document (6).docx`, `Document (7).docx`, `Document (8).docx`, `Document (9).docx`, `Document (3).docx`, `Document (4) (1).docx`, `Document (3) (1).docx`, `Document (26).docx`, `Document (27).docx`, and `Document (28).docx`.

The first file, `Document (4).docx`, was opened in read-only preview. Its visible content concerns account continuity and Axi-Sovereign architecture. Searches of that preview found neither identifier 194 nor identifier 674. The generic filenames do not establish identity, and no OneDrive file has been added to the evidence baseline.

## Search disposition

The exact stable-identifier search is **positive in Neon** for both documents 194 and 674. The local exact database-text exports already correspond to those rows and have passed the recorded checksum protocol. The OneDrive folder is an **unresolved related-file location**, not an identified source for either document. The 65 title-based Neon records are **related candidates**, not exact substitutes.

The original stored file objects referenced by the Neon rows remain unretrieved. No URL guessing, access-control bypass, broad content export, or unrelated-record retrieval was performed.

## Next bounded action

If authorized separately, review only the highest-confidence related Neon records needed to build the source-family map, beginning with IDs 673, 675–683, 685–691, and 693. That review should retrieve metadata first, then text only for explicitly selected IDs, and should preserve each record as a separate source class. It should not alter the recovered-text baseline or claim that any related record controlled the measured STL.
