# Rocky Artifact Retrieval Truncation Diagnostic

**Date:** 2026-12-12  
**Project:** Axi-Sovereign Hive R&D / Order #150001  
**Scope:** Owner-scoped diagnostic and reliability repair only  
**Status:** Resolved at the retrieval-path level; specialist review not replayed

## Executive finding

The incomplete Lattice Engineer packet was caused by two independent bounded-output limits and the absence of a repeatable range mechanism for Markdown/text artifacts. Rocky could verify the complete managed object and SHA-256, but the derived text returned to the requesting agent was not a complete section-level extract.

The previous review packet’s exact 2,500-character termination was a downstream Hive/specialist finalization boundary. Rocky itself had an additional effective 900-character text limit, so retrying the same artifact request could not provide later sections. The failure was therefore a retrieval-contract limitation, not evidence that Vault bytes were missing or corrupt.

## Verified pre-fix limits and behavior

1. `getBoundedBytes` allowed a managed object up to 25 MiB and read the full object server-side.
2. `verifiedArtifactBytes` recomputed SHA-256 over the retrieved bytes and compared it with the Vault record and declared byte size.
3. `safeExcerpt` nominally allowed up to 4,000 characters, but called the shared `evidenceExcerpt` helper.
4. `evidenceExcerpt` applied a 900-character slice. This reduced Rocky text output to at most approximately 900 characters even though the artifact-review module advertised a 4,000-character bound.
5. PDF artifacts supported one requested page at a time, up to page 1,000.
6. Markdown, TXT, CSV, JSON, XML, HTML, source, and similar text artifacts were always treated as page 1. There was no `section`, `offset`, `range`, or `chunk` input.
7. DOCX text was likewise extracted as one bounded excerpt with no repeatable chunk selector.
8. ZIP review remained separately bounded: no filesystem extraction, no execution, no nested archive expansion, at most 12 reviewed members, and an 8,000-character archive excerpt budget.
9. Restricted-classification artifacts were hashed but their content remained withheld.

## Failure mechanism

The two limits interacted as follows:

```text
managed Vault bytes
  -> full server-side retrieval, up to 25 MiB
  -> SHA-256 and declared-size verification
  -> local text extraction
  -> safeExcerpt nominal 4,000-character bound
  -> shared evidenceExcerpt 900-character bound
  -> specialist handoff/finalization bound (observed at 2,500 characters)
```

Because text artifacts had no chunk or range parameter, the agent could only request the same leading excerpt again. Complete section-level extracts were impossible through the pre-fix contract.

## Bounded repair implemented

The smallest repair was applied in the existing owner-scoped Rocky path:

- Added a `chunk` parameter to the Rocky artifact-review schemas and handlers.
- Accepted only integer chunks 1 through 64.
- Set each text/DOCX chunk to a maximum of 3,500 normalized characters.
- Returned `chunk`, `chunkCount`, and `excerptTruncated` metadata.
- Preserved the existing 25-MiB managed-byte limit, SHA-256 verification, active owner-session requirement, Rocky-only byte access, rate limiting, restricted-content withholding, audit insertion, no raw bytes, no storage keys, and no arbitrary filesystem reads.
- Raised the artifact-review excerpt path to its existing 4,000-character bounded ceiling while retaining the evidence-search default at 900 characters.
- Kept PDF page selection unchanged; `chunk` is intended for text/DOCX artifacts.
- Kept ZIP and STL review semantics unchanged.

This is an extraction and observability repair only. It does not convert source excerpts into verified engineering, FEA, physical-validation, qualification, patent, clinical, or release evidence.

## Verification

Focused automated verification completed successfully:

- Rocky artifact-review tests: **8 passed**
- ZIP bounded-review tests: **5 passed**
- STL bounded-review tests: **8 passed**
- Total focused tests: **21 passed, 0 failed**
- TypeScript check (`pnpm check`): **passed**

The new regression fixture verified that a managed Markdown artifact can be retrieved as two repeatable chunks, that the first chunk exceeds the former 900-character ceiling, that the second chunk contains a marker located after the first chunk, and that both responses preserve the same verified managed-byte SHA-256 path.

## Operational disposition

- The failed Lattice Engineer review was **not replayed**.
- Existing incomplete handoffs remain historical records and are not upgraded to complete findings.
- Vault documents `4350001` and `4350002` remain the controlled source artifacts; their prior custody references and hashes are unchanged.
- A new complete section-level review may be scheduled only after the owner-scoped chunk path is confirmed through actual Rocky retrieval responses.
- Until that review produces complete field-level extracts, all definition, density, orientation, machine/material, FEA, validation, qualification, and release gates remain **OPEN**.
- EOSPRINT remains deferred and its gate remains open.

## Evidence boundary

This report documents a retrieval-contract defect, code-level repair, and focused test results. It does not claim that the lattice achieved 15,000 PSI, that the geometry is a qualified gyroid, that FEA or physical testing passed, that manufacturing is qualified, or that any patent filing or legal conclusion is ready.
