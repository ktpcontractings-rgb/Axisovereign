# AdminDashboard.tsx Recovery Audit

## Source handling decision

The user-supplied `AdminDashboard.tsx` was reviewed as source evidence only. It is not copied into the clean Axi Sovereign application. The recovered component contains explicitly mocked ticket and agent-message arrays, an invented per-ticket revenue assumption, placeholder mutations, and no compatible verified server procedures.

## Safely recovered pattern

The clean build now provides an **administrator-only Recovery Overview**. It preserves the legitimate monitoring concept using live aggregate counts from the current clean database: approved recovered profiles, fresh sessions and messages, human-authored proposal records, newly ingested Vault documents, and fresh ledger entries.

## Exclusions

| Recovered source element | Exclusion reason |
|---|---|
| Mock tickets and agent messages | Not recovered historical records and not live operational data. |
| `$25` per-ticket revenue calculation and revenue display | A hard-coded assumption; no billing or revenue claim is represented. |
| User identifiers and ticket detail views | No verified ticketing model, user-access policy, or historical user data exists in the clean recovery database. |
| Placeholder ticket-status mutation | Does not perform a verifiable state change. |
| “AI team activity” representations | Agent interaction and output must be traceable to current authenticated records, not a mock dashboard. |

## Boundary

The administrator overview is a fresh-data monitoring surface only. It does not establish business operations, revenue, compliance, ticketing, billing, employee administration, or autonomous-control authority.
