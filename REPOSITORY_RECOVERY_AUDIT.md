# Sovereign Boardroom Vault Repository Recovery Audit

## Scope and handling

The public Sovereign Boardroom Vault repository was inspected as **untrusted, read-only recovery evidence** at commit `8563f87`. No repository program, script, dependency, build, migration, authentication flow, diagnostic utility, or deployment configuration was executed. The clean Axi Sovereign project remains derived from the sanitized recovery baseline rather than the raw public repository. [1]

## Source-backed recovery decisions

| Repository evidence | Direct finding | Clean recovery decision |
|---|---|---|
| `shared/agents.ts` | Contains 19 complete profile definitions with slugs, names, titles, divisions, specialties, prompts, colors, and ordering. [2] | Adapted into 19 bounded AI profiles with fresh guardrails and explicit source metadata. Original prompts were not imported verbatim. |
| Supplied Lattice knowledge-base PDF | Supports one additional specialized Lattice Engineering profile. | Retained as the twentieth source-backed profile with engineering and evidence boundaries. |
| `shared/crossReferral.ts` | Provides deterministic keyword routing and referral-tag concepts; it also references profiles absent from the complete roster array. [3] | Adapted only as transparent keyword-based routing suggestions. Incomplete candidate profiles were not activated. |
| `shared/mentions.ts` | Provides mention parsing and collective legal-profile routing. [4] | Archived for a later interaction phase; not required to activate the source-backed roster. |
| `server/sessionPersistence.ts` | Shows database-backed conversation context and session lifecycle. [5] | Architecture reference only; the clean application already persists owned sessions and messages. |
| `server/sseStream.ts` and `server/websocket.ts` | Show historical attempts at multi-agent streaming, interrupt handling, referral events, and parallel response generation. [6] [7] | Not activated. Managed response availability, concurrency controls, privacy, rate limits, and Autoscale behavior must be validated first. |
| `drizzle/schema.ts` | Contains 28 historical table definitions. [8] | Table-name comparison found no historical table missing from the clean schema; three clean-only recovery tables add proposals, forensic events, and ledger entries. No raw migration was imported. |

## Roster discrepancy record

The profile source comment describes “20 Agents,” but its exported array contains **19 complete definitions**. A second comment describes **13 legal specialists**, while the same array contains **12 legal-labelled profiles**. The cross-referral registry references four additional legal-labelled names without full profile prompts and omits two legal-labelled profiles present in the main array. These discrepancies demonstrate that comments and registries cannot be treated as a complete 41-profile roster. [2] [3]

The clean roster therefore activates only 19 complete repository definitions plus the separately supplied Lattice Engineering profile. The remaining 21 profiles in the owner-described 41-profile environment require direct source definitions or a traceable owner-provided roster/configuration export.

## Explicit exclusions

The following repository material is excluded from the clean application:

| Excluded material | Reason |
|---|---|
| Committed `node_modules` and built `dist/public` output | Vendored/generated content is not a trustworthy source baseline and expands the supply-chain attack surface. |
| `set_password*`, `test_login*`, `test_endpoint*`, `check_*`, `full_audit*`, and legacy standalone-auth files | Diagnostic and credential-handling utilities are not production recovery features and contain unsafe operational patterns. |
| External API key administration and historical deployment configuration | Credentials and provider configuration must be rotated and reconnected through managed secret controls, never copied from public source. |
| Static task APIs, mock research assignments, mock metrics, mock invoices, mock ledger entries, and fallback sample results | They create fabricated records rather than fresh accountable data. |
| Custom pseudo-hash helpers | They are not cryptographic SHA-256 and cannot be used for integrity claims. |
| Hardcoded physics thresholds, simulated vibration displays, and archive-reported engineering performance | They are unvalidated project claims, not current measurements, simulations, or certifications. |
| Automatic legal, financial, compliance, safety, executive, or engineering authority | Profile text does not establish real identity, licensure, employment, delegation, or professional authority. |

## Current recovery outcome

The clean application now has 20 source-backed profiles, transparent source metadata, per-profile operational boundaries, and deterministic routing suggestions. The routing feature only recommends a profile based on visible keyword matches; it does not silently summon agents, create autonomous decisions, or claim collaboration occurred.

Dynamic multi-agent generation remains a separate cutover gate because the managed response service has not passed a successful fresh-response validation in the current workspace.

## References

[1]: https://github.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/tree/main "Sovereign Boardroom Vault repository"
[2]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/shared/agents.ts "Recovered agent definitions"
[3]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/shared/crossReferral.ts "Recovered cross-referral registry"
[4]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/shared/mentions.ts "Recovered mention parsing"
[5]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/server/sessionPersistence.ts "Recovered session persistence"
[6]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/server/sseStream.ts "Recovered SSE Boardroom stream"
[7]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/server/websocket.ts "Recovered WebSocket Boardroom implementation"
[8]: https://raw.githubusercontent.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault/main/drizzle/schema.ts "Recovered Drizzle schema"
