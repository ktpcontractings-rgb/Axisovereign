# Sprint 240001 — source recovery and specification-to-STL comparison

**Completed step:** Trace the historical generation discussion, recover related specifications, and compare available source requirements to the previously measured STL.

**Execution UTC:** October 13, 2026; October 12 evening in UTC−04:00.

**Disposition:** **Useful historical specifications recovered; specification baseline remains REVISE / not established as controlling.** Original stored specification objects returned HTTP 403. Complete original database text is preserved and verified separately. No mesh repair, re-export, FEA, manufacture, pricing, licensing, external transfer or sprint closure occurred.

## 1. Actual recovery result

The starting records are resolved and owner-scoped:

- **Historical session 60089, message 640830:** `@lattice-engineer generate a 15000 PSI Ti-6Al-4V gyroid lattice STL file`.
- **Message 640834:** SIGMA’s August 5 generation discussion identifies the exact STL filename, 324,084 bytes and 6,480 triangles, and records intended material, cell size, strut diameter and envelope.
- The bounded trace covers **20 records** within message-ID window 640810–640860. The final window also identifies intended G-code output names and contemporaneous reports of tool failures/success. Those are historical statements, not independently authenticated execution receipts.
- Trace audit: **1140001**, operation `research.source.thread.trace`.

The search did more than locate filenames: two substantive historical specification records were identified in restored memory and resolved back to their **live original Neon records** on Butterfly project `hidden-butterfly-74782380`, production branch `br-delicate-water-aqldjuv0`.

| Original source | Current recovered location | Source-record date | Exact text recovery |
|---|---|---|---|
| `agent_documents/194`, document label `SIGMA-LATTICE-TS-20260624-001` | Memory **30235** → new private **Vault 3150001** | June 24, 2026, 12:45:01.496438 UTC | Complete 3,783-character source text, **3,788 UTF-8 bytes**, preserved without rewriting |
| `agent_documents/674`, “Technical Specification - 15000 PSI Ti-6Al-4V Gyroid Lattice” | Memory **30713** → new private **Vault 3150002** | August 5, 2026, 04:13:00.364717 UTC | Complete 1,373-character source text, **1,376 UTF-8 bytes**, preserved without rewriting |

**What was verified:** SHA-256 of each restored text exactly matches SHA-256 computed by the original Neon database over its current UTF-8 text. The export uses those exact text bytes, with no added header or newline. Rocky subsequently retrieved the new owner-managed Vault exports, recomputed their hashes and performed bounded local text review. Both managed-export hash checks matched.

**What was not verified:** The original CDN file objects were **not retrieved**: both exact original owner-document URLs returned **403**. Access denial was respected; no bypass, alternate credentials or blind URL guessing was attempted. A database-text export is not a claim to have recovered the original physical file object, original filename bytes or a contemporaneous signed engineering approval.

### Text/export digests

| Source / export | Exact current source-text and managed-export SHA-256 |
|---|---|
| Original document 194 / Vault 3150001 | `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9` |
| Original document 674 / Vault 3150002 | `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e` |

Stored historical import-memory hashes are separate, differently scoped records; they were not relabeled as these document-text hashes or recomputed under an assumed import convention.

## 2. Historical source content recovered

### June 24 draft — original document 194

This explicitly labels itself **“Draft v0.1 - For Internal Review & Simulation.”** It specifies:

- Intended topology: TPMS gyroid.
- Intended material/process: Ti-6Al-4V Grade 5 via SLM.
- Nominal cell size: **2.0 × 2.0 × 2.0 mm**, to be optimized.
- Nominal relative density: **25%**, to be optimized.
- Nominal **wall thickness: 0.25 mm**, to be optimized.
- Target compressive strength: at least **15,000 PSI**, with proposed safety factor **2.0**.
- Proposed maximum deformation: below **5%** at the target load.
- Proposed analysis: uniaxial compression, fixed base/free lateral expansion, elastic-plastic material model with isotropic hardening.
- CAD and FEA software are **“to be specified.”** The FEA report, optimized STL and experimental verification are future deliverables in this draft, not supplied solver or test results.

### August 5 specification — original document 674

This is a related specification record whose content explicitly leaves crucial fields unresolved:

- Cell size and strut diameter: **“To be determined post-tool fix and detailed simulation.”**
- Claimed simulation safety factor: **`[X]`**.
- Laser power, scan speed, hatch spacing and layer thickness: **`[X]`, `[Y]`, `[Z]`, `[A]`**.
- Claimed mass reduction: approximately **12%**, labeled as a target.
- It describes pending physical artifact generation despite historical accompanying messages discussing generated outputs.

Its text demonstrates a historical specification existed. Placeholder-bearing simulation assertions are **not a reproducible FEA acceptance record**.

## 3. Source-to-STL evidence matrix

**Comparison STL:** Vault **2730001**, `lattice_gyroid_2mm_1785903150830.stl`, source SHA-256 `5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1`.

The mesh measurements below come from the previously executed Rocky review and actual linked reviewer responses. **This step did not retrieve or parse that duplicate ZIP/STL again.**

| Requirement or question | Recovered source statement | Existing measured STL fact | Comparison / evidence status |
|---|---|---|---|
| Historical relationship | August 5 discussion gives exact filename, **324,084 bytes**, **6,480 triangles** | Current source has the same filename, size and triangle count | Useful continuity linkage; not a contemporaneous source-STL digest, generator input manifest or proof of authoritative revision |
| Topology | June draft: TPMS gyroid; August generation message: gyroid | Topology family not classified by the bounded parser | **Unresolved.** Filename and intent do not establish implicit-surface agreement |
| Units | Draft and historical generation discussion use millimetres | STL units are not encoded; raw coordinates used, no scaling | Millimetres are now a documented historical intent, **not absent evidence**. The intent still needs an adopted source-to-output binding |
| Envelope | August generation message: **10 × 10 × 10 mm** | Raw full extents **10.4330123514 × 10.5 × 10.5** | If units are mm and 10-mm full surface extents are intended, differences are **+0.4330123514, +0.5, +0.5 mm**, or approximately **+4.33%, +5%, +5%**. Conditional comparison only; centreline span vs full extent and tolerance are unspecified |
| Cell period | June draft: nominal **2 mm**; August record 674: TBD; generation discussion: **2 mm** | Cell periodicity not measured | Historical statements disagree in completeness; no adopted optimization revision or measured period establishes conformance |
| Feature definition | June draft: **0.25-mm wall**; later generation discussion: **0.5-mm strut diameter** | Minimum wall/strut thickness not measured | **Distinct definitions, not an automatic numeric equivalence.** Possible change of design representation requires explicit reconciliation, not silent repair |
| Relative density | June draft: nominal **25%**; August record: unspecified optimized value | No accepted enclosed volume; mesh open | Cannot verify target density or use viewer volume as qualified solid-volume evidence |
| Connectivity/closure | Draft discusses smooth transitions/self-supporting features but provides no mesh acceptance tolerance or connectivity criterion | **1,476 boundary edges**, **360 flagged vertex links**, **108 edge-connected / 42 vertex-connected components**; not watertight under stated parser checks | Current defects/flags are documented. Underlying cause and intended contact/connectivity remain unresolved; no repair rule adopted |
| Material | Intended Ti-6Al-4V Grade 5, source properties listed | STL triangles do not establish material or processed properties | Design intent recovered; material/process qualification not verified |
| Process | SLM intent; August specification process fields are placeholders; later conversation gives proposed machine parameters | No retrieved machine-qualified recipe linked to this STL | Source statements need revision control and manufacturing review; no production parameters adopted here |
| Performance | 15,000 PSI target; June proposed FS 2.0; August text claims simulation with FS `[X]` | No linked solver deck, converged results or physical-test receipt was supplied | **Target and historical claims, not current validation.** No assertion that past work never occurred |
| Author/revision | June source names SIGMA, document label and draft v0.1; original Neon row identifies original agent 1 and dates | No cryptographically bound CAD/generator revision tied to source STL digest | Historical record attribution recovered; controlling design approval, creator attestation and later revision linkage remain unresolved |

**Key finding:** There is historical source material to work from. The correct next engineering question is **which source revision and feature definition govern this STL**, not whether any specification ever existed.

## 4. Search coverage and limitations

- Original generation thread: exact owned session and bounded ID window.
- Current owner Vault metadata: bounded gyroid/material/filename searches returned seven stored STL/ZIP records; no new controlling CAD/generator was established by those hits.
- A separate bounded current Vault filename search for CAD formats/generators/specification labels returned no matching source candidate at the time of this check. This is a search result, not proof of global absence.
- Original Neon owner-document records **194 and 674** were read directly, with their original dates, titles, text and storage-locator existence. Exact current source-text digests matched restored text.
- Original Neon engineering deliverables search returned an **Inconel 718** gyroid G-code record, not this Ti-6Al-4V source. It was not adopted or opened as a substitute.
- An original owner user-file source-format search returned the previously known TDA proxy file. It was not treated as the missing lattice generator or disclosed/executed.
- No existing current external-tool receipt linked to Vault 2730001/540002 was found by the bounded check. No telemetry-wide historical execution-log review was performed.
- Checked backup filename inventories contained database evidence and later recovery application backups, not a directly named original gyroid CAD/generator. Archive contents were not executed or bulk extracted.
- Neither the whole original repository history, every database document, external drive nor phone filesystem was searched. **No claim of exhaustive recovery is made.**

## 5. Review routing and next technical action

The new managed text identifiers remove the filename/availability bottleneck:

- **Vault 3150001:** `database-text-original-agent-document-194.md`.
- **Vault 3150002:** `database-text-original-agent-document-674.md`.

Route the linked source-text exports and this comparison to:

1. **`@lattice-engineer` — Dr. Kael Struthers:** Determine whether the June wall-based draft, August placeholder specification and August strut-based generation statement refer to successive revisions or incompatible design representations. Identify the smallest controlling-baseline decision and required CAD/generator/export manifest. Review the conditional envelope mismatch. Do not adopt mm, repair tolerances, wall/strut conversion, density or performance silently.
2. **`@archimedes`:** Reconcile original document IDs/dates, exact source-text/export hashes and historical generation links. Distinguish recovered original database text from denied original-file objects. Identify evidence required to bind a chosen revision to the current STL digest.

**Receipt status:** Routing records are recorded separately. A proposed handoff is not an actual recipient acknowledgment. This report does not impersonate either reviewer or reopen their completed prior byte-identity reviews.

**Next controlling action:** Resolve the governing topology/feature definition and source-to-STL revision. Seek an original CAD/generator/export manifest keyed to the historical owner request and filename suffix. If it cannot be recovered, a new design-baseline reconstruction must be explicitly labeled **new work**, with declared assumptions, owner-approved design requirements and new artifact identities; never call it the recovered original.

Only after that baseline is established should engineering define a new repair/re-export candidate and its acceptance tests. Original STL bytes remain preserved.

## 6. Final state

- Historical source trace: **performed**.
- Complete original specification database text: **recovered**, exact current source-text digest match, new private managed bytes Rocky-reverified.
- Original stored specification objects: **403 denied, not retrieved**.
- Bounded specification-to-measured-STL comparison: **performed**, conditional discrepancies and unresolved definitions recorded.
- Controlling CAD/generator/revision: **not established by this bounded search**.
- Engineering qualification: **not passed**.
- Source geometry changes: **none**.
- External release: **none**.
- Sprint 240001 closure: **not performed**.

The exact-text exports remain historical evidence, not newly authored specifications or authorized manufacturing instructions. Preserve the dates and draft/placeholder wording rather than rewriting them into an apparently final design.
