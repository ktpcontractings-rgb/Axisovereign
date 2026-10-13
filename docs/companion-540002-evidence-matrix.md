# Companion Vault 540002 — retrieval, geometry comparison and evidence matrix

**Sprint:** 240001
**Disposition:** Companion retrieved and inspected; duplicate geometry identified; engineering/provenance interpretation requested separately. No commercial release.
**Executed at UTC:** 2026-10-13T01:31:02.528Z (October 12, 2026, 21:31:02 in UTC−04:00)
**Executor:** Rocky owner-scoped audited managed-file service, with local bounded ZIP and STL parsers
**Attribution:** Tool-generated findings, not an agent signature, independent engineering approval or owner completion attestation

## 1. Currently resolvable managed-file identifier

| Field | Current resolved value |
|---|---|
| Companion Vault ID | **540002** |
| Distinctive package filename | **`lattice_gyroid_2mm_1785903150830.zip`** |
| Managed object availability | **managed**; actual bytes retrieved successfully |
| Owner / active consultation | Owner 1 / session 300001 |
| Classification / intake status | Internal / pending; no source status change |
| Actual compressed package size | **43,829 bytes** |
| Package SHA-256 | `de43fd87ab9e8914d66411e148d3285118b462d5494547c67606f7330ac0484e` |
| Stored versus recomputed hash | **Match** |
| Rocky retrieval audit | **1050001**, allowed, `zip-bounded-member-review` |

Use **Vault ID 540002**, not a historical public URL, to request the companion through Rocky. Filename and ID have been resolved to the current owner-managed object, not merely located in historical metadata.

## 2. Complete bounded package inventory

The ZIP’s complete central directory contains **one entry**. That entry was decompressed locally, checked against its declared expanded size and CRC-32, hashed, and parsed as binary STL. Nothing was written out as a raw member or executed.

| Member | Expanded bytes | Content review | Member SHA-256 |
|---|---:|---|---|
| `lattice_gyroid_2mm_1785903150830.stl` | **324,084** | Successful local binary STL geometry identification | `5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1` |

**There is no second member.** No README, process specification, units declaration, material certificate, controlled CAD source, design revision, G-code, FEA result, test report, patent document or license clearance is present as a separate ZIP member. This is a finding about this complete inspected ZIP, not a claim that such evidence does not exist elsewhere in the owner’s databases.

The ZIP archive is a different byte object from its STL member. Their hashes correctly differ. CRC-32 verifies ZIP member integrity against the archive directory; SHA-256 links current member bytes to the current standalone artifact. Neither checksum proves engineering performance or an external timestamp.

## 3. Fresh comparison with Vault 2730001

Vault **2730001** was freshly retrieved during this same execution, not compared using only its stored hash or an old report.

- Source retrieval audit **1050002**, allowed, `stl-geometry-identification`.
- Freshly recomputed standalone STL SHA-256 matches its stored digest and the ZIP member digest.
- Expanded member and standalone source have the same **324,084-byte** size.
- All derived geometry fields are identical with parser `axi-bounded-stl-review/1.0.0`.
- Conclusion: **same STL content by matching SHA-256 and identical deterministic parse results**, not a repaired version or a new design. A separate direct byte-by-byte buffer comparison was not run; the evidence service returns hashes and derived metrics, not source buffers to requesters.

| Geometry field | ZIP member | Fresh Vault 2730001 | Result |
|---|---:|---:|---|
| Triangles | 6,480 | 6,480 | Match |
| Exact unique vertices | 3,636 | 3,636 | Match |
| Raw X extent | 10.4330123513937 | 10.4330123513937 | Match |
| Raw Y / Z extents | 10.5 / 10.5 | 10.5 / 10.5 | Match |
| Surface area, raw units² | 1,619.999771758773 | 1,619.999771758773 | Match |
| Boundary edges | 1,476 | 1,476 | Match |
| Edges incident to more than two triangles | 0 | 0 | Match |
| Flagged vertex links | 360 | 360 | Match |
| Edge-connected components | 108 | 108 | Match |
| Vertex-connected components | 42 | 42 | Match |
| Watertight under combined exact-coordinate checks | No | No | Match |
| Two-face edge winding consistency | Pass | Pass | Match |
| Degenerate / duplicate facets | 0 / 0 | 0 / 0 | Match |
| Authoritative units / design mapping | Unknown / unestablished | Unknown / unestablished | No new evidence |
| Enclosed solid volume accepted | No | No | Open mesh; not accepted |

Counts are defined by exact-coordinate equality and adjacency tests. No tolerance weld, Boolean union, repair, hole fill, cap insertion, rescaling, manufacturing parameter selection or geometry transformation was performed.

## 4. Evidence matrix

| Category | Statement or observation | Evidence/source reference | What it supports | What it does not support |
|---|---|---|---|---|
| **Current fact — retrieved object** | Companion ID 540002 resolves to managed owner bytes; 43,829 bytes; SHA-256 match | Rocky audit 1050001; current ZIP result | Current availability and integrity relative to stored digest | Historical authorship, design validity, process qualification |
| **Current fact — package inventory** | ZIP contains exactly one STL member, 324,084 bytes; CRC verified | Complete bounded ZIP directory/member inspection | Inventory of this exact ZIP | Presence or absence of specifications elsewhere |
| **Current fact — source identity** | Member hash equals freshly rehashed Vault 2730001; all parsed geometry metrics match | Audits 1050001 / 1050002; result comparison | Same geometry by digest and deterministic parse; this companion is packaging of the existing STL | Repaired revision, new design, independent algorithm review |
| **Current fact — mesh** | 6,480 triangles; 1,476 boundary edges; 360 flagged vertex links; not watertight | Local STL parser v1.0.0 | Bounded combinatorial mesh condition | Printability certification, self-intersection-free geometry, physical connectivity or strength |
| **Current fact — coordinates** | Full surface extents about 10.433 × 10.5 × 10.5 raw units | Parsed coordinate bounds | Raw extents | Authoritative millimetre scale or explanation of historical nominal envelope |
| **Current fact — no companion specification in this ZIP** | No separate units/revision/material/process/CAD/test/FEA/patent member exists | One-member complete inventory | This package does not supply the missing documentation | Global absence of R&D or prior documentation |
| **Historical statement — owner objective** | Owner requested a 15,000 PSI Ti-6Al-4V gyroid STL | Session 60089, message 640830, August 5, 2026; recovered in prior review | Intended research objective and meaningful provenance lead | Achievement of 15,000 PSI or proof of actual material |
| **Historical statement — generation report** | SIGMA reported this filename, 324,084 bytes, 6,480 triangles, gyroid, Ti-6Al-4V, 2-mm cell, 0.5-mm strut and 10 × 10 × 10-mm bounds | Session 60089, message 640834, August 5, 2026; prior report Vault 3060001 | Historical identity/context; count and size now corroborated | Independent topology/material/unit/strength validation; old nominal bounds are not the measured full extents |
| **Historical statement — memory copies** | Memories 30717 / 30719 repeat generation parameters | Historical memories, previously recovered; stored import hashes not rechecked here | Continuity and search leads | Independent corroboration beyond the underlying generation statement |
| **Filename label** | Names contain `lattice`, `gyroid`, `2mm`, numeric suffix | Current ZIP and STL member names | File identification and search terms | Mathematical gyroid classification, unit-cell size, calibrated units or an authoritative timestamp |
| **User-supplied viewer evidence** | Screenshots show 6,480 triangles, rounded bounds, mm selection, 1,620 area and 474 open edge loops | 2033.jpg / 2035.jpg; hashed and discussed in prior report Vault 3060001 | Corroborative viewer readout and open-boundary warning | Source byte identity from images, controlled unit declaration or accepted solid volume |
| **Engineering assumption — unit scale** | Coordinates might be mm because history and viewer use mm | Explicit conditional interpretation | A testable unit hypothesis | Established units; no scaling applied |
| **Engineering assumption — nominal envelope** | Old 10 × 10 × 10 might describe centreline span rather than full surfaces | Not tested; possible explanation only | A question for design-source review | Resolution of the measured discrepancy |
| **Engineering assumption — topology** | Filename/historical description might reflect intended gyroid design | Labels and historical statements only | A question for geometry specialist | Proven TPMS gyroid, IPDL/dovetail or AMIL/QRLS equivalence |
| **Engineering assumption — repair** | Open boundaries may require repair or re-export | Current mesh findings | Need to establish intended design and defect semantics | Authorization to modify source or guarantee repair produces a qualified lattice |
| **Commercial position — internal only** | No licensing/manufacturing package offered or priced | Owner restriction; current evidence gaps | Maintain internal evidence work while building acceptance criteria | Monetizable readiness, customer commitment or license clearance |

The history is retained. Current facts upgrade **byte availability, inventory and mesh identity**, not every historical engineering claim.

## 5. Review gate requests

### Geometry interpretation — `@lattice-engineer`, Dr. Kael Struthers

Request a separately recorded actual response addressing:

1. Acknowledge the duplicate companion/standalone geometry finding, without calling it repaired.
2. Interpret open boundaries, vertex-only contacts and disconnected components under the stated exact-coordinate definitions.
3. Resolve topology, units and controlled revision using the original generator/CAD/specification record; do not infer them from the filename.
4. Decide whether tolerance analysis, re-export, intentional surface modeling or a new repair artifact is the correct next step. Any new geometry must have a new ID/hash, comparison and review gate.
5. Define acceptance inputs for subsequent FEA/process qualification; do not claim 15,000 PSI from the present mesh.

### Provenance reconciliation — `@archimedes`

Request a separately recorded actual response addressing:

1. Reconcile companion ZIP digest, expanded member digest and freshly rehashed standalone source digest without confusing the archive hash with the member hash.
2. Link audits 1050001/1050002, original Handoff 2010001, prior geometry report Vault 3060001 and proposed Handoff 2340001.
3. Preserve historical record dates and original bytes. Distinguish current integrity evidence from historical generation claims and imported memory hash labels.
4. Determine what controlling design/source/revision evidence is still required. A duplicate ZIP does not close the specification gap or establish ownership/patent status.
5. Record the actual review text, timestamp and response hash; routing alone is not acknowledgment or independent acceptance.

The new routing identifiers are recorded in the accompanying registration receipt. Both requests are **proposed handoffs** until actual review responses are received. No prior response or Handoff 2010001 is overwritten.

## 6. Commercial and sprint disposition

**Internal-only. No package is licensed, offered, priced, fabricated or sent externally.** Sprint 240001 was observed active and is not closed by this operation.

A geometry-and-process data package remains a candidate deliverable, not a confirmed fast monetization result. Its next dependencies are:

1. Locate the controlling source/specification record outside this duplicate ZIP.
2. Establish units, revision, intended topology, material/process and acceptance criteria.
3. If needed, produce a separately authorized repaired/re-exported artifact and prove what changed.
4. Obtain independent engineering/provenance acceptance and qualified process/FEA or physical evidence appropriate to proposed claims.
5. Obtain Legal/IP and applicable disclosure/export screening before an approved offer or external data package.

No price, marketability, manufacturing readiness or physical-performance representation is established here.

## 7. Reproducibility and boundaries

- ZIP parser `axi-bounded-zip-review/1.0.0`: ≤5 MB compressed input and ≤5 MB total expanded data, ≤100 entries, ≤12 reviewed content members, ≤8,000 excerpt characters. This ZIP has one member; full member review completed.
- ZIP central/local directory checks, safe member names, stored/deflate-only decompression, expanded-size and CRC validation. Encrypted, ZIP64, multi-disk, symlink, duplicate/path-traversal and over-budget packages are not accepted.
- No filesystem extraction, member execution, nested-archive expansion or transmission to an external parser. Protected member names/content stay withheld under Rocky’s existing controls.
- STL parser `axi-bounded-stl-review/1.0.0`: local non-executing binary/ASCII geometry inspection. Results use exact numeric coordinates; no self-intersection, material, process, solver, printer or mechanical test is inferred.
- The source ZIP and STL are unchanged. Derived evidence JSON contains only hashes, bounded results and prior report references, not raw file buffers, coordinates or storage URLs.
- Same-parser agreement is repeatability/identity evidence, not independent algorithm or engineering validation.

**Bottom line:** The companion is now resolved and byte-verified, but it is a compressed copy of the same STL—not the missing geometry-and-process specification package.
