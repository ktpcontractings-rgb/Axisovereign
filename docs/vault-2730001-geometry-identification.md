# Vault 2730001 — completed bounded geometry-identification review

**Sprint:** 240001

**Source artifact:** `lattice_gyroid_2mm_1785903150830.stl`

**Execution:** Rocky’s owner-scoped audited byte service with deterministic local parser

**Initial retrieval and parse (UTC):** `2026-10-13T00:10:31.942Z` — October 12 evening in the owner’s UTC−04:00 timezone

**Repeat check completed (UTC):** `2026-10-13T00:12:08.161Z`

**Parser:** `axi-bounded-stl-review/1.0.0`, Node/TypeScript; pure local binary/ASCII parsing

**Scope:** File/mesh identification only; no geometry repair, FEA, machine execution, fabrication or external release

## Executive disposition

**The requested retrieval, byte-hash verification and bounded STL geometry inspection are complete.** The file parses reproducibly. It is not watertight under exact-coordinate combinatorial checks. Units, controlled revision and AMIL/QRLS/IPDL mapping remain unresolved; historical records and viewer screenshots supply useful leads, not a controlled design specification.

**Engineering evidence gate: REVISE / not passed.** Sprint 240001 remains active. Completion of this inspection does not complete the sprint, certify physical performance, or reject research beyond the inspected file.

## 1. Exact artifact and audit linkage

| Field | Result |
|---|---|
| Owner / active session | Owner 1 / session 300001 |
| Vault source ID | 2730001 |
| Classification / intake status | Internal / pending; source status not changed |
| Retrieved size | 324,084 bytes |
| SHA-256 recomputation | **Match**, on two separate managed-object retrievals |
| Retrieval audit IDs | **930001** and **960001**, both allowed |
| Extraction status | `stl-geometry-identification` |
| Repeated derived results | Identical using the same parser/version; this is repeatability, not independent algorithm validation |

Stored and freshly recomputed source SHA-256:

```text
5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1
```

The source bytes stayed server-side. No raw STL coordinates, temporary download URL, storage key, machine instruction or protected source code is included in the report. The original artifact is unchanged.

## 2. Measured STL properties

| Property | Measured result |
|---|---|
| Encoding | Binary STL, little-endian; exact `84 + 50 × facet count` file length |
| Parse result | Success |
| Triangle count | **6,480** |
| Vertex occurrences | 19,440 |
| Unique vertices, exact coordinate equality | **3,636** |
| Unique edges | 10,458 |
| Coordinate/normal non-finite counts | 0 / 0 |
| Exactly zero-area or repeated-vertex facets | 0 |
| Duplicate facets, ignoring vertex order | 0 |
| Nonzero binary attribute fields | 0 |
| Zero stored normals | 0 |
| Stored normal/geometric-normal direction mismatches | 0 |
| Normal angular discrepancy under cosine threshold `1 − 10⁻⁶` | 0 |
| Inconsistent winding across two-face edges | 0 |
| Surface area | **1,619.999771758773 raw-coordinate units²** |
| Enclosed solid volume | **Not certified / not reported**, because mesh is open and fails manifold checks |

### Raw-coordinate bounds

| Axis | Minimum | Maximum | Extent |
|---|---:|---:|---:|
| X | −0.21650634706020355 | 10.216506004333496 | **10.4330123513937** |
| Y | −0.25 | 10.25 | **10.5** |
| Z | −0.25 | 10.25 | **10.5** |

No scaling, translation or unit conversion was applied. If authoritative companion documentation confirms millimetres, these extents would be approximately **10.43 × 10.5 × 10.5 mm**. The native STL does not itself establish millimetres.

## 3. Connectivity, watertightness and manifold checks

| Check | Result / precise meaning |
|---|---|
| Boundary edges | **1,476** unique edges incident to exactly one triangle |
| Edges with more than two incident triangles | **0**; edge-incidence non-manifold test passes |
| Vertices failing the vertex-link cycle/path test | **360**; additional vertex-manifold test fails |
| Edge-connected surface components | **108**; triangles joined only when they share an exact edge |
| Vertex-connected surface components | **42**; triangles may connect by any exact shared vertex |
| Watertightness | **Fail** under the combined exact-coordinate checks |
| Winding | Consistent on the two-face edges inspected |
| Euler characteristic | −342 for the entire exact-coordinate mesh; not a genus or design-family determination |

These counts do not necessarily equal the number of intended physical members. Exact-coordinate joins can expose separate surfaces, vertex-only contacts, exported gaps or coordinate-rounding differences. No tolerance weld, Boolean union, hole fill, cap insertion, normal repair, or triangle removal was attempted.

A vertex passes the local manifold test only if its link is one cycle (interior) or one path (boundary). Disconnected fans touching at one point can therefore fail the vertex test even when every edge has at most two incident facets.

## 4. Owner screenshot corroboration and differences

The owner supplied `2033.jpg` and `2035.jpg` during this execution. The screenshots show a rectilinear-looking strut arrangement and viewer readouts. Their triangle/bounds/area values corroborate this inspection, but the screenshots contain no displayed source SHA-256, so exact byte identity of the viewer-loaded file is **not proven from images alone**.

| Viewer observation | Relationship to server-side finding |
|---|---|
| 6,480 triangles | Exact agreement |
| Bounds 10.43 × 10.5 × 10.5 mm | Agreement after rounding **if mm is the intended scale**; viewer has “File designed in: mm” selected |
| Surface area 1,620 mm² | Rounded agreement with measured 1,619.999771758773 raw units², conditional on mm |
| Watertight: issues found / **474 open edge loops** | Corroborates open boundaries. **474 loops is not 1,476 edges**: loops and individual boundary edges are different quantities. This parser did not reproduce the viewer’s loop-tracing algorithm |
| Normal Consistency: Pass | Consistent with no measured stored-normal/winding discrepancy |
| Non-manifold: Pass | Consistent with our **edge-incidence** count of zero; viewer algorithm/version and inclusion of vertex-link checks are unknown. Our separate vertex-link test reports 360 flagged vertices |
| Degenerate Faces: Pass | Consistent with zero exact zero-area/repeated-vertex facets; tolerance definitions may differ |
| Volume 116.91 mm³ | Viewer-reported value only. Open-mesh volume may be computed algebraically despite holes; it is **not accepted as enclosed solid volume or usable mass evidence** |

Screenshot SHA-256 values, identifying image bytes only:

```text
2033.jpg  3443935be424d0a7cb6dcb5452d9b0b9ed945f43a764d7aee10feba28064de5e
2035.jpg  96e3166f21db0b7a6d0af4ae7e4c2d757325082e2f6440077968e1359f355773
```

The filename’s “gyroid” label and the viewer’s rendered appearance are not sufficient to classify the mesh mathematically as a gyroid. No implicit-surface fit, TPMS classification, IPDL/dovetail identification or intended topology matching was performed.

## 5. Historical design leads recovered — not discarded

Three bounded owner-scoped database searches used the full filename stem, exact source digest and distinctive numeric filename suffix. Each source was capped at five leads. Their audit IDs are **960002, 960003 and 960004**. Returned historical records remain continuity evidence, not independent design approval.

Important leads:

- **Owner request:** Boardroom session **60089**, message **640830**, August 5, 2026: `@lattice-engineer generate a 15000 PSI Ti-6Al-4V gyroid lattice STL file`.
- **Historical SIGMA generation statement:** session **60089**, message **640834**, August 5, 2026, records this exact filename, **324,084 bytes** and **6,480 triangles**. It claims a gyroid, Ti-6Al-4V, 2-mm cells, 0.5-mm struts, and a 10 × 10 × 10-mm envelope.
- **Historical memories:** **30717** and **30719** repeat those parameters. Their stored import hashes were not recomputed by this search.
- **Indexed historical transcript:** Vault **2250001**, archive entry **10298**, reproduces the generation statement; not independent corroboration of the source’s technical assertions.
- **Other Vault records with the same stored STL digest:** **2250002, 540001, 510001, 510002**. Those copies were not fetched in this bounded one-source inspection.
- **Potential companion ZIP:** Vault **540002**, `lattice_gyroid_2mm_1785903150830.zip`. It was located as metadata only; its bytes and contents were not retrieved here.
- **Ledger intake:** **3030001** is linked to source Vault 2730001 and has the same stored digest; intake records establish custody linkage, not engineering qualification.

**Useful continuity correction:** This STL does have a recoverable historical generation context; it is not simply an unexplained file with no past discussion. That context supports intended material/scale/topology leads, while the measured full bounds are larger than the historical nominal 10 × 10 × 10 claim. Whether the old envelope described a centreline span rather than full surface extents is **unknown**, not inferred.

The source’s current metadata supplies an attachment reference and owner conversation, but no controlling design revision, units field or AMIL/QRLS/IPDL design mapping. No authoritative companion specification establishing those missing fields was verified in this bounded review. Do not relabel the historical gyroid request as proven AMIL/QRLS/IPDL equivalence.

## 6. Acceptance checklist for this step

| Criterion | Disposition |
|---|---|
| Authorized actual-byte retrieval | Completed, audited twice |
| SHA-256 recomputation and size check | Completed; matches |
| Encoding, parser version, parse outcome | Completed |
| Counts and raw bounds | Completed |
| Finite/degenerate/connectivity/watertight/manifold checks | Completed within stated definitions |
| Repeatability | Completed; identical results from second retrieval |
| Units and revision | Explicitly unresolved; historical mm claim/viewer mm selection recorded |
| AMIL/QRLS/IPDL mapping | Explicitly unresolved |
| Dated availability/identity supplement | This report; private registration references recorded separately |
| Engineering release / physical-performance gate | **Not passed** |
| Sprint completion | **Not performed** |

## 7. Next bounded action

Locate and review the controlling design/source record—starting with the already located companion ZIP **540002** or the referenced historical technical specification—before FEA or performance analysis. Establish units, design revision, intended topology and the relationship to AMIL/QRLS/IPDL. Then investigate whether the open/vertex-contact surfaces are intentional exports or require a separately approved repair/re-export.

**Do not silently repair the original STL.** Any revised mesh must be a new artifact with its own hash and comparison report. Do not calculate a usable solid volume, select material/process parameters, generate production G-code, fabricate, or claim 15,000 PSI from this geometry-identification result.

## 8. Method and reproducibility limits

- Parser bounds: 5 MB input; 100,000 facets maximum. Binary length must exactly match the encoded triangle count. ASCII parsing enforces facet/loop/vertex structure and finite numeric tokens.
- No file contents, macros, code, machine instructions or header text were executed.
- Binary facets were parsed locally. Mesh adjacency uses exact numeric equality; normals are compared with geometric cross products.
- Signed-volume output is withheld when combined watertightness/winding checks fail.
- No self-intersection, near-degenerate tolerance sweep, minimum wall thickness, relative density, topology-family fit, printer compatibility, FEA, mechanical test or legal/export review was run.
- Same-parser repeatability is demonstrated, not independent solver validation.
- The earlier agent statement that geometry was unavailable via `binary-no-local-extractor` was accurate for the then-existing extractor. The newly executed result supersedes **that extraction limitation only**, not historical artifact bytes or prior gate findings.

This is an executed tool-generated inspection. Any later agent interpretation must be an actual separately recorded response; this report alone is not Dr. Struthers’s signature or an owner closure approval.
