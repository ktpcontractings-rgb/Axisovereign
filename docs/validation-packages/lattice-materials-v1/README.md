# Internal-only lattice/materials evidence package — v1

**Package date:** 2026-10-18  
**Author:** Manus AI  
**Status:** Pending independent review; recommended working disposition REVISE / not qualified / not releasable. This is not a new adopted specialist response.  
**Package contents:** this README, `qualification-gaps.json`, register and source-file metadata inventories, a proposed review request, and integrity manifests. This is a passive evidence package, not an engineering release or manufacturing package.

## Package separation and boundary

| Package | Included here | Disposition |
|---|---|---|
| **PQC** | **No PQC artifacts, keys, algorithms, test vectors, or qualification assertions.** | Out of scope and intentionally empty. Nothing in the physical lattice evidence is cryptographic evidence. |
| **Physical engineering** | Dated evidence references, measured-mesh results previously recorded, source/provenance limits, materials/process and test gaps, and acceptance gates. | Internal evidence packaging only; it does not qualify a part, process, material, or performance claim. |

No raw Vault bytes, STL/ZIP members, source scripts, CAD, G-code, manufacturing files, credentials, or geometry copies are included. No geometry was repaired; no recovered source or mesh was run; no FEA, fabrication, physical testing, or external release occurred. Package handling is limited to creating, hashing, and privately registering new report/metadata files. It is **not a new STL retrieval, rehash, parse, or validation**. Live registration receipts and proposed handoff IDs are recorded separately from these frozen package bytes.

## Current register scope

`register-inventory.json` is an owner-scoped **MER-2026-10-17-v1** metadata snapshot created **2026-10-18T04:12:25.553Z**. It routes 42 candidate/record entries to this package: **42 `lattice`, 0 `materials`, 0 omitted**. Every routed record is labelled `open_evidence_gap`, and underlying bytes were not retrieved, executed, or newly integrity-revalidated. This is **not** an exhaustive historical inventory and uses current product-line/filename classification, which can misroute content and is not a technical or domain acceptance decision. Thus, “0 materials” cannot be read as proof that no material files or evidence exist. Separate authoritative material-source, alloy/lot, and process evidence remains to be located and controlled.

## Evidence status and geometry

The principal artifact is the historically reviewed `lattice_gyroid_2mm_1785903150830.stl`, **Vault 2730001**, SHA-256 `5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1`, 324,084 bytes. On **2026-10-13**, the recorded bounded parser review (`axi-bounded-stl-review/1.0.0`) retrieved and recomputed that hash twice under audits **930001** and **960001**; the recorded geometry report is **Vault 3060001**, report hash `1c54f1…d6e76`, Ledger **3660001**, audit event **3900001**. These are **dated prior measurements**, not measurements performed for this package.

That review recorded a successful binary little-endian parse with **6,480 triangles**, 19,440 vertex occurrences, 3,636 exact unique vertices, raw-coordinate extents **10.4330123514 × 10.5 × 10.5**, **1,476 boundary edges**, **360** failed vertex-link manifold checks, 108 edge-connected and 42 vertex-connected components, and failed combinatorial watertightness. It recorded zero non-manifold edges and consistent winding on examined two-face edges. No enclosed solid volume was certified. The measurements use exact-coordinate connectivity and do not diagnose cause or physical printability.

The local historical label “gyroid,” a filename, and viewer appearance **do not establish TPMS/gyroid topology**. STL units remain unresolved; no scale was applied. The historical `10 × 10 × 10 mm` envelope is a source statement, not an accepted dimensional requirement. The measured extents conditionally differ if millimetres and full-surface extents were intended. No topology fit, cell-period measurement, minimum wall/strut measurement, density calculation, self-intersection assessment, or repair criterion is available.

A prior live synthetic-agent review, not a new acknowledgement here, documented **Vault 540002** ZIP SHA-256 `de43fd87ab9e8914d66411e148d3285118b462d5494547c67606f7330ac0484e` as containing a byte-identical STL member. That review is Handoff **2430001**, response Handoff **2490007**, message **5970001**, response hash `bc9aee…5063d`, at **2026-10-13T02:06:23.077Z**; audit **3990001** and Ledger **3750001**. Duplicate identity is not independent geometry or performance validation.

## Source, parameter, and output-hash lineage

Historical source text was recovered but no controlling producer was established. Original agent document **194** (source date **2026-06-24T12:45:01.496438Z**) is represented by **Vault 3150001**, SHA-256 `0f5c0e…c6fa9`; document **674** (**2026-08-05T04:13:00.364717Z**) by **Vault 3150002**, SHA-256 `fc3273…7663e`. Their original stored objects returned HTTP 403. The comparison record is **Vault 3180001**, hash `d601f2…3d413`, trace audit **1140001**, Ledger **3780001**, audit **4020001** (registered 2026-10-13).

The June text is explicitly a draft for internal review/simulation. It states Ti-6Al-4V Grade 5/SLM and nominal values including 2.0-mm cells, 25% relative density, and 0.25-mm wall thickness. The August text retains placeholders for process settings and safety factor, and leaves cell/strut details to later work. The August generation discussion in restored session **60089**, messages **640830/640834** (original Weathered Snow session **20**, messages **9787/9791**) states a 15,000-PSI target, Ti-6Al-4V, “2-mm cell,” “0.5-mm strut,” and nominal 10-mm envelope. These are **historical source claims**, not measurements, an execution manifest, or acceptance evidence. A wall thickness and strut diameter are not interchangeable without a controlled geometric definition.

Recovered `artifactGeneration.ts` evidence (generator SHA-256 `24471c…5b9d`; registered as **Vault 3420001**) is a placeholder candidate, not the demonstrated producer: static review says it outputs ASCII grid patches, does not implement a gyroid/TPMS solid, does not use its wall-thickness input, and cannot directly account for the binary 6,480-triangle STL. No invocation, exact revision/environment, parameter manifest, conversion record, or source-to-output receipt binds it to the STL digest. Targeted search found early matching ingest **Ledger 210001** at **2026-09-03T17:40:37Z** for Vault 120001, but that is catalog continuity, not the missing August generation receipt.

## Materials, analysis, and physical evidence

Ti-6Al-4V Grade 5 and SLM are historical intended material/process statements only. Missing material evidence includes alloy specification and condition, powder/stock supplier and lot, certificates, chemistry/particle-size/handling/reuse history, build-to-lot traceability, and post-process condition. Missing process evidence includes qualified machine/build configuration, parameter set, atmosphere, orientation/supports, layer data, heat treatment/HIP, and inspection records.

There is no linked FEA deck, solver/version, material model, mesh/convergence record, load case, boundary condition, contact assumption, result file, or reviewer-approved acceptance criterion. The stated 15,000-PSI target and proposed safety factor are not demonstrated. There is no physical build, test specimen plan, metrology, density/porosity result, tensile/compression/fatigue result, pressure-fixture definition, test report, or statistical acceptance plan. Accordingly, no manufacturing, material, FEA, load-capacity, pressure, or physical-performance qualification is claimed.

## Acceptance gates and routing

| Gate | Minimum evidence required to proceed | Current state / recommended target |
|---|---|---|
| G1 — design lineage | Controlling CAD/generator revision; complete parameter manifest; units/coordinate convention; exporter/conversion record; receipt binding inputs to STL hash. | **Blocked.** Route technical decision to **Dr. Kael Struthers, @lattice-engineer**. |
| G2 — geometry baseline | Approved topology/feature definition, revision, dimensional/density/connectivity requirements, and explicit disposition of the open mesh. Any repair/re-export must be a new identified artifact. | **Blocked.** Do not repair this STL. |
| G3 — material/process | Controlled alloy/lot and powder traceability; qualified build/post-process/inspection profile tied to the selected design revision. | **Blocked.** No material or process profile is present. |
| G4 — analysis | Approved loads, boundaries, solver/model/mesh/convergence evidence and numerical acceptance criteria. | **Blocked.** No FEA evidence or acceptance criteria. |
| G5 — physical validation | Authorized build and test plan, calibrated fixtures/metrology, recorded results, disposition rules, and independent review. | **Blocked.** No physical tests. |
| G6 — provenance/legal/IP | Chain of title, rights/license and confidentiality review; export-control screening before disclosure or fabrication routing. | **Blocked.** Route provenance to **Archimedes**; route rights/IP and export-control questions to authorized legal/IP counsel (the prior inventory names Sarah Mitchell or Robert Davis for pre-screening). |

The recorded source-baseline reviews remain dated evidence: @lattice-engineer Handoff **2520001** → response **2760013**, message **6330001**, hash `cfd756…f9db`, **2026-10-13T16:04:47.295Z**, audit **4350001**/Ledger **4110001**; Archimedes Handoff **2520002** → response **2760026**, message **6330002**, hash `d0c0ec…62bb`, **2026-10-13T16:05:03.675Z**, audit **4350002**/Ledger **4110002**. Both recorded **REVISE** and no manufacturing or release authority. The new `review-request.json` requests a separate review but does not imply or invent a current acknowledgment.

NIST’s manufacturing-data traceability guidance expressly includes additive manufacturing and focuses on data traceability/trustworthiness; it is context for the documentary gaps above, not a qualification certificate or a substitute for the listed gates.[1]

## Evidence sources consulted

Local, internal records: `/home/ubuntu/hive-cc-recovery/docs/vault-2730001-geometry-identification.{md,json}`, `vault-2730001-geometry-registration.json`, `lattice-source-recovery-specification-comparison.md`, `lattice-source-comparison-registration.json`, `companion-live-review-lattice-engineer.{md,-receipt.json}`, `source-baseline-review-{lattice-engineer,archimedes}.{md,-receipt.json}`, `source-baseline-review-receipts.json`, and `internal-lattice-package-inventory.md`; `/home/ubuntu/exports/recovered-original-source-2026-10-13/recovered-source-findings.md` and `generator-provenance.json`; and `/home/ubuntu/exports/original-generator-targeted-search-2026-10-13/original-generator-targeted-search.md`.

**References**

[1]: https://www.nist.gov/publications/recommendations-ensuring-traceability-and-trustworthiness-manufacturing-related-data "NIST recommendations on manufacturing data traceability"
