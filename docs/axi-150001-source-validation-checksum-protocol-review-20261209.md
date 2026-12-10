# Documents 194 and 674 — validation and checksum protocol review

**Review date:** 2026-12-09
**Scope:** Static review of the proposed read-only recovery protocol against the preserved source manifest and comparison records.
**Execution:** No source retrieval was attempted.

## Review conclusion

The proposed protocol is suitable if it treats the requested artifact as exact UTF-8 database text, preserves raw bytes before parsing, and distinguishes a database-text export from the original stored file object. The recorded expected digests are usable as comparison values, but a matching digest proves equality to the recorded text bytes only. It does not prove authorship, engineering validity, controlling revision, or recovery of the original file object.

## Expected records

Document 194 is expected to resolve to Vault 3150001 and memory 30235. Its recorded text size is 3,788 bytes and its expected SHA-256 is `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`.

Document 674 is expected to resolve to Vault 3150002 and memory 30713. Its recorded text size is 1,376 bytes and its expected SHA-256 is `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`.

The manifest records that each computed export hash matches the corresponding current database-text hash. It also records that the original object retrieval was false and the original object response was HTTP 403 for both records.

## Required validation protocol

### 1. Scope and identity check

Before reading content, confirm that the source system identifies exactly document 194 or exactly document 674. Record the source project, branch or database identity supplied by the authorized connector, document ID, retrieval timestamp, response status, and whether the response is text export metadata or an original object.

Reject a response that identifies only a title, filename, memory row, or Vault row without the requested original document ID. Do not substitute a similarly titled document.

### 2. Raw-byte capture

Capture the response body as bytes before decoding, parsing, trimming, or reserializing it. Store a private immutable copy. Do not add a header, normalize line endings, append a newline, remove a byte-order mark, or convert through a JSON or Markdown serializer.

The preserved comparison report states that the original export used exact UTF-8 text bytes without an added header or newline. The recovered response must therefore be hashed in the same byte representation.

### 3. Encoding and size check

Verify that the captured bytes decode as UTF-8 if the source contract identifies them as UTF-8. Record the byte count separately from the character count. For document 194, the expected byte count is 3,788. For document 674, the expected byte count is 1,376.

A valid UTF-8 decode does not by itself prove that the bytes are the expected text. The digest comparison remains mandatory.

### 4. Independent SHA-256 computation

Compute SHA-256 directly over the captured bytes using two independent local computations or two independently reviewed implementations. Record lowercase hexadecimal output. Compare the result to the expected digest from the manifest, not to a digest computed after parsing or formatting.

The pass condition is exact equality of all 64 hexadecimal characters. A prefix match, content similarity, matching character count, or matching title is not a pass.

### 5. Manifest consistency check

Confirm that the recovered record’s document ID, expected digest, expected byte count, and source-text hash agree with `docs/recovered-gyroid-database-text-manifest.json`. Confirm that the corresponding manifest field `originalObjectRetrieved` remains false unless a separate original-object retrieval is explicitly proven.

Do not relabel a text-export match as recovery of the original file object. The existing records distinguish database text from unavailable original storage objects.

### 6. Receipt and chain-of-custody record

Create one receipt per document containing the requested document ID, source identity, source-record date, Vault and memory references if returned, response status, retrieval timestamp, byte count, SHA-256, UTF-8 result, original-object versus text-export classification, and the local private path.

Hash the receipt after writing it if a receipt hash is needed. Do not include credentials, connection strings, authorization headers, or raw secret values in the receipt or logs.

## Pass and failure dispositions

A document passes only when its exact ID is confirmed, raw bytes are preserved, the expected byte count matches, UTF-8 validation succeeds where applicable, both local SHA-256 computations agree, and that digest equals the recorded expected digest.

A document is a partial success when one document passes and the other is unavailable. The two results must remain separate.

A document fails validation when the digest differs, the byte count differs, the ID is ambiguous, the content was normalized before hashing, or the response cannot be classified as the requested text export. Quarantine the returned bytes, do not overwrite the prior baseline, and report the mismatch.

An HTTP 403, missing record, connector denial, timeout, or unavailable source is an unresolved access blocker. Stop after the bounded attempt. Do not bypass access control, guess alternate URLs, use alternate credentials, or broaden the query.

## What a successful checksum does and does not establish

A successful checksum establishes that the captured bytes equal the recorded current database-text export for that document. It supports exact-text continuity and permits the local baseline manifest to be updated with a verified path.

It does not establish that the text was authored by a particular person, that it was approved, that it controlled the measured STL, that the STL was generated from it, that the engineering claims are true, or that the original file object was recovered. Those questions require separate provenance and engineering evidence.

## Acceptance record

The recovery gate is green only if both documents pass the protocol independently. The gate remains blocked if either document is unavailable or mismatched. No source-to-STL, FEA, manufacturing, patent, legal, or release conclusion may be advanced solely because the text checksums match.

## Source records reviewed

- `docs/recovered-gyroid-database-text-manifest.json`
- `docs/lattice-source-comparison-registration.json`
- `docs/lattice-source-recovery-specification-comparison.md`
- `docs/axi-150001-source-recovery-authorization-request-20261209.md`
