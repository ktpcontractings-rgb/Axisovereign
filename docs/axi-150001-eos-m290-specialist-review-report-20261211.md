# EOS M290 / EOSPRINT specialist review report

**Date:** 2026-12-11  
**Scope:** Internal review of the three-density × two-orientation planning matrix, EOSPRINT mapping, manual-entry procedure, artifact custody, and new-design baseline.  
**Final gate:** **OPEN**

## Decision

The package is not approved for review-only EOSPRINT job preparation. The Lattice Engineer and Additive Manufacturing specialist both returned **OPEN**. No geometry, FEA, fabrication, machine transmission, equipment operation, external action, or release occurred.

## Specialist mission record

| Track | Mission | Sprint | Handoff | Specialist | Result |
|---|---:|---:|---:|---|---|
| Lattice orientation review | 180002 | 1740001 | 6480007 | `lattice-engineer` — Dr. Kael Struthers | OPEN |
| AM/EOSPRINT workflow review | 180003 | 1740002 | 6480012 | `additive-manufacturing-engineer` — Dr. Forge Tanaka | OPEN |
| Density-factor planning | 180004 | 1740003 | 6480039 | `lattice-engineer` — Dr. Kael Struthers | OPEN |
| Density document completeness | 180006 | 1740004 | 6480043 | `additive-manufacturing-engineer` — Dr. Forge Tanaka | OPEN |
| Ingestion/retention audit | 240001 | 1800001 | 6570028 | Infrastructure Systems / SIGMA route | INCONCLUSIVE |
| Controlled baseline — lattice | 240002 | 1800002 | 6570034 | `lattice-engineer` — Dr. Kael Struthers | OPEN |
| Controlled baseline — AM | 240003 | 1800003 | 6570038 | `additive-manufacturing-engineer` — Dr. Forge Tanaka | OPEN |

All generated packets are exploratory, internal-only, unvalidated, not physical evidence, not professional approval, and not production-ready.

## Findings from the original specialist review

The Lattice Engineer could not verify the specimen-to-machine transform, rotation center, fixture offsets, sign convention, O-1 identity, O-2 positive 45-degree right-hand Y rotation, build-vector/load-direction relationship, down-facing geometry, support access, powder evacuation, minimum passage dimensions, density acceptance, or linked build metadata.

The Additive Manufacturing specialist identified missing or inconsistent machine identity, EOSYSTEM identity, firmware, laser-module IDs, calibration status, powder lot and chemistry, Ti-6Al-4V Grade 5 versus ELI identity, numeric process parameters, frame transforms, support/recoater controls, thermal conditions, post-processing, witness-coupon mapping, and native-job fields.

The provisional density span of RD-L = 20%, RD-M = 35%, and RD-H = 50% was judged coherent in principle as an exploratory low/mid/high factor range. No value was validated. Density definition, tolerance, geometry mapping, measured-density method, and acceptance rules remain OPEN.

## Rocky retrieval results

The owner-authorized exact-name and alias retry searched the four AM names and three lattice aliases. The searches returned no managed Vault IDs, byte records, hashes, sizes, structured extracts, retention records, archive records, purge records, or alias-history records.

The later reconciliation mission `210001`, sprint `1770001`, handoff `6540015`, classified the requested entries as negative or inconclusive. Its packet contained an internal execution discrepancy: the AM specialist narrative said only three searches ran, while SIGMA recorded six unique searches and a seven-entry negative register. No artifact bytes or SHA-256 hashes were recovered.

The owner-controlled ingestion/retention audit was mission `240001`, sprint `1800001`, handoff `6570028`. It classified all seven entries as **INCONCLUSIVE**. The audit does not establish `NEVER_INGESTED`, `RENAMED`, `ARCHIVED`, `PURGED`, or `STORED_UNDER_OTHER_VAULT_ID`. Rocky’s metadata path does not expose the ingestion, transfer, retention, or purge history needed to distinguish those states.

The minimum remaining owner-side audit is a query of ingestion logs, transfer manifests, retention-policy records, archive transitions, and purge events for the seven names, aliases, and any request IDs.

## Controlled new-design planning baseline

Because the historical files remain unrecovered or unverified, the following local records were designated as a separate planning baseline:

- [Six-row staging CSV](axi-150001-eos-m290-build-matrix-orientations.csv)
- [Density provenance record](axi-150001-eos-m290-density-provenance-record-20261211.json)
- [Planning baseline manifest](axi-150001-new-design-planning-baseline-manifest-20261211.json)

The baseline is `AXI-150001-NEW-DESIGN-001`, revision `INTAKE-0.2`, status `PLANNING_BASELINE_ONLY`.

| Local record | SHA-256 |
|---|---|
| `axi-150001-eos-m290-build-matrix-orientations.csv` | `082e50e9374e6879f3fd14d33412e15960519b2e7d74e87094439170623be831` |
| `axi-150001-eos-m290-density-provenance-record-20261211.json` | `99560bd2e3240f73150c18548b4d3eb6b8a48a9a421a25b6bbdd74f47f323843` |

The baseline records six planning rows: RD-L/O-1, RD-L/O-2, RD-M/O-1, RD-M/O-2, RD-H/O-1, and RD-H/O-2. The provisional density assignments are 20%, 35%, and 50% respectively. The CSV remains `STAGING_ONLY` and `PROPOSED_NOT_ACCEPTED`.

This designation does not replace or authenticate historical artifacts. It does not establish qualified geometry, topology, density, material, process, transform, or EOSPRINT job data.

## Direct controlled-baseline reviews

The direct baseline reviews ran without Rocky or external/tool execution.

The Lattice Engineer’s mission `240002` returned **OPEN** because the mission could not independently inspect file contents or recompute the supplied hashes. It identified missing density semantics, design-versus-measured separation, tolerances, geometry basis, numeric orientation transforms, load-direction mapping, and manifest hash binding.

The Additive Manufacturing specialist’s mission `240003` returned **OPEN**. It identified unverified material identity, powder records, process prerequisites, support/recoater controls, measurement metadata, witness-coupon mapping, chain of custody, revision history, and machine/operator traceability.

Both specialists requested byte-level access and hash verification before issuing PASS or FAIL.

## Required closure sequence

1. Obtain owner-controlled ingestion, transfer, retention, and purge logs for the seven historical names and aliases.
2. Recover managed bytes or document that the historical artifacts remain unavailable.
3. Verify the local baseline files and manifest bytes against their recorded hashes.
4. Define density semantics, geometry basis, tolerances, measurement method, and acceptance criteria.
5. Bind O-1 and O-2 to explicit coordinate transforms, rotation centers, offsets, build vectors, and load directions.
6. Add machine, material, process, support, thermal, post-processing, and measurement records.
7. Have both specialists repeat the bounded review with field-level evidence.
8. Have SIGMA reconcile disagreements and issue a final bounded gate.

The EOSPRINT gate remains **OPEN** until density definitions, geometry basis, transforms, process records, material records, support controls, and provenance are complete. No fabrication, machine operation, qualification, production release, or performance claim is authorized by this report.
