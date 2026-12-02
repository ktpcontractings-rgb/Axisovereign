#!/usr/bin/env python3
"""Export synthetic STL regression fixtures, never lattice artifacts or v04 bytes.

Uses only the standard library, Git and Node. Historical TypeScript is evidence,
not executable input: only the pinned JSON tetra literal is parsed. All expected
historical metrics are transcribed from assertions, never from a validator run.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import subprocess
import sys

COMMIT = "16b58878ddecf1dcbb3a0220b8bb30d9f766902a"
SOURCE_PATH = "server/stlGeometryReview.test.ts"
SOURCE_BLOB = "2c0c1aa0ab89d76331b9663f1eebad99573824d1"
SOURCE_SHA256 = "b788320a3db73968479d52794d6086d4f2ddc4833e81ddd2aca41e5881a9a105"
ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ROOT / "server/fixtures/mesh-regression"
DEFAULT_LABEL = "synthetic fixture"

# Reviewed, fixed JavaScript reference. No historical TS, imports, eval or source
# interpolation is executed. Only JSON numeric coordinates cross stdin to Node.
# Helper bodies below preserve the historical bodies verbatim; signatures alone
# have their TypeScript annotations removed.
NODE_REFERENCE = r'''"use strict";
const fs = require("node:fs");
function binary(faces,label="synthetic fixture"){
 const b=Buffer.alloc(84+50*faces.length);b.write(label);b.writeUInt32LE(faces.length,80);
 faces.forEach((vs,i)=>{vs.flat().forEach((n,j)=>b.writeFloatLE(n,84+i*50+12+j*4));});return b;
}
function ascii(faces){return Buffer.from(`solid sample\n${faces.map(v=>`facet normal 0 0 0\nouter loop\n${v.map(p=>`vertex ${p.join(' ')}`).join('\n')}\nendloop\nendfacet`).join('\n')}\nendsolid sample\n`);}
const tetra = JSON.parse(fs.readFileSync(0, "utf8"));
const reversed = tetra.map(v=>v.map(x=>[...x])); reversed[0].reverse();
const shifted = tetra.map(f=>f.map(v=>v.map((n,j)=>n+(j===0?3:0))));
const negative = tetra.map(f=>f.map(v=>v.map(n=>-n)));
const nan = binary(tetra); nan.writeFloatLE(NaN, 96);
const cases = {
 "closed-tetra-ascii.stl": ascii(tetra),
 "closed-tetra-binary.stl": binary(tetra),
 "binary-solid-header.stl": binary(tetra,"solid not ASCII"),
 "open-single-triangle.stl": binary(tetra.slice(0,1)),
 "duplicated-face.stl": binary([...tetra,tetra[0]]),
 "degenerate-collinear.stl": binary([[[0,0,0],[1,0,0],[2,0,0]]]),
 "reversed-face.stl": binary(reversed),
 "separated-tetrahedra.stl": binary([...tetra,...shifted]),
 "vertex-touching-tetrahedra.stl": binary([...tetra,...negative]),
 "nan-coordinate.stl": nan,
 "truncated-binary.stl": binary(tetra).subarray(0,100),
 "empty.stl": Buffer.alloc(0),
 "malformed-ascii.stl": Buffer.from('solid x facet normal 0 0 0 outer loop vertex bad 0 0 endsolid'),
 "empty-ascii-solid.stl": Buffer.from('solid x endsolid x'),
 "coplanar-disjoint-overlapping-bounds.stl": binary([[[0,0,0],[2,0,0],[0,2,0]],[[2,2,0],[2,0.75,0],[0.75,2,0]]]),
 "contained-overlap-sharing-vertex.stl": binary([[[0,0,0],[4,0,0],[0,4,0]],[[0,0,0],[1,0.5,0],[0.5,1,0]]])
};
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,v.toString("base64")]))));
'''


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def json_bytes(value: object) -> bytes:
    return (json.dumps(value, indent=2, sort_keys=True, allow_nan=False) + "\n").encode("utf-8")


def load_source() -> tuple[bytes, list]:
    source = subprocess.check_output(["git", "show", f"{COMMIT}:{SOURCE_PATH}"], cwd=ROOT)
    actual_blob = hashlib.sha1(b"blob " + str(len(source)).encode("ascii") + b"\0" + source).hexdigest()
    if actual_blob != SOURCE_BLOB or sha256(source) != SOURCE_SHA256:
        raise ValueError("Historical source hash mismatch; refusing export")
    text = source.decode("utf-8")
    historical_helpers = "\n".join(text.splitlines()[5:10])
    reviewed_helpers = historical_helpers.replace(
        "function binary(faces:V[][],", "function binary(faces,"
    ).replace("function ascii(faces:V[][])", "function ascii(faces)")
    if reviewed_helpers not in NODE_REFERENCE:
        raise ValueError("Reviewed JavaScript helper bodies differ from preserved source")
    match = re.search(r"^const tetra:V\[\]\[\]=(\[[^;]+\]);$", text, flags=re.MULTILINE)
    if match is None:
        raise ValueError("Pinned JSON tetra literal not found")
    # json.loads, not eval, ast execution, TS transpilation or dynamic imports.
    tetra = json.loads(match.group(1))
    if not isinstance(tetra, list) or len(tetra) != 4:
        raise ValueError("Expected exactly four historical tetra facets")
    for face in tetra:
        if not isinstance(face, list) or len(face) != 3:
            raise ValueError("Each face must contain three vertices")
        for vertex in face:
            if not isinstance(vertex, list) or len(vertex) != 3:
                raise ValueError("Each vertex must contain three numbers")
            if any(type(n) not in (int, float) or not math.isfinite(n) for n in vertex):
                raise ValueError("Unsafe or non-finite historical coordinates")
    return source, tetra


def js_number(n: int | float) -> str:
    # This corpus uses only exactly representable small integers and quarters.
    # JS Array.join stringifies -0 as 0. Reject any unintended future widening.
    if not math.isfinite(n):
        raise ValueError("Non-finite ASCII input")
    if n == 0:
        return "0"
    if n == int(n):
        return str(int(n))
    if n not in (0.5, 0.75):
        raise ValueError("Unsupported JS-number formatting for this pinned corpus")
    return str(n)


def binary(faces: list, label: str = DEFAULT_LABEL) -> bytes:
    result = bytearray(84 + 50 * len(faces))  # zero normals and attributes
    # Buffer.write writes UTF-8 from offset zero, bounded by the whole buffer,
    # not merely by the 80-byte header; the facet count is written afterwards.
    encoded = label.encode("utf-8")
    prefix = encoded[:len(result)]
    while True:
        try:
            prefix.decode("utf-8")
            break
        except UnicodeDecodeError:
            prefix = prefix[:-1]
    result[:len(prefix)] = prefix
    struct.pack_into("<I", result, 80, len(faces))
    for i, face in enumerate(faces):
        for j, number in enumerate(n for vertex in face for n in vertex):
            struct.pack_into("<f", result, 84 + i * 50 + 12 + j * 4, number)
    return bytes(result)


def ascii_stl(faces: list) -> bytes:
    facets = []
    for face in faces:
        vertices = "\n".join("vertex " + " ".join(js_number(n) for n in vertex) for vertex in face)
        facets.append("facet normal 0 0 0\nouter loop\n" + vertices + "\nendloop\nendfacet")
    return ("solid sample\n" + "\n".join(facets) + "\nendsolid sample\n").encode("utf-8")


def build_fixtures(tetra: list) -> tuple[dict[str, bytes], list[dict]]:
    files: dict[str, bytes] = {}
    entries: list[dict] = []

    def add(name: str, data: bytes, encoding: str, metrics: dict, derivation: str,
            test: str, *, rejection: str | None = None, authored: dict | None = None) -> None:
        origin = "newly-authored-regression" if authored is not None else "historical-test-reconstruction"
        relative = ("authored/" if authored is not None else "historical/") + name
        files[relative] = data
        entry = {
            "id": name.removesuffix(".stl"), "path": relative,
            "byte_length": len(data), "sha256": sha256(data), "encoding": encoding,
            "origin": origin, "synthetic_regression_fixture": True,
            "is_lattice_artifact": False, "is_v04_bytes": False,
            "expected_rejection": rejection is not None, "derivation": derivation,
            "expected_metrics": metrics,
            "expected_metrics_source": "newly authored mathematical expectation; not historical and not validator output"
            if authored is not None else "explicit assertions in preserved historical test; unspecified metrics intentionally omitted",
        }
        if authored is not None:
            entry["authored_expectations"] = authored
            entry["historical_test"] = None
        else:
            entry["historical_test"] = test
        if rejection is not None:
            entry["expected_rejection_mode"] = rejection
        entries.append(entry)

    closed = {
        "encoding": "binary-little-endian", "parseStatus": "success", "triangleCount": 4,
        "exactUniqueVertexCount": 4, "edgeCount": 6, "edgeConnectedComponentCount": 1,
        "vertexConnectedComponentCount": 1, "boundaryEdgeCount": 0, "nonManifoldEdgeCount": 0,
        "nonManifoldVertexCount": 0, "degenerateFacetCount": 0, "duplicateFacetCount": 0,
        "combinatoriallyWatertight": True, "consistentlyWound": True, "eulerCharacteristic": 2,
        "units": "unknown", "designMapping": "unestablished", "geometryRepairPerformed": False,
        "rawCoordinateBounds": {"min": [0, 0, 0], "max": [1, 1, 1], "extent": [1, 1, 1]},
    }
    add("closed-tetra-binary.stl", binary(tetra), "binary-little-endian", closed,
        "binary(tetra)", "identifies a closed tetrahedron without inferring units or topology family")
    entries[-1]["additional_historical_assertions"] = {
        "parserVersion": {"comparison": "equals historical imported constant", "symbol": "STL_REVIEW_VERSION",
                          "value_not_evaluated": True},
        "signedVolumeRawCubedUnits": {"comparison": "toBeCloseTo", "expected_expression": "1/6",
                                      "expected_value": 1 / 6, "vitest_default_decimal_precision": 2},
    }
    test = "parses ASCII and binary equivalently including a binary solid header"
    add("closed-tetra-ascii.stl", ascii_stl(tetra), "ascii",
        {"encoding": "ascii", "triangleCount": 4, "exactUniqueVertexCount": 4, "combinatoriallyWatertight": True},
        "ascii(tetra)", test)
    add("binary-solid-header.stl", binary(tetra, "solid not ASCII"), "binary-little-endian",
        {"encoding": "binary-little-endian"}, 'binary(tetra,"solid not ASCII")', test)
    test = "detects boundaries, duplicates, degeneracy and non-manifold incidence"
    add("open-single-triangle.stl", binary(tetra[:1]), "binary-little-endian",
        {"boundaryEdgeCount": 3, "combinatoriallyWatertight": False}, "binary(tetra.slice(0,1))", test)
    add("duplicated-face.stl", binary(tetra + [tetra[0]]), "binary-little-endian",
        {"duplicateFacetCount": 1, "nonManifoldEdgeCount": 3, "combinatoriallyWatertight": False},
        "binary([...tetra,tetra[0]])", test)
    add("degenerate-collinear.stl", binary([[[0, 0, 0], [1, 0, 0], [2, 0, 0]]]), "binary-little-endian",
        {"degenerateFacetCount": 1, "combinatoriallyWatertight": False},
        "binary([[[0,0,0],[1,0,0],[2,0,0]]])", test)
    reversed_faces = copy.deepcopy(tetra)
    reversed_faces[0].reverse()
    add("reversed-face.stl", binary(reversed_faces), "binary-little-endian",
        {"inconsistentWindingEdgeCount": 3, "consistentlyWound": False,
         "geometryRepairPerformed": False, "signedVolumeRawCubedUnits": None},
        "deep copy tetra; faces[0].reverse(); binary(faces)",
        "detects inconsistent winding without correcting it")
    shifted = [[[n + (3 if j == 0 else 0) for j, n in enumerate(v)] for v in f] for f in tetra]
    # JS unary minus applied to zero produces -0; use float conversion before
    # negation so Python does not silently collapse historical sign bits.
    negative = [[[-float(n) for n in v] for v in f] for f in tetra]
    test = "reports disconnected components and vertex-touching nonmanifold fans"
    add("separated-tetrahedra.stl", binary(tetra + shifted), "binary-little-endian",
        {"edgeConnectedComponentCount": 2, "vertexConnectedComponentCount": 2, "combinatoriallyWatertight": True},
        "binary([...tetra,...tetra shifted +3 on x])", test)
    add("vertex-touching-tetrahedra.stl", binary(tetra + negative), "binary-little-endian",
        {"edgeConnectedComponentCount": 2, "vertexConnectedComponentCount": 1,
         "nonManifoldVertexCount": 1, "combinatoriallyWatertight": False},
        "binary([...tetra,...tetra.map(f=>f.map(v=>v.map(n=>-n)))]) including IEEE-754 negative zero", test)
    nan = bytearray(binary(tetra))
    # Node Buffer.writeFloatLE(NaN,96): canonical positive quiet NaN 0x7fc00000.
    struct.pack_into("<I", nan, 96, 0x7FC00000)
    add("nan-coordinate.stl", bytes(nan), "binary-little-endian",
        {"parseStatus": "non-finite-coordinates-rejected", "geometryAssessed": False, "nonFiniteFacetCount": 1},
        "binary(tetra); b.writeFloatLE(NaN,96)",
        "rejects non-finite binary coordinates without assessing mesh properties",
        rejection="returns non-finite-coordinates-rejected, not an exception")
    test = "rejects malformed/truncated, empty and oversize data"
    add("truncated-binary.stl", binary(tetra)[:100], "binary-little-endian-truncated", {},
        "binary(tetra).subarray(0,100)", test, rejection="throws")
    add("empty.stl", b"", "empty", {}, "Buffer.alloc(0)", test, rejection="throws")
    add("malformed-ascii.stl", b"solid x facet normal 0 0 0 outer loop vertex bad 0 0 endsolid", "ascii-malformed", {},
        "Buffer.from('solid x facet normal 0 0 0 outer loop vertex bad 0 0 endsolid')", test, rejection="throws")
    add("empty-ascii-solid.stl", b"solid x endsolid x", "ascii-no-facets", {},
        "Buffer.from('solid x endsolid x')", test, rejection="throws")
    disjoint = [[[0, 0, 0], [2, 0, 0], [0, 2, 0]], [[2, 2, 0], [2, 0.75, 0], [0.75, 2, 0]]]
    add("coplanar-disjoint-overlapping-bounds.stl", binary(disjoint), "binary-little-endian", {},
        "newly authored coordinates in exporter; serialized using historical binary helper semantics", "",
        authored={"triangle_pair_zero_based": [0, 1], "coplanar": True, "axis_aligned_bounds_overlap": True,
                  "shared_vertex_count": 0, "positive_area_overlap": False,
                  "expected_self_intersection_pair_count": 0,
                  "proof": "Triangle 0 has x+y<=2; triangle 1 has x+y>=2.75. Their x/y AABBs overlap on [0.75,2]."})
    contained = [[[0, 0, 0], [4, 0, 0], [0, 4, 0]], [[0, 0, 0], [1, 0.5, 0], [0.5, 1, 0]]]
    add("contained-overlap-sharing-vertex.stl", binary(contained), "binary-little-endian", {},
        "newly authored coordinates in exporter; serialized using historical binary helper semantics", "",
        authored={"triangle_pair_zero_based": [0, 1], "coplanar": True, "axis_aligned_bounds_overlap": True,
                  "shared_vertex_count": 1, "positive_area_overlap": True,
                  "expected_self_intersection_pair_count": 1,
                  "proof": "Triangle 1 is contained in triangle 0 (x>=0,y>=0,x+y<=4), shares only (0,0,0), and has positive area 0.375."})
    return files, entries


def check_node(tetra: list, fixtures: dict[str, bytes]) -> dict:
    import base64
    completed = subprocess.run(["node", "--input-type=commonjs", "-e", NODE_REFERENCE],
                               input=json.dumps(tetra).encode("utf-8"), stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, check=True, timeout=30, cwd=ROOT)
    reference = json.loads(completed.stdout)
    if set(reference) != {Path(path).name for path in fixtures}:
        raise ValueError("Node/Python fixture sets differ")
    for path, data in fixtures.items():
        if base64.b64decode(reference[Path(path).name], validate=True) != data:
            raise ValueError(f"Node historical-helper byte mismatch: {path}")
    return {"status": "passed", "fixture_count": len(fixtures),
            "comparison": "complete byte-for-byte equality, including negative-zero coordinates and NaN payload",
            "reference": "fixed reviewed JavaScript helper bodies with TypeScript signatures removed; no historical TS executed",
            "reference_sha256": sha256(NODE_REFERENCE.encode("utf-8")),
            "validator_executed": False}


README = """# Synthetic mesh regression fixtures — not engineering artifacts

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
"""


def build_output() -> dict[str, bytes]:
    source, tetra = load_source()
    files, entries = build_fixtures(tetra)
    equivalence = check_node(tetra, files)
    coordinate_json = json_bytes(tetra)
    files["provenance/stlGeometryReview.test.ts.txt"] = source
    files["provenance/tetra-coordinates.json"] = coordinate_json
    files["README.md"] = README.encode("utf-8")
    manifest = {
        "schema_version": 1,
        "purpose": "synthetic mesh parser/topology/self-intersection regression tests only",
        "all_fixtures_synthetic": True, "lattice_artifact": False, "v04_bytes": False,
        "engineering_approval": False, "approval_statement": "No engineering approval conveyed.",
        "database_writes": False, "geometry_repair_performed": False,
        "source": {"commit": COMMIT, "path": SOURCE_PATH, "git_blob_sha1": SOURCE_BLOB,
                   "sha256": SOURCE_SHA256, "snapshot_path": "provenance/stlGeometryReview.test.ts.txt",
                   "tetra_coordinates_path": "provenance/tetra-coordinates.json",
                   "tetra_coordinates_sha256": sha256(coordinate_json),
                   "coordinate_extraction": "json.loads of one hash-pinned JSON numeric array; no TS execution",
                   "ascii_helper_source_lines": [10, 10], "binary_helper_source_lines": [6, 9],
                   "tetra_source_lines": [5, 5]},
        "exporter": {"path": "scripts/export-historical-mesh-fixtures-20261202.py",
                     "sha256": sha256(Path(__file__).read_bytes())},
        "historical_expectations_policy": "explicit preserved test assertions only; never current validator output",
        "node_byte_equivalence": equivalence,
        "counts": {"total_fixtures": len(entries), "historical_mesh_fixtures": 9,
                   "historical_expected_rejections": 5, "newly_authored_self_intersection_fixtures": 2},
        "fixtures": entries,
        "omitted_historical_cases": ["5*1024*1024+1 byte oversize rejection", "Rocky extraction integration assertions"],
        "supporting_files": [{"path": name, "sha256": sha256(data), "byte_length": len(data)}
                             for name, data in sorted(files.items()) if not name.endswith(".stl")],
    }
    files["manifest.json"] = json_bytes(manifest)
    return files


def ensure_empty_output(output: Path) -> None:
    if output.is_symlink():
        raise ValueError("Refusing symlink output directory")
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        raise ValueError(f"Refusing non-empty output directory: {output}; use --verify-only for read-only verification")


def verify_output(output: Path, files: dict[str, bytes]) -> None:
    if not output.is_dir() or output.is_symlink():
        raise ValueError(f"Expected a real output directory: {output}")
    actual: set[str] = set()
    for path in output.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Unexpected output symlink: {path}")
        if path.is_file():
            actual.add(path.relative_to(output).as_posix())
    if actual != set(files):
        raise ValueError(f"Output file set mismatch; missing={sorted(set(files)-actual)}, extra={sorted(actual-set(files))}")
    for name, expected in files.items():
        if (output / name).read_bytes() != expected:
            raise ValueError(f"Output content mismatch: {name}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--verify-only", action="store_true", help="read-only exact corpus, manifest and provenance verification")
    args = parser.parse_args()
    output = args.output_dir.absolute()
    try:
        if not args.verify_only:
            ensure_empty_output(output)  # refuse before subprocesses or writes
        files = build_output()
        if args.verify_only:
            verify_output(output, files)
            print(f"Verified 16 STL fixtures and {len(files)-16} supporting files: {output}")
        else:
            output.mkdir(parents=True, exist_ok=True)
            ensure_empty_output(output)
            for name, data in sorted(files.items()):
                path = output / name
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open("xb") as handle:  # never overwrite, even on a racing writer
                    handle.write(data)
            verify_output(output, files)
            print(f"Exported and verified 16 STL fixtures and {len(files)-16} supporting files: {output}")
        print("Node byte equivalence: 16/16 passed; no validator execution or database access.")
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
