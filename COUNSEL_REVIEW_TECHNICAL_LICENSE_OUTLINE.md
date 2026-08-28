# Axi Sovereign Technical Licensing Framework

> **Non-binding counsel-review outline.** This is a technical and commercial framework for discussion with qualified counsel. It is not an executed agreement, legal advice, a grant of rights, a representation of ownership, a warranty, a filing, or a substitute for jurisdiction-specific drafting.

## 1. Parties and agreement identity

| Field | Counsel-review placeholder |
|---|---|
| Proposed licensor | `Axi Sovereign, LLC` — verify legal name, formation, authority, and ownership before execution. |
| Proposed licensee | Legal entity name, jurisdiction, address, authorized representative, and contact. |
| Agreement reference | Counsel-assigned agreement identifier and executed-version hash. |
| Effective date | To be inserted only in an executed agreement. |
| Related portfolio records | Exact internal portfolio identifiers, subject to verification and release approval. |

## 2. Licensed technical package

The agreement should identify the licensed package by a manifest, not by a vague technology label. The manifest should list every approved artifact’s filename, role, version, SHA-256 hash, classification, storage/delivery reference, release state, and supersession or revocation status.

| Artifact category | Permitted only when included in signed manifest | Required package controls |
|---|---|---|
| Design geometry and drawings | Exact listed revision | Hash, revision, classification, permitted use, and no-substitution rule. |
| Specifications and test protocols | Exact listed revision | Intended purpose, document status, caveats, and recipient acknowledgment. |
| Simulation record | Exact listed solver output | Tool/version, inputs, assumptions, limitations, and non-physical-validation statement. |
| Machine-specific G-code | Exact named machine/process only | Machine, firmware, material, slicer/post-processor profile, safety envelope, dry-run record, and qualified release approval. |
| Confidential Dynamic Root material | Only under separate approved confidential attachment | Opaque identifier, restricted audience, access log, no public upload, and return/destruction rules subject to counsel review. |

## 3. Purpose and use boundary

The proposed agreement should define a narrow permitted purpose, such as evaluation, research, an independent proof-of-concept prototype, or a separately negotiated commercial license. Unless an executed agreement expressly provides otherwise, no package should authorize scale manufacturing, sublicensing, reverse engineering, publication, use outside the stated field, safety-critical use, regulatory representation, or any implication that Axi Sovereign performed production, testing, certification, or qualification.

## 4. Independent prototype engagement

For a proof-of-concept, the licensee or separately named fabricator should be identified as independent. The package should require them to disclose the exact machine, controller/firmware, material, lot, slicer or post-processor version and profile, build orientation, supports, process settings, deviations, safety checks, inspection method, and test method. Their evidence should be returned with its original file hash and originator attribution.

> A third-party prototype proves only the fabrication and measurements that its supporting evidence actually establishes. It does not automatically establish design safety, production readiness, scale-manufacturing capability, patent validity, certification, regulatory clearance, or commercial performance.

## 5. Confidentiality and information handling

Counsel should define confidential information, exclusions, permitted recipients, need-to-know controls, security requirements, retention period, handling of third-party information, incident reporting, return or destruction requirements, and audit or confirmation rights. Sensitive package materials should be delivered through authenticated, time-bounded, revocable access with a delivery receipt and access record.

## 6. Ownership, improvements, and feedback

The agreement should identify pre-existing materials and clarify how technical feedback, derivative work, improvements, test data, prototype photographs, process records, and independently developed material are treated. No ownership, assignment, or license-back term should be assumed from this framework; each must be explicitly drafted and reviewed.

## 7. Returned evidence and provenance

The recipient should return the underlying evidence—not merely a summary—where the agreement requires it. Each return should identify the originating organization, responsible person, date, package version, file hashes, method, equipment, materials, conditions, deviations, and limitations. The Axi Sovereign Vault records a submission as received; it does not mark it accepted, validated, or approved without a separate review event.

## 8. Commercial terms, compliance, warranties, and risk allocation

Commercial terms, pricing, royalties, taxes, export controls, regulatory duties, warranties, limitations of liability, indemnities, insurance, audit rights, termination, survival, governing law, dispute resolution, and notice provisions must be selected by counsel and the parties. This outline intentionally contains no pricing or business-value assertion.

## 9. Release and revocation controls

Every issued package should have an expiration and revocation path. The system must record the package number, manifest hash, recipient, agreement state, issue time, access events, and superseding package if any. Revocation must stop new access but cannot by itself establish the destruction of copies; the agreement should define the required confirmation and remedy process.

## 10. Required attachments before execution

| Attachment | Required content |
|---|---|
| Technical package manifest | Versioned artifact list, hashes, classifications, and release state. |
| Permitted-use schedule | Field, geography, quantity or prototype limit, prohibited uses, and expiration. |
| Prototype evidence schedule, if applicable | Machine/process/material/build/test return requirements and attribution. |
| Confidentiality and security schedule | Access controls, allowed recipients, incident response, return/destruction, and review process. |
| Filing-reference schedule, if used | Verified approved wording only; no unverified legal-status statement. |

## 11. Execution readiness gate

This outline becomes eligible for counsel drafting only after the legal identity of the parties, authorized signers, exact technology-package manifest, permitted use, confidential-information boundary, applicable jurisdiction, and required review records are complete. No technical file, patent reference, Dynamic Root material, or prototype instruction should be delivered on the basis of this outline alone.
