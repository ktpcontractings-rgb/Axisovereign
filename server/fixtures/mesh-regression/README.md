# Synthetic mesh regression fixtures — not engineering artifacts

Every STL here is a **synthetic regression fixture**, not a lattice artifact,
not recovered v04 bytes, and not an engineering approval. Units are unknown.
No geometry repair, inference of design identity, or database writes occur.

## Provenance and expectations

`provenance/stlGeometryReview.test.ts.txt` is the exact original test source
from commit `16b58878ddecf1dcbb3a0220b8bb30d9f766902a`, path
`server/stlGeometryReview.test.ts`. `manifest.json` records its Git blob SHA-1
and SHA-256, this exporter's SHA-256, and each fixture's SHA-256 and encoding.
`provenance/tetra-coordinates.json` preserves the tetra coordinate array in
original order. The source is never executed; only its hash-pinned JSON array
is parsed with `json.loads`.

`historical/` contains 9 normal mesh cases and 5 parser-rejection cases.
Metrics are only the assertions actually present in that historical test.
Missing fields mean **not asserted**, not zero or false. Approximate volume
and the unresolved historical parser-version symbol are explicit separate
assertions. NaN is an expected status rejection; the other four invalid cases
expect an exception. The historical oversize-buffer and Rocky extraction
integration assertions are not exported: these are geometry/parser fixtures,
not a recreation of every test or a large-file policy suite.

`authored/` contains two **newly authored**, non-historical self-intersection
regressions. Each has two coplanar triangles. The first has overlapping AABBs
but disjoint triangles (0 expected intersecting pairs); the second has one
triangle contained in the other, sharing a vertex but overlapping in positive
area (1 expected intersecting pair). Their mathematical expectations and
proofs are separate from historical assertions; no current validator output
was used to create expected values. They are open triangle soups, not solids.

## Reproduce and verify

From the repository root (Python 3, Git and Node required):

```sh
python3 scripts/export-historical-mesh-fixtures-20261202.py
python3 scripts/export-historical-mesh-fixtures-20261202.py --verify-only
```

The first command is for an absent or empty output directory. It deliberately
refuses a non-empty directory, with no force/overwrite option. To reproduce
elsewhere, pass `--output-dir /path/to/an/absent-or-empty-directory`. The
read-only `--verify-only` compares every expected byte, provenance file,
manifest and filename against a fresh in-memory export, rejecting missing,
changed or extra files. Both modes first run the fixed reviewed Node reference
and compare all 16 STL payloads byte-for-byte against Python serialization.
The fixed reference does not evaluate any text obtained from Git. Output
metadata is deterministic: there is no wall-clock timestamp, machine path or
runtime version in the manifest. Binary helper behavior includes zero-filled
normals/attributes, the original UTF-8 label, little-endian float32 vertices,
facet order, negative-zero bits in the negated tetra, and canonical NaN bytes.
ASCII whitespace and trailing newline match the historical helper exactly.

This corpus is a test input package only. It does not certify any engineering
artifact, authorize manufacture, or change an engineering approval state.
