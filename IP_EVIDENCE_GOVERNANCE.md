# Axi Sovereign, LLC — Confidential IP Evidence Governance

**Status:** Internal control specification  
**Prepared by:** Manus AI  
**Scope:** Metadata and authorization receipts only

> The platform does not determine patent status, trade-secret validity, trust ownership, corporate authority, enforceability, legal sufficiency, technical validation, or entitlement. It does not publish protected files.

| Record type | Vault source rule | Initial evidence state | Permitted next state |
|---|---|---|---|
| Supplied original | Required; the Vault record must be `verified` | `review_pending` | `qualified_review_recorded` or `rejected` |
| Owner attestation | Optional; if linked, the Vault record must be `verified` | `recorded` | `qualified_review_recorded` or `rejected` |
| Corporate/trust record | Optional; if linked, the Vault record must be `verified` | `review_pending` | `qualified_review_recorded` or `rejected` |
| Qualified-review source | Optional; if linked, the Vault record must be `verified` | `review_pending` | `qualified_review_recorded` or `rejected` |
| Other/unclassified metadata | Optional; if linked, the Vault record must be `verified` | `unresolved` | `qualified_review_recorded` or `rejected` |

Evidence records store an opaque reference and bounded scope statement, not protected substance. A supplied-original record snapshots the verified Vault checksum. Owner-attestation and unclassified metadata may exist without a file only so the register can distinguish an assertion from a supplied original; their absence of a source is explicit and does not increase evidentiary weight.

Qualified-review dispositions are immutable in the application. A later review requires a new evidence record rather than rewriting the earlier disposition.

| Release field | Control meaning |
|---|---|
| `audience` | Internal, named recipient, or public statement classification |
| `audienceDetail` | Exact team, person/entity, or publication context |
| `permittedStatement` | Exact metadata statement or scope authorized |
| `authorizationReference` | Dedicated accountable authorization record |
| `expiresAt` | Optional future expiration |
| `authorizationHash` | Immutable checksum over evidence identity, audience, scope, review reference, and expiration |

A limited-release authorization requires `qualified_review_recorded`. Creation moves the evidence record’s separate public-release state from `not_authorized` to `limited_authorization_recorded`. That state means only that a scoped authorization receipt exists. It does not publish a file, create a download, grant a license or entitlement, or prove any legal or technical claim.
