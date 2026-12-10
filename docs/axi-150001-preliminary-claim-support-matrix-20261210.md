# Order #150001 — preliminary claim-support matrix

**Preparation date:** 2026-12-10
**Purpose:** Organize candidate lattice disclosure elements against the verified source-text exports and related records.
**Status:** Internal preparation only. This is not a claim set, legal opinion, patentability analysis, or practitioner approval.

## Classification key

- **Express source text:** The element appears directly in the cited exact database-text export.
- **Express but provisional:** The element appears directly, but the source labels it as a target, nominal value, proposed method, future work, or placeholder.
- **Later related record only:** The element appears only in a later related record and is not promoted into the primary source packet.
- **Partial or unresolved:** The source mentions the subject but leaves a required definition, result, or binding unresolved.
- **Absent from verified packet:** The reviewed sources do not provide the evidence needed for the element.

## Candidate element mapping

### 1. Lattice topology

**Candidate element:** A TPMS gyroid lattice structure.

**Sources:** `SRC-194-P04` lines 23–25; `SRC-674-P01` lines 1–9; related records 678 and 680.

**Classification:** Express but provisional.

**Reason:** Both primary exports use the term “gyroid” and document a TPMS reference. Document 194 presents the topology as a design specification. Document 674 repeats the label. The reviewed evidence does not include a controlled mathematical topology definition, CAD revision, or valid source-to-STL binding.

### 2. Material

**Candidate element:** Ti-6Al-4V, identified as Grade 5.

**Sources:** `SRC-194-P03` lines 14–16; `SRC-674-P02` lines 11–15.

**Classification:** Express source text.

**Reason:** The material is directly named in both exports. The packet does not contain alloy-lot, powder, stock, machine, or condition records that would support a specific manufactured specimen.

### 3. Additive-manufacturing process

**Candidate element:** Selective Laser Melting or an EOS M290 process context.

**Sources:** `SRC-194-P03` lines 14–16; `SRC-674-P05` lines 26–33; related records 675–683.

**Classification:** Express but provisional.

**Reason:** SLM and EOS M290 are named as process contexts. The EOS records are metadata or indicative parameters. A controlled build record and process qualification are absent.

### 4. Unit-cell size

**Candidate element:** A nominal 2.0-mm unit cell.

**Sources:** `SRC-194-P04` lines 23–27; related records 678 and 680.

**Classification:** Express but provisional.

**Reason:** Document 194 gives a nominal 2.0-mm cell subject to FEA optimization. Later STL metadata also states a 2-mm cell. The later metadata is not bound to the primary export or to a controlling CAD revision.

### 5. Density

**Candidate element:** Approximately 25% relative density or another strength-to-weight density selected through optimization.

**Sources:** `SRC-194-P04` lines 25–27; `SRC-674-P01` lines 3–9.

**Classification:** Partial or unresolved.

**Reason:** Document 194 gives 25% as nominal and subject to optimization. Document 674 says density is to be optimized. No final selected density or measurement is established.

### 6. Wall or strut dimension

**Candidate element:** A defined feature dimension for the lattice walls or struts.

**Sources:** `SRC-194-P04` lines 25–27; related records 678 and 680; source-family metadata reviewed in the prior audit.

**Classification:** Partial or unresolved.

**Reason:** Document 194 uses a nominal 0.25-mm wall thickness. Later STL metadata uses a 0.5-mm strut diameter. The representations are not reconciled and must remain separate alternatives until a controlled technical definition resolves them.

### 7. Compressive performance

**Candidate element:** A compressive-strength value of at least 15,000 PSI or 103.4 MPa.

**Sources:** `SRC-194-P02` and `SRC-194-P05`; `SRC-674-P01` and `SRC-674-P03`.

**Classification:** Target only.

**Reason:** The primary records state the value as an objective or target. Document 674 contains a validation assertion but no FEA result package, solver output, physical test, specimen record, or measurement data. The value is not classified as an achieved analysis result or physical result.

### 8. Safety factor

**Candidate element:** A safety factor of 2.0.

**Sources:** `SRC-194-P02`, `SRC-194-P05`, and `SRC-674-P03`.

**Classification:** Proposed or unresolved.

**Reason:** Document 194 states a required safety factor of 2.0 as a design requirement. Document 674 leaves the factor as `[X]`. No accepted analysis demonstrates the factor.

### 9. Deformation and failure behavior

**Candidate element:** Less than 5% deformation at the target load and controlled plastic deformation without brittle fracture.

**Sources:** `SRC-194-P05` lines 33–37; `SRC-674-P03` lines 17–20.

**Classification:** Requirement or assertion only.

**Reason:** Document 194 states performance requirements. Document 674 gives qualitative validation language. No deformation curve, failure record, or physical result is present.

### 10. Analysis method

**Candidate element:** Uniaxial compression with fixed base, free lateral expansion, high-resolution mesh, and elastic-plastic isotropic-hardening material model.

**Sources:** `SRC-194-P06` lines 39–47.

**Classification:** Proposed methodology.

**Reason:** Document 194 describes intended FEA settings and says the software is still to be specified. No solver version, mesh, convergence, boundary-condition implementation, material calibration, or output is supplied.

### 11. Manufacturing parameters

**Candidate element:** EOS M290 laser power, scan speed, hatch spacing, layer thickness, and argon atmosphere.

**Sources:** `SRC-674-P05` lines 26–33; related record 683.

**Classification:** Partial or unresolved.

**Reason:** Document 674 leaves the numerical fields as `[X]`, `[Y]`, `[Z]`, and `[A]`. Related record 683 reports metadata such as layer count and energy density but does not bind a complete parameter set to a controlled design or executable G-code body.

### 12. Controlled digital artifact

**Candidate element:** An STL and G-code output bound to the source parameters and revision.

**Sources:** `SRC-194-P07` lines 49–58; `SRC-674-P05` lines 26–33; related records 678, 680, and 675–689.

**Classification:** Absent from the verified packet as a controlled lineage chain.

**Reason:** The records describe intended or asserted outputs. The reviewed evidence does not establish one controlling CAD or generator revision, reproducible execution environment, conversion history, executable G-code body, or receipt binding one source revision to one output hash.

## Docket-related claim boundary

QRLS application 64/077,578 and AMIL application 64/077,647 are separate docket matters in the preserved evidence. Their filing receipts, filing dates, and missing-parts notices are indexed in the [QRLS/AMIL docket reconciliation](/home/ubuntu/hive-cc-recovery/docs/axi-150001-qrls-amil-docket-reconciliation-20261210.md). The docket records do not establish support for any lattice claim, priority entitlement, benefit claim, ownership position, inventorship position, or current legal status.

## Matrix conclusions

The primary exports provide a useful source map for the lattice concept, named material, nominal geometry, target performance, proposed analysis, and intended manufacturing outputs. The evidence packet does not yet support a practitioner-approved claim set because achieved performance, controlled geometry, source-to-output lineage, reproducible FEA, physical validation, and docket consequences remain unresolved.

No target, placeholder, title, filename, checksum, metadata record, or internal agent assertion is promoted to a measured result or filing-ready limitation. Overall Order #150001 status remains **OPEN / NOT READY**.

## References

[1]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-practitioner-evidence-index-20261210.md "Order #150001 practitioner evidence index"
[2]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-194.md "Exact database-text export for document 194"
[3]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-674.md "Exact database-text export for document 674"
[4]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-trace-linked-record-review-20261210.md "Trace-linked related-record review"
[5]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-qrls-amil-docket-reconciliation-20261210.md "QRLS and AMIL docket reconciliation"
