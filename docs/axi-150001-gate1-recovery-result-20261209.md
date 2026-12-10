# Order #150001 — Gate 1 recovery result

**Date:** 2026-12-09
**Scope:** Exact database-text recovery for original agent documents 194 and 674 only.
**Disposition:** **Preparation evidence PASS for both documents; practitioner confirmation remains pending.**

## Result

A single bounded read-only query was issued against the authorized Neon project `hidden-butterfly-74782380`, production branch `br-delicate-water-aqldjuv0`, and `public.agent_documents`. The query was restricted to document IDs 194 and 674 and returned the document ID, title, text content, storage metadata, and source-record timestamp. No database write, schema change, branch change, migration, or production application change was performed.

The returned text was preserved as private local database-text exports. Document 194 is 3,788 bytes and matches SHA-256 `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`. Document 674 is 1,376 bytes and matches SHA-256 `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`. Two independent local SHA-256 computations agreed for each file, and both files decoded successfully as UTF-8.

## Evidence references

- Document 194 export: `/home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-194.md`
- Document 674 export: `/home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-674.md`
- Read-only recovery receipt: `/home/ubuntu/exports/lattice-source-recovery-2026-12-09/read-only-recovery-receipt-20261209.json`
- Updated baseline manifest: `/home/ubuntu/hive-cc-recovery/docs/axi-150001-baseline-manifest-20261209.json`
- Governing checksum protocol: `docs/axi-150001-source-validation-checksum-protocol-review-20261209.md`

## Important limitation

This result establishes equality to the recorded database-text exports only. It does not establish authorship, engineering validity, controlling CAD or generator revision, source-to-STL lineage, FEA validity, manufacturing qualification, patentability, inventorship, ownership, priority, or filing readiness.

The original stored file objects were not retrieved. The returned records are classified as `database-text-export`, and `originalObjectRetrieved` remains false. The storage URLs and keys were not fetched.

## Gate impact

The two document-level checksum checks and the combined exact-text recovery condition are now satisfied for preparation purposes. A registered patent practitioner must still review the receipt and source packet and may independently mark the formal checklist. Gates 2 through 8 remain open, including source classification, docket reconciliation, claim support, lattice technical support, material/analysis/enablement, specification/drawings, and practitioner determinations.

The overall matter remains **OPEN / NOT READY** for non-provisional filing. No external filing, patent-portal access, payment, external communication, geometry repair, FEA execution, fabrication, production release, or checkpoint advance occurred.
