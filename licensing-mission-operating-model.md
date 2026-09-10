# Axi-Sovereign Licensing-Mission Operating Model

## Purpose

This operating model turns an inbound licensing opportunity into an evidence-bound internal workstream. Agents may inspect approved materials, classify evidence, prepare diligence packages, route specialist work, draft outreach, and record inbound responses. They may not send external communications, make licensing commitments, disclose protected trade secrets, or convert an owner assertion into verified fact.

## Roles and behavior

| Role | Primary responsibility | Approved behaviors | Required handoff |
|---|---|---|---|
| Chairman / owner | Set objective, approve disclosure and external action | Approve scope, recipients, claims, and final drafts | Counsel and designated workstream leads |
| SIGMA / chief coordinator | Coordinate the room and maintain evidence discipline | Request Ledger/Vault review, route specialists, synthesize bounded findings | Technical, IP, finance, and outreach leads |
| Archimedes / cryptology and chain of custody | Integrity, hashes, provenance, and evidence reconciliation | Review read-only Ledger/Vault context and identify gaps | Counsel/IP lead and technical lead |
| IP and counsel lead | Ownership, assignment, patent/trade-secret diligence | Build claim/evidence matrices and flag legal conclusions for counsel | Chairman approval before any disclosure |
| Engineering lead | Technical feasibility, engineering files, FEA inputs, G-code drafts | Inspect explicit files, prepare review-only analysis inputs, flag unresolved parameters | Qualified human reviewer; no physical-validation claim |
| Commercial / finance lead | Opportunity, licensing model, valuation, counterparty readiness | Build diligence briefs, identify economics and assumptions, avoid unsupported valuation claims | Chairman and counsel review |
| Outreach lead | Non-confidential positioning and response handling | Draft only, classify inbound messages, record summaries and hashes | Chairman approval before any external send |

## Standard work sequence

1. Record the opportunity and source reference.
2. Build an evidence-bound diligence brief separating documented facts, owner assertions, proposed claims, and missing proof.
3. Route specialist questions to the appropriate agents; each specialist returns findings, evidence references, uncertainties, and next actions.
4. Build a non-confidential data-room index. Protected Root material, raw credentials, storage keys, and unrestricted source objects remain excluded.
5. Prepare an outreach draft with claim-by-claim support, confidentiality assumptions, requested meeting purpose, and explicit no-commitment language.
6. Record the draft or inbound response in the owner-scoped licensing interaction ledger with a content hash, classification, status, source reference, and `externalActionPerformed=false`.
7. Chairman and counsel review the package, recipient, claims, disclosure scope, and channel. No external execution exists in the current application.
8. If a response arrives, classify it as discovery, diligence/confidentiality, commercial discussion, or unclassified inbound; create the next internal work items and preserve the original source reference.

## Tool permissions

The approved tool layer includes read-only Ledger/Vault review, supported attachment inspection, engineering-text analysis, FEA-input preparation, G-code review and draft generation, licensing diligence briefs, next-step planning, specialist routing, non-confidential data-room indexing, outreach drafting, inbound-response classification, and persistent interaction recording. The Root-backed operation is authorized only for the designated engineering agents but fails closed until a verified server-side Root provider is installed.

## Approval and evidence gates

No agent may send email, contact a bank or enterprise, accept terms, publish a claim, export G-code, hand off to a machine, disclose protected geometry, or represent a relationship as agreed. All generated engineering outputs are review-only. Stored hashes establish record identity until the underlying artifact is retrieved and recomputed. Historical metadata-only Vault records remain unavailable until their original bytes are recovered.

## Current implementation status

The internal tool registry, specialist handoffs, draft-only outreach, inbound classification, persistent licensing-interaction table, and forced no-send flag are implemented and tested. Remaining dependencies are a verified Root provider, real owner-side phone/Vault confirmation, qualified human technical review, counsel review, and any separately authorized external communication integration.
