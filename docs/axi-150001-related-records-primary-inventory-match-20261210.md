# Order #150001 — related-record match against primary inventory

**Execution date:** 2026-12-10
**Scope:** Step 4 metadata verification for the 65 title-based related lattice records.
**Source:** Authorized Neon project `hidden-butterfly-74782380`, production branch `br-delicate-water-aqldjuv0`, database `neondb`, table `public.agent_documents`.
**Mode:** Read-only metadata retrieval. No unrelated text bodies, storage objects, geometry, or production records were changed.

## Match result

All **65 of 65** related IDs from the primary candidate inventory exist in the authorized Neon table. Every returned record has a unique document ID. None is document **194** or **674**, and none shares the primary record's storage key with either primary document.

The 65 records are therefore confirmed as **related candidates**, not duplicate copies of the two primary historical source texts. Their titles and dates place them in the same broad lattice workstream, but title similarity does not establish that any record controlled the primary source text, the measured STL, or a filing disclosure.

## Storage and metadata status

Of the 65 records, **58** have both database text and a storage key/storage URL. **7** are database-text-only records with no storage locator: 675, 676, 677, 679, 681, 682, and 971. The storage locator is metadata only; the underlying object was not retrieved during this step.

The related records have no duplicate primary storage locator. Their content byte counts range from short metadata entries to longer planning or manuscript text, but no content was retrieved or used to replace either primary export.

## Source-trace match

The existing local `docs/lattice-generation-source-trace.json` records **18 of the 65 related IDs** as agent-document references: 673, 675–683, 685–691, and 693. These records form the closest documented generation sequence around document 674. The other **47 related IDs** were found in the Neon title search but are not represented as agent-document IDs in that local generation trace.

The 18 trace-linked records include the STL-generation request, repeated G-code records, STL metadata records, a manufacturing-readiness report, an RFP, and a structural-validation framework. The trace also contains separate Vault candidates for the measured STL, including Vault record 2730001. Those Vault candidates remain separate artifacts and are not source-text matches.

## Related-record groups

The metadata groups are:

- IDs 60, 83, 100, 101, 102, 228, 229, and 235: early design, strategy, risk, restart, and simulation-planning records.
- IDs 315, 316, 317, 318, and 321: graphene-infused lattice research, STL, G-code, and validation records.
- IDs 338 and 340: revenue-analysis records.
- IDs 445, 446, 447, and 449: physical-prototyping RFP records.
- IDs 524, 525, and 526: technical-specification records.
- IDs 540, 541, and 542: STL, G-code, and technical-specification metadata records.
- IDs 673, 675–683, 685–691, and 693: the August 5–6 generation and manufacturing sequence linked in the local source trace.
- IDs 695, 696, 697, 698, and 699: monetization and preliminary technical-data records.
- ID 703: preliminary export-control classification matrix.
- IDs 718, 719, and 724: R&D roadmap, execution plan, and licensing-package records.
- ID 830: computational-proof-package summary.
- IDs 971 and 994: Inconel G-code and FEA-validation summary records.
- IDs 1012 and 1014: high-compressive-strength technical and peer-review records.
- IDs 1029, 1031, 1032, 1038, and 1065: deliverable, manuscript, execution, and commercialization records.
- IDs 1133, 1134, and 1136: later journal-submission and peer-review manuscripts.

## Primary-inventory disposition

Documents 194 and 674 remain the only exact primary source-text records for the current recovery matter. The local database-text exports for those documents remain unchanged and continue to carry the verified expected SHA-256 values.

The 65 related records are now matched to the primary inventory as separate historical records. They may support a future source-family map, but they are not promoted into the primary source packet. No related record is being treated as a controlling CAD or generator revision, an accepted FEA result, a physical test record, a manufacturing qualification, or proof that the lattice achieved 15,000 psi.

## Gate impact

This step closes the metadata matching task for the 65 related records. It does not close the remaining practitioner gates. The overall matter remains **OPEN / NOT READY**. The next evidence action, if separately authorized, is a bounded review of selected related text records—starting with the 18 trace-linked August records—while preserving each record's separate identity and source class.
