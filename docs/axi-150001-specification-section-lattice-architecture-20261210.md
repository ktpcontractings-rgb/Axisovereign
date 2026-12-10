# Order #150001 — specification section draft: lattice architecture and parameters

**Draft status:** Preparation-only section for practitioner review.
**Source control:** Statements are tagged to the preliminary claim-support matrix and exact source passages.
**Use boundary:** This section is not a claim, legal opinion, enablement determination, or filing-ready specification text.

## 3. Lattice architecture and parameter definitions

### 3.1 Technical subject

The source records describe a lattice structure based on a triply periodic minimal surface, referred to as a gyroid, and associated with Ti-6Al-4V material processed by Selective Laser Melting. [SRC-194-P03] [SRC-194-P04] [SRC-674-P01] The term “gyroid” is retained as the historical source terminology. A controlled mathematical topology definition, CAD revision, and source-to-output binding remain to be supplied before the term is used as a qualified geometry description.

### 3.2 Material and process context

The historical specification identifies Ti-6Al-4V, including a Grade 5 designation, as the intended lattice material. [SRC-194-P03] [SRC-674-P02] The historical specification identifies Selective Laser Melting as the intended additive-manufacturing process. [SRC-194-P03] An EOS M290 process context appears in the later specification and related G-code metadata. [SRC-674-P05] [REL-675–REL-683]

The listed material properties are source-record values or expected values associated with a stated material condition. [SRC-194-P03] [SRC-674-P02] They are not tied in the reviewed packet to a supplier, lot, powder or stock certificate, machine build, heat treatment, or tested specimen. Any later specification must identify those records separately if it relies on a particular material condition or manufactured article.

### 3.3 Nominal geometric parameters

Document 194 identifies a nominal unit-cell size of 2.0 mm by 2.0 mm by 2.0 mm, a nominal relative density of 25%, and a nominal wall thickness of 0.25 mm. [SRC-194-P04] Each value is described as subject to optimization for strength and manufacturability. These values should therefore be retained as nominal design inputs or proposed examples unless a controlled revision establishes final values.

Document 674 leaves the cell size and strut diameter to be determined after tool repair and detailed simulation. [SRC-674-P01] Later STL metadata records identify a 2-mm cell size and a 0.5-mm strut diameter. [REL-678] [REL-680] The 0.25-mm wall representation and 0.5-mm strut representation remain separate alternatives. The reviewed evidence does not define a conversion rule between them or establish that the later STL metadata is the output of either primary source text.

A controlled geometry record should define the topology representation, feature meaning, units, coordinate system, envelope, cell period, density, wall or strut convention, tolerances, closure rules, and revision identity. A newly generated geometry must receive a new artifact identity if historical lineage cannot be established.

### 3.4 Intended performance and analysis

The historical specification states a target compressive strength of at least 15,000 PSI, equivalent to approximately 103.4 MPa, and identifies a proposed safety factor of 2.0. [SRC-194-P02] [SRC-194-P05] It also states a maximum allowable deformation of less than 5% at the target load and a controlled-plastic-deformation objective. [SRC-194-P05]

These statements are retained here as design requirements or targets. They are not presented as measured performance. Document 674 includes language asserting validated compressive strength and uniform load bearing, but it leaves the safety factor as `[X]` and provides no solver output or physical test record. [SRC-674-P03] The evidence packet therefore does not support describing the 15,000-PSI value as an achieved analysis result or physical result.

The proposed analysis method includes uniaxial compression, a fixed base, free lateral expansion, a high-resolution mesh, and an elastic-plastic material model with isotropic hardening. [SRC-194-P06] The CAD and FEA software remain to be specified in the source text. A completed analysis section would require the solver and version, material model inputs, mesh and convergence evidence, contacts and boundary conditions, load case, acceptance criteria, result fields, and a reproducible output receipt.

### 3.5 Manufacturing parameters and digital artifacts

Document 674 identifies EOS M290 manufacturing parameters as indicative and leaves laser power, scan speed, hatch spacing, and layer thickness as unresolved placeholders. [SRC-674-P05] Related records report G-code filenames, layer counts, estimated build times, and other metadata. [REL-675–REL-683] The records do not provide an executable G-code body, a complete controlled parameter set, a build log, or a receipt binding one source revision to one output.

The historical source records identify an optimized STL, G-code, FEA report, and technical specification as intended deliverables after simulation and optimization. [SRC-194-P07] Related STL records repeat a filename, dimensions, file size, triangle count, and historical URL. [REL-678] [REL-680] Those records remain separate metadata records. They do not establish recovery of the original stored object, controlling CAD or generator revision, authorship, or qualified topology.

### 3.6 Validation and manufacturing status

The source records describe physical prototyping and experimental validation as subsequent work. [SRC-194-P07] The related structural-validation record describes load application, testing methods, data acquisition, and physical prototype testing as a framework. [REL-693] The manufacturing-readiness and RFP records describe planned consolidation and intended engagement of manufacturing partners. [REL-690] [REL-691]

The reviewed evidence does not include a specimen identity, material certificate, build record, post-processing record, metrology report, calibrated fixture, raw compression data, uncertainty analysis, accepted FEA result, or manufacturing qualification. Those items must remain open in any later specification or example section.

### 3.7 Evidence-class drafting instructions

The following language controls apply to later drafting:

- Use “target,” “nominal,” “proposed,” “indicative,” or “to be determined” where those are the source classifications.
- Label any future analysis or fabrication as a prophetic or planned example unless completed records support a stronger classification.
- Keep the 0.25-mm wall and 0.5-mm strut descriptions separate until a controlled technical definition resolves them.
- Do not describe the historical STL as a qualified gyroid or as the output of a recovered generator without a valid lineage receipt.
- Do not describe 15,000 PSI as achieved performance without reproducible analysis or physical-test evidence.
- Do not describe G-code metadata as an executable, verified, or manufacturing-qualified file without the underlying artifact and its custody record.
- Bind any new geometry, analysis, or process work to a new artifact identity, revision, and hash.

## Practitioner review points

A registered patent practitioner and qualified technical reviewers must determine whether this section accurately separates original disclosure, later related material, proposed examples, and unsupported assertions. They must also decide whether any later technical work introduces new matter, changes inventorship, affects ownership or priority, or requires a separate application strategy.

Overall Order #150001 status remains **OPEN / NOT READY**.

## Evidence tags

`SRC-194-P02` through `SRC-194-P07` refer to the exact database-text export for document 194. `SRC-674-P01` through `SRC-674-P05` refer to the exact database-text export for document 674. `REL-675–REL-693` refer to the 18 trace-linked related records reviewed in the separate record-review report.

## References

[1]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-preliminary-claim-support-matrix-20261210.md "Order #150001 preliminary claim-support matrix"
[2]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-194.md "Exact database-text export for document 194"
[3]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-674.md "Exact database-text export for document 674"
[4]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-trace-linked-record-review-20261210.md "Trace-linked related-record review"
[5]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-practitioner-evidence-index-20261210.md "Order #150001 practitioner evidence index"
