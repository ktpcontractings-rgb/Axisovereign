#!/usr/bin/env python3
"""Regenerate preserved v02/v03 studies without executing either historical module.

Writes only beneath the dedicated historical-regenerations export root.  This
is an audit/reproduction driver, not repair, FEA, or production CAD recovery.
Run with .venv-engineering/bin/python; existing nonempty output roots are refused.
"""
from __future__ import annotations

import argparse
import ast
import contextlib
import hashlib
import importlib.metadata
import json
import os
import platform
import subprocess
import sys
import traceback
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
ALLOWED_ROOT = Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/historical-regenerations')
RECORDED_V02_DIGEST = '2083adb7421206e5712e26f2908445562321a919a2a045d3a3d29faa311afb7c'
WORK_ORDER_PATH = 'engineering/controlled-geometry-work-order-20261019.json'
SPECS = {
    'v02': {
        'commit': 'ae4d466ffe51616206d24d505445c250bf24dd70',
        'path': 'scripts/create-v02-repair-study-20261019.py',
        'blob': 'e6874b119d5dbfe113730d5fd58ccda7da1fa512',
        'sha256': '4b7ee51ec824f6c7d8feb3ed8da562df2cc7070090e88194770613b5c4e7a111',
        'imports': {'__future__', 'hashlib', 'json', 'math', 'shutil', 'pathlib'},
        'functions': {'sha', 'field', 'interpolate', 'triangles_for_tet', 'write_stl'},
        'suppressed_assignments': {'OUT', 'BASE', 'PROJECT', 'STL'},
        'entry': 'write_stl',
        'filename': 'axi_lattice_coupon_v0_2_repair_study_candidate.stl',
    },
    'v03': {
        'commit': 'e9b2d6dbb9b81fa68b913b69bac02ae82285f151',
        'path': 'scripts/generate-v03-repair-study-20261019.py',
        'blob': '8b51cbdc5fe7eeb44742b579409944b507c0930f',
        'sha256': '3811bf00f75635ab153934543bf8966264ce0c8b8bd7bf796e243432a8ed98b3',
        'imports': {'__future__', 'hashlib', 'json', 'math', 'platform', 'sys', 'datetime', 'pathlib', 'numpy', 'trimesh', 'skimage.measure'},
        'functions': {'sha256', 'utc_now', 'generate_mesh'},
        'suppressed_assignments': {'OUT', 'GEOMETRY', 'SOURCE', 'REVIEW'},
        'entry': 'generate_mesh',
        'filename': 'axi_lattice_coupon_v0_1_repair-study_v0_3_preview.stl',
    },
}
ORIGINAL_PATHS = (
    '/home/ubuntu/exports/axi-lattice-v0_2-repair-study-20261019',
    '/home/ubuntu/exports/axi-lattice-v0_3-repair-study-20261019',
    '/home/ubuntu/exports/axi-internal-lattice-concept-2026-10-18',
)
DEPENDENCIES = ('numpy', 'scipy', 'scikit-image', 'trimesh', 'meshio', 'rtree', 'pymeshlab')


def now():
    return datetime.now(timezone.utc).isoformat()


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(['git', *args], cwd=REPO)


def write_json(path, value):
    with path.open('x', encoding='utf-8', newline='\n') as handle:
        json.dump(value, handle, indent=2, allow_nan=False)
        handle.write('\n')


def write_bytes(path, value):
    with path.open('xb') as handle:
        handle.write(value)


def original_path_state():
    return {p: {'exists': Path(p).exists(), 'isSymlink': Path(p).is_symlink()} for p in ORIGINAL_PATHS}


class Tee:
    def __init__(self, terminal, logfile):
        self.terminal = terminal
        self.logfile = logfile

    def write(self, value):
        self.terminal.write(value)
        self.logfile.write(value)
        self.flush()
        return len(value)

    def flush(self):
        self.terminal.flush()
        self.logfile.flush()


def stage(message):
    print(f'[{now()}] {message}', flush=True)


def audit_source(label, spec, source):
    """Retain only positively audited top-level constructs; never execute main."""
    if sha256(source) != spec['sha256']:
        raise RuntimeError(f'{label}: source SHA-256 does not match pinned audit')
    tree = ast.parse(source.decode('utf-8'), filename=f"{spec['commit']}:{spec['path']}")
    retained = []
    audit = []
    parameters = None
    functions = set()
    suppressed = set()
    seen_main = False
    seen_guard = False
    seen_mkdir_loop = False
    for node in tree.body:
        disposition = None
        detail = None
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
            disposition, detail = 'omit', 'module docstring only; preserved in original snapshot'
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            modules = {a.name for a in node.names} if isinstance(node, ast.Import) else {node.module}
            if not modules <= spec['imports']:
                raise RuntimeError(f'{label}: unexpected import {modules}')
            disposition, detail = 'retain_unchanged', 'audited import; historical source hash pinned'
            retained.append(node)
        elif isinstance(node, ast.FunctionDef):
            if node.name == 'main':
                seen_main = True
                disposition, detail = 'omit', 'legacy main is not compiled or invoked; suppress deletion, fixed paths, package writes, and legacy receipt'
            elif node.name in spec['functions'] and not node.decorator_list:
                functions.add(node.name)
                disposition, detail = 'retain_unchanged', f'audited function {node.name}; only selected generation entry and its helpers invoked'
                retained.append(node)
            else:
                raise RuntimeError(f'{label}: unexpected function {node.name}')
        elif isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            name = node.targets[0].id
            if name == 'PARAMETERS':
                parameters = ast.literal_eval(node.value)
                if not isinstance(parameters, dict):
                    raise RuntimeError('PARAMETERS must be a literal dict')
                retained.append(node)
                disposition, detail = 'retain_unchanged', 'literal PARAMETERS, without overrides or reordered keys'
            elif name in spec['suppressed_assignments']:
                suppressed.add(name)
                disposition, detail = 'omit', f'legacy {name} path assignment suppressed; no legacy path is evaluated'
            else:
                raise RuntimeError(f'{label}: unexpected assignment {name}')
        elif isinstance(node, ast.For) and label == 'v03':
            expected = 'for directory in (GEOMETRY, SOURCE, REVIEW):\n    directory.mkdir(parents=True, exist_ok=True)'
            if ast.unparse(node) != expected:
                raise RuntimeError(f'{label}: unrecognized top-level loop')
            seen_mkdir_loop = True
            disposition, detail = 'omit', 'import-time directory mkdir loop suppressed entirely'
        elif isinstance(node, ast.If):
            expected_test = ast.parse("__name__ == '__main__'", mode='eval').body
            if ast.dump(node.test) != ast.dump(expected_test):
                raise RuntimeError(f'{label}: unrecognized top-level conditional')
            seen_guard = True
            disposition, detail = 'omit', '__main__ guard and its body are not compiled or invoked'
        else:
            raise RuntimeError(f'{label}: unrecognized top-level node {type(node).__name__}')
        audit.append({
            'node': type(node).__name__, 'startLine': node.lineno, 'endLine': node.end_lineno,
            'disposition': disposition, 'reason': detail,
            'originalText': ast.get_source_segment(source.decode('utf-8'), node),
        })
    if functions != spec['functions'] or suppressed != spec['suppressed_assignments']:
        raise RuntimeError(f'{label}: missing expected retained functions or suppressed paths')
    if parameters is None or not seen_main or not seen_guard or (label == 'v03' and not seen_mkdir_loop):
        raise RuntimeError(f'{label}: source structure failed audit')
    module = ast.Module(body=retained, type_ignores=[])
    ast.fix_missing_locations(module)
    return module, parameters, audit


def topology_metrics(vertices, faces):
    """Face connectivity is by shared indexed edges, not tolerance proximity."""
    import numpy as np
    import trimesh
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    vertices = np.asarray(vertices)
    faces = np.asarray(faces, dtype=np.int64)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    edges = np.sort(faces[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1)
    unique_edges, edge_inverse, counts = np.unique(edges, axis=0, return_inverse=True, return_counts=True)
    order = np.argsort(edge_inverse, kind='stable')
    sorted_edge_ids = edge_inverse[order]
    same = sorted_edge_ids[1:] == sorted_edge_ids[:-1]
    owner = np.repeat(np.arange(len(faces), dtype=np.int64), 3)
    left, right = owner[order[:-1][same]], owner[order[1:][same]]
    graph = coo_matrix((np.ones(len(left), dtype=np.int8), (left, right)), shape=(len(faces), len(faces))).tocsr()
    components = int(connected_components(graph, directed=False, return_labels=False))
    canonical_faces = np.sort(faces, axis=1)
    distinct_faces = len(np.unique(canonical_faces, axis=0))
    return {
        'vertices': int(len(vertices)), 'triangles': int(len(faces)),
        'uniqueIndexedEdges': int(len(unique_edges)),
        'boundaryEdges': int(np.count_nonzero(counts == 1)),
        'nonManifoldEdges': int(np.count_nonzero(counts > 2)),
        'maximumEdgeIncidence': int(counts.max(initial=0)),
        'connectedComponents': components,
        'connectivityDefinition': 'faces connected by a shared undirected indexed edge; all face components included',
        'eulerNumber': int(len(vertices) - len(unique_edges) + len(faces)),
        'watertight': bool(mesh.is_watertight),
        'windingConsistent': bool(mesh.is_winding_consistent),
        'isVolume': bool(mesh.is_volume),
        'signedVolumeMm3': float(mesh.volume),
        'surfaceAreaMm2': float(mesh.area),
        'boundsMm': mesh.bounds.tolist(),
        'zeroAreaTrianglesExact': int(np.count_nonzero(mesh.area_faces == 0.0)),
        'duplicateIndexedTrianglesIgnoringWinding': int(len(faces) - distinct_faces),
        'nonPositiveAreaThresholdApplied': False,
    }


def diagnose(stl_path):
    import numpy as np
    import trimesh

    stage(f'Reload unchanged ASCII STL with process=False: {stl_path.name}')
    before = sha256(stl_path.read_bytes())
    mesh = trimesh.load(stl_path, force='mesh', process=False)
    if not isinstance(mesh, trimesh.Trimesh):
        raise TypeError('STL did not reload as a mesh')
    raw = topology_metrics(mesh.vertices, mesh.faces)
    stage(f'Raw facets: {raw["triangles"]:,} triangles, {raw["boundaryEdges"]:,} boundaries, {raw["connectedComponents"]:,} components')
    # This is an analysis-only indexed view. No STL mutation or export follows.
    coordinates, inverse = np.unique(np.asarray(mesh.vertices), axis=0, return_inverse=True)
    exact = topology_metrics(coordinates, inverse[np.asarray(mesh.faces)])
    stage(f'Exact-coordinate view: {exact["vertices"]:,} vertices, {exact["boundaryEdges"]:,} boundaries, {exact["nonManifoldEdges"]:,} non-manifold edges, {exact["connectedComponents"]:,} components')
    after = sha256(stl_path.read_bytes())
    if before != after:
        raise RuntimeError('Diagnostic unexpectedly changed STL bytes')
    return {
        'stlSha256BeforeAndAfterDiagnostic': before,
        'stlBytesUnchanged': True,
        'rawUnmergedStlFacets': raw,
        'exactEqualCoordinateIndexing': exact,
        'exactIndexingDefinition': 'numpy.unique(axis=0) on parsed float64 coordinates; numerical equality only; no tolerance, rounding, displacement, healing, or repair; diagnostic-only in-memory view',
        'interpretation': 'Raw STL triangle-corner indices do not encode shared vertices. The exact-coordinate view distinguishes that representation artifact from residual topology. It does not establish that all geometric defects are explained or absent.',
        'notPerformed': ['self-intersection test', 'minimum-feature qualification', 'solid repair', 'normal/winding reorientation', 'volume meshing', 'FEA', 'physical correlation', 'database writes'],
        'status': 'regenerated_study_diagnostic_only_not_qualified_or_released',
    }


def reserve_root(path):
    raw = path.expanduser().absolute()
    if any(parent.is_symlink() for parent in (raw, *raw.parents)):
        raise RuntimeError('Output root or an ancestor is a symlink')
    root = raw.resolve()
    allowed = ALLOWED_ROOT.resolve()
    if root != allowed and allowed not in root.parents:
        raise RuntimeError(f'Output root must be {ALLOWED_ROOT} or its descendant')
    if root.exists():
        if not root.is_dir() or any(root.iterdir()):
            raise RuntimeError(f'Refusing existing nonempty/non-directory output root: {root}')
    else:
        root.mkdir(parents=True, exist_ok=False)
    return root


def generate(root):
    import numpy as np  # Dependency availability is checked before generation.
    import trimesh

    started = now()
    original_before = original_path_state()
    stage('Start guarded historical study regeneration; no main(), FEA, database writes, or Git commits')
    provenance = root / 'provenance'
    provenance.mkdir(exist_ok=False)
    driver = Path(__file__).resolve()
    write_bytes(provenance / driver.name, driver.read_bytes())
    head = git('rev-parse', 'HEAD').decode().strip()
    work_order_source = git('show', f'{head}:{WORK_ORDER_PATH}')
    work_order = json.loads(work_order_source)
    recorded = work_order['candidateRevision']['stlSha256']
    if recorded != RECORDED_V02_DIGEST:
        raise RuntimeError('Current Git-controlled work-order digest differs from pinned expected digest')
    write_bytes(provenance / 'controlled-geometry-work-order-20261019.json', work_order_source)
    work_order_evidence = {
        'commit': head, 'path': WORK_ORDER_PATH,
        'blob': git('rev-parse', f'{head}:{WORK_ORDER_PATH}').decode().strip(),
        'sha256': sha256(work_order_source), 'candidateStlSha256': recorded,
        'trustScope': 'Git-controlled work-order digest; not an externally signed or independently authenticated trust anchor',
    }
    installed = sorted(({'name': d.metadata['Name'], 'version': d.version} for d in importlib.metadata.distributions()), key=lambda x: x['name'].lower())
    environment = {
        'python': sys.version, 'pythonExecutable': sys.executable,
        'pythonImplementation': platform.python_implementation(), 'platform': platform.platform(),
        'requiredDependencyVersions': {name: importlib.metadata.version(name) for name in DEPENDENCIES},
        'allInstalledDistributions': installed,
        'workingDirectory': str(Path.cwd()), 'repository': str(REPO), 'repositoryHead': head,
        'gitStatusBefore': git('status', '--short').decode(),
    }
    write_json(provenance / 'environment.json', environment)
    write_bytes(provenance / 'pip-freeze.txt', subprocess.check_output([sys.executable, '-m', 'pip', 'freeze', '--all'], cwd=REPO))
    write_json(provenance / 'work-order-evidence.json', work_order_evidence)
    results = {}
    audits = {}
    for label, spec in SPECS.items():
        stage(f'{label}: verify pinned source commit/blob/hash and AST structure')
        source = git('show', f"{spec['commit']}:{spec['path']}")
        blob = git('rev-parse', f"{spec['commit']}:{spec['path']}").decode().strip()
        if blob != spec['blob']:
            raise RuntimeError(f'{label}: source blob differs from pinned audit')
        module, parameters, audit = audit_source(label, spec, source)
        out = root / label
        out.mkdir(exist_ok=False)
        geometry = out / 'geometry'
        geometry.mkdir(exist_ok=False)
        source_dir = out / 'source'
        source_dir.mkdir(exist_ok=False)
        write_bytes(source_dir / Path(spec['path']).name, source)
        write_json(source_dir / 'parameters.json', parameters)
        write_json(source_dir / 'ast-adaptation-log.json', audit)
        # Human-readable compiled subset is an audit artifact, not executed file.
        write_bytes(source_dir / 'retained-ast-audit.py.txt', (ast.unparse(module) + '\n').encode())
        stl = geometry / spec['filename']
        if stl.exists():
            raise RuntimeError('STL path already exists')
        namespace = {'__name__': f'_audited_historical_{label}', '__file__': str(source_dir / Path(spec['path']).name), 'OUT': out, 'STL': stl}
        exec(compile(module, f"{spec['commit']}:{spec['path']} (audited subset)", 'exec'), namespace)
        if 'main' in namespace or namespace['PARAMETERS'] != parameters:
            raise RuntimeError('Audited namespace invariant failed')
        stage(f'{label}: invoke historical {spec["entry"]}() with unchanged PARAMETERS')
        if label == 'v02':
            triangles = int(namespace['write_stl']())
            generation = {'historicalEntryInvoked': 'write_stl()', 'returnedTriangleCount': triangles, 'export': 'unchanged original ASCII writer including .7g formatting and original solid name'}
        else:
            mesh = namespace['generate_mesh']()
            stage(f'{label}: export original historic filename via original mesh.export(file_type="stl_ascii")')
            mesh.export(stl, file_type='stl_ascii')
            generation = {
                'historicalEntryInvoked': 'generate_mesh()',
                'returnedVertexCount': int(len(mesh.vertices)), 'returnedTriangleCount': int(len(mesh.faces)),
                'returnedSignedVolumeMm3': float(mesh.volume),
                'export': 'mesh.export(STL, file_type="stl_ascii"), as in original main; historic filename retained',
                'originalSourceMeshOperations': 'Trimesh(process=False); remove_unreferenced_vertices(), both unchanged inside generate_mesh()',
            }
        digest = sha256(stl.read_bytes())
        stage(f'{label}: STL bytes={stl.stat().st_size:,}, SHA-256={digest}')
        receipt = diagnose(stl)
        write_json(out / 'topology-diagnostic.json', receipt)
        match = digest == recorded if label == 'v02' else None
        if label == 'v02':
            claim = ('match to Git-controlled work-order digest' if match else 'MISMATCH to Git-controlled work-order digest')
        else:
            claim = 'regenerated study, not recovered historical bytes; no authoritative prior v03 STL hash is available'
        result = {
            'sourceCommit': spec['commit'], 'sourcePath': spec['path'], 'sourceBlob': blob, 'sourceSha256': sha256(source),
            'output': str(stl), 'bytes': stl.stat().st_size, 'sha256': digest,
            'generation': generation, 'orientationPolicy': 'retain original generation/export winding; no inversion, fix_normals, repair, or post-export changes',
            'provenanceConclusion': claim, 'matchesGitControlledWorkOrderDigest': match,
            'externallySignedTrustClaim': False,
            'topologyDiagnostic': str(out / 'topology-diagnostic.json'),
            'rawUnmergedStlFacets': receipt['rawUnmergedStlFacets'],
            'exactEqualCoordinateIndexing': receipt['exactEqualCoordinateIndexing'],
            'parametersPath': str(source_dir / 'parameters.json'),
        }
        if label == 'v03':
            result['historicalRawReceiptComparison'] = {
                'expectedRawBoundaryEdges': 1485024, 'expectedRawConnectedComponents': 495008,
                'boundaryCountMatches': receipt['rawUnmergedStlFacets']['boundaryEdges'] == 1485024,
                'componentCountMatches': receipt['rawUnmergedStlFacets']['connectedComponents'] == 495008,
                'interpretation': 'Comparison is to reported representation-level counts, not an authoritative prior STL hash.',
            }
        write_json(out / 'regeneration-receipt.json', result)
        results[label] = result
        audits[label] = audit
        stage(f'{label}: {claim}; signed volume preserved = {receipt["exactEqualCoordinateIndexing"]["signedVolumeMm3"]:.12g} mm^3')
    original_after = original_path_state()
    if original_after != original_before:
        raise RuntimeError('Original historical export path existence changed')
    write_json(provenance / 'original-historical-paths.json', {'before': original_before, 'after': original_after, 'unchanged': True})
    write_adaptation_markdown(root, audits, results, environment, work_order_evidence)
    overall = {
        'startedAt': started, 'completedAt': now(), 'outputRoot': str(root),
        'status': 'completed_historical_study_regeneration_no_engineering_release',
        'driverPath': str(driver), 'driverSha256': sha256(driver.read_bytes()),
        'workOrderEvidence': work_order_evidence, 'requiredDependencyVersions': environment['requiredDependencyVersions'],
        'results': results, 'originalHistoricalPathsUnchanged': True,
        'feaPerformed': False, 'databaseWritesPerformed': False, 'gitCommitCreated': False,
        'manufacturingRelease': False, 'engineeringQualification': False, 'externalRelease': False,
        'geometricDefectsAllExplained': False,
    }
    write_json(root / 'MANIFEST.json', overall)
    stage('Completed both full generations and diagnostic-only indexing; independent corrected validator remains required')
    return overall


def write_adaptation_markdown(root, audits, results, environment, evidence):
    lines = [
        '# Historical regeneration: exact adaptation and evidence', '',
        'These are internal-only regenerated studies, not authoritative production CAD. No historical generator file was edited or executed as a module. No FEA, database writes, repairs, reorientation, original export-path creation, or Git commits were performed.', '',
        '## Execution policy', '',
        'The driver reads immutable Git objects, verifies their pinned commit/blob/SHA-256 identities, parses AST without executing source, retains only audited imports, non-main function definitions, and the literal PARAMETERS assignment, and compiles that subset in an isolated namespace. Every other accepted top-level node is explicitly omitted and logged; unknown structure fails closed. Fixed path assignments, main definitions, __main__ guards, and v03 import-time mkdir are suppressed.', '',
        'Only OUT and STL are injected as path globals; both point beneath exclusive new v02/v03 output directories. v02 write_stl() invokes its original field/interpolation/tetrahedron helpers. v03 generate_mesh() invokes the original marching-cubes implementation; its original remove_unreferenced_vertices() is retained. All other retained source functions remain uncalled. v03 is exported once with the original historic filename and mesh.export(..., file_type="stl_ascii"). Original import modules are retained but unused imports are not exercised by legacy main. Original source snapshots and exact per-node adaptation logs are included.', '',
        'The root refuses nonempty directories; study subdirectories must not already exist. Symlinked output ancestors are refused. The original sources and parameters are copied verbatim/by-value to source artifacts; original source snapshots retain exact bytes. No numerical parameter, face ordering, winding, or export format is changed. There is no positive-orientation adjustment: only the orientation produced by the original audited source is retained. Signed volume is reported even if negative.', '',
        '## Provenance and digest scope', '',
        f'v02 comparison record: `{evidence["commit"]}:{evidence["path"]}`, blob `{evidence["blob"]}`, record SHA-256 `{evidence["sha256"]}`.', '',
        'A matching v02 digest means **match to Git-controlled work-order digest**. This is not an externally signed trust claim. v03 has no authoritative prior STL hash and remains a **regenerated study, not recovered historical bytes**.', '',
        '## Dependencies', '',
        f'Python executable: `{environment["pythonExecutable"]}`. Python: `{environment["python"].replace(chr(10), " ")}`.', '',
    ]
    for name, version in environment['requiredDependencyVersions'].items():
        lines.append(f'- `{name}=={version}`')
    lines += ['', 'Exact full installed distribution inventory, pip freeze, platform, and repository status are in `provenance/`.', '', '## Study results', '']
    for label, result in results.items():
        lines += [f'### {label}', '', f'- Source: `{result["sourceCommit"]}:{result["sourcePath"]}`', f'- Git blob: `{result["sourceBlob"]}`', f'- Source SHA-256: `{result["sourceSha256"]}`', f'- STL: `{result["output"]}`', f'- STL size: {result["bytes"]:,} bytes', f'- STL SHA-256: `{result["sha256"]}`', f'- Conclusion: {result["provenanceConclusion"]}', '', '| Measurement | Raw unmerged STL facets | Exact equal-coordinate indexing |', '|---|---:|---:|']
        for key in ('vertices', 'triangles', 'boundaryEdges', 'nonManifoldEdges', 'connectedComponents', 'eulerNumber', 'watertight', 'windingConsistent', 'isVolume', 'signedVolumeMm3', 'surfaceAreaMm2', 'zeroAreaTrianglesExact', 'duplicateIndexedTrianglesIgnoringWinding'):
            lines.append(f'| {key} | {result["rawUnmergedStlFacets"][key]} | {result["exactEqualCoordinateIndexing"][key]} |')
        lines += ['', 'Exact coordinate indexing is diagnostic-only on parsed float64 coordinates: no tolerance, rounding, displacement, healing, or re-export. STL SHA-256 is checked unchanged before and after diagnostics.', '']
    lines += ['## Limits', '', 'Raw facet indices alone are not a reliable connectivity receipt for STL. The exact-coordinate comparison separates that representation effect from remaining topology; it does **not** explain all geometric defects, establish self-intersection freedom, qualify minimum feature size, validate material/process assumptions, or authorize manufacturing or performance claims. The independent corrected topology validator remains required. No FEA or physical correlation was run.', '', '## Exact AST adaptation log', '']
    for label, audit in audits.items():
        lines += [f'### {label} top-level nodes', '', '| Original lines | Node | Action | Reason |', '|---|---|---|---|']
        for node in audit:
            lines.append(f'| {node["startLine"]}–{node["endLine"]} | {node["node"]} | {node["disposition"]} | {node["reason"]} |')
        lines += ['', f'Full original node text is retained in `{label}/source/ast-adaptation-log.json`; the human-readable retained subset is `{label}/source/retained-ast-audit.py.txt` and was not executed as a standalone historical file.', '']
    with (root / 'ADAPTATION-AND-RESULTS.md').open('x', encoding='utf-8', newline='\n') as handle:
        handle.write('\n'.join(lines) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-root', type=Path, default=ALLOWED_ROOT)
    args = parser.parse_args()
    expected_python = REPO / '.venv-engineering' / 'bin' / 'python'
    if Path(sys.prefix).resolve() != (REPO / '.venv-engineering').resolve():
        raise RuntimeError(f'Use exact engineering venv: {expected_python}')
    root = reserve_root(args.output_root)
    try:
        with (root / 'run.log').open('x', encoding='utf-8', newline='\n') as logfile:
            with contextlib.redirect_stdout(Tee(sys.stdout, logfile)), contextlib.redirect_stderr(Tee(sys.stderr, logfile)):
                try:
                    result = generate(root)
                except BaseException:
                    traceback.print_exc()
                    raise
        # The completed log and manifest are included; sums file cannot hash itself.
        members = sorted(p for p in root.rglob('*') if p.is_file())
        with (root / 'SHA256SUMS.txt').open('x', encoding='utf-8', newline='\n') as sums:
            for path in members:
                sums.write(f'{sha256(path.read_bytes())}  {path.relative_to(root)}\n')
        print(json.dumps({'status': result['status'], 'outputRoot': str(root), 'manifest': str(root / 'MANIFEST.json'), 'checksums': str(root / 'SHA256SUMS.txt')}, indent=2), flush=True)
        return 0
    except BaseException:
        if not (root / 'FAILED.json').exists():
            write_json(root / 'FAILED.json', {'failedAt': now(), 'status': 'failed_partial_artifacts_retained_do_not_reuse_nonempty_output_root'})
        raise


if __name__ == '__main__':
    raise SystemExit(main())
