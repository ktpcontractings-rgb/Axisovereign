#!/usr/bin/env python3
"""Internal continuous-field refinement; never repairs r2 or grants a gate."""
from __future__ import annotations
import argparse
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
from datetime import datetime, timezone

import numpy as np
import trimesh
import manifold3d
from scipy import ndimage, sparse
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

BASE = Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2')
OUT = Path('/home/ubuntu/exports/axi-g2-closure-20261202/refinement')
ENVELOPE = np.array([50., 50., 25.])
EXPECTED = 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe'
SAMPLES = 2048


def sha(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def dump(path, value):
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + '\n')


def field(points):
    q = np.asarray(points, dtype=np.float64) * (2 * np.pi / 10.)
    s, c = np.sin(q), np.cos(q)
    return s[:, 0]*c[:, 1] + s[:, 1]*c[:, 2] + s[:, 2]*c[:, 0]


def gradient(points):
    q = np.asarray(points, dtype=np.float64) * (2*np.pi/10.)
    s, c = np.sin(q), np.cos(q)
    return (2*np.pi/10.) * np.column_stack((c[:, 0]*c[:, 1]-s[:, 2]*s[:, 0],
        c[:, 1]*c[:, 2]-s[:, 0]*s[:, 1], c[:, 2]*c[:, 0]-s[:, 1]*s[:, 2]))


def indexed(mesh):
    v, inverse = np.unique(mesh.triangles.reshape(-1, 3), axis=0, return_inverse=True)
    return trimesh.Trimesh(v, inverse.reshape(-1, 3), process=False)


def load(path):
    return indexed(trimesh.load(path, force='mesh', process=False))


def cap_masks(mesh):
    triangles = mesh.triangles
    return [np.all(np.abs(triangles[:, :, axis]-value) <= 1e-7, axis=1)
            for axis in range(3) for value in (0., ENVELOPE[axis])]


def metrics(mesh):
    counts = np.bincount(mesh.edges_unique_inverse)
    adj = mesh.face_adjacency
    graph = sparse.coo_matrix((np.ones(len(adj), dtype=np.int8), (adj[:,0], adj[:,1])),
                             shape=(len(mesh.faces), len(mesh.faces)))
    n, labels = connected_components(graph, directed=False)
    areas = mesh.area_faces
    cap = []
    for index, mask in enumerate(cap_masks(mesh)):
        cap.append({'plane': 'xyz'[index//2] + ('min' if index%2 == 0 else 'max'),
                    'triangles': int(mask.sum()), 'areaMm2': float(areas[mask].sum())})
    record = {'triangles': len(mesh.faces), 'vertices': len(mesh.vertices),
       'boundaryEdges': int(np.sum(counts == 1)), 'nonManifoldEdges': int(np.sum(counts > 2)),
       'edgeConnectedSurfaceComponents': int(n), 'surfaceComponentFaceCounts': sorted(np.bincount(labels).tolist(), reverse=True),
       'watertight': bool(mesh.is_watertight), 'windingConsistent': bool(mesh.is_winding_consistent),
       'zeroOrNearZeroAreaTriangles': int(np.sum(areas <= 1e-14)), 'eulerNumber': int(mesh.euler_number),
       'boundsMm': mesh.bounds.tolist(), 'areaMm2': float(mesh.area), 'signedVolumeDiagnosticMm3': float(mesh.volume),
       'caps': cap, 'selfIntersections': 'UNKNOWN; full traversal not performed', 'volumeValidated': False}
    record['structurallyConsistent'] = bool(record['watertight'] and record['windingConsistent'] and
       record['nonManifoldEdges'] == 0 and record['zeroOrNearZeroAreaTriangles'] == 0 and
       record['signedVolumeDiagnosticMm3'] > 0 and
       np.max(np.abs(mesh.bounds - np.array([np.zeros(3), ENVELOPE]))) <= 1e-6 and
       all(x['triangles'] > 0 for x in cap))
    return record


def samples(mesh, count=SAMPLES, lateral=False):
    eligible = np.ones(len(mesh.faces), dtype=bool)
    if lateral:
        eligible &= ~np.logical_or.reduce(cap_masks(mesh))
    ids = np.flatnonzero(eligible)
    cdf = np.cumsum(mesh.area_faces[ids])
    if not len(ids) or cdf[-1] <= 0:
        raise ValueError('No eligible surface')
    selected = ids[np.searchsorted(cdf, ((np.arange(count)+.5)/count)*cdf[-1])]
    # Fixed irrational rotations, no PRNG; stratified triangle areas and interior barycentrics.
    k = np.arange(count, dtype=np.float64)+1
    u = np.mod(k*((np.sqrt(5)-1)/2), 1); v = np.mod(k*(np.sqrt(2)-1), 1)
    r = np.sqrt(u)
    weights = np.column_stack((1-r, r*(1-v), r*v))
    return np.einsum('ij,ijk->ik', weights, mesh.triangles[selected])


def stats(values):
    a = np.asarray(values)
    return {'count': len(a), 'mean': float(a.mean()), 'rms': float(np.sqrt(np.mean(a*a))),
            'p50': float(np.quantile(a,.5)), 'p95': float(np.quantile(a,.95)), 'max': float(a.max())}


def residuals(mesh):
    p = samples(mesh, lateral=True)
    residual = np.abs(np.abs(field(p))-.35)
    norm = np.linalg.norm(gradient(p), axis=1)
    return {'nonCapAreaStratifiedSamples': SAMPLES,
       'absoluteFieldResidualDimensionless': stats(residual),
       'firstOrderNormalErrorProxyMm': stats(residual[norm > 1e-10]/norm[norm > 1e-10]),
       'excludedNearStationaryGradientSamples': int(np.sum(norm <= 1e-10)),
       'minimumSampledGradientPerMm': float(norm.min()),
       'interpretation': 'Analytic source-field fidelity; first-order proxy is not exact distance or wall thickness.'}


class TriangleDistance:
    """Exact closest triangles for queried points, not a global surface-distance proof.

    Seed with nearest centroid triangle. Any better triangle has centroid within
    seed_distance + maximum triangle vertex-to-centroid radius. Query all such
    centroids and evaluate true point-to-triangle distances. No k-nearest truncation.
    """
    def __init__(self, mesh):
        self.triangles = mesh.triangles
        centers = self.triangles.mean(axis=1)
        self.radius = float(np.linalg.norm(self.triangles-centers[:,None,:], axis=2).max())
        self.tree = cKDTree(centers)

    def __call__(self, points):
        _, initial = self.tree.query(points)
        near = trimesh.triangles.closest_point(self.triangles[initial], points)
        upper = np.linalg.norm(near-points, axis=1)
        lists = self.tree.query_ball_point(points, upper+self.radius+1e-10)
        result = []
        for p, indices in zip(points, lists):
            tri = self.triangles[indices]
            closest = trimesh.triangles.closest_point(tri, np.broadcast_to(p, (len(tri),3)))
            result.append(np.linalg.norm(closest-p, axis=1).min())
        return np.asarray(result)


def snapshot():
    checks = []
    for line in (BASE/'SHA256SUMS.txt').read_text().splitlines():
        expected, relative = line.split('  ', 1)
        actual = sha(BASE/relative)
        checks.append({'path': relative, 'sha256': actual, 'expectedSha256': expected, 'matches': actual == expected})
    if not all(x['matches'] for x in checks):
        raise RuntimeError('r2 integrity mismatch')
    manifest = json.loads((BASE/'MANIFEST.json').read_text())
    artifact = BASE/manifest['artifacts']['stl']['path']
    if sha(artifact) != EXPECTED:
        raise RuntimeError('Unexpected baseline final STL')
    return {'checkedFiles': checks, 'checksumListSha256': sha(BASE/'SHA256SUMS.txt'), 'allMatch': True}, artifact


def grid(step):
    axes = [np.arange(-2*step, size+2.5*step, step, dtype=np.float64) for size in ENVELOPE]
    trig = [(np.sin(x*2*np.pi/10.), np.cos(x*2*np.pi/10.)) for x in axes]
    sx,cx = trig[0]; sy,cy = trig[1]; sz,cz = trig[2]
    values = np.empty(tuple(len(x) for x in axes), dtype=np.float32)
    for i in range(len(axes[0])):
        values[i] = np.abs(sx[i]*cy[:,None] + sy[:,None]*cz[None,:] + sz[None,:]*cx[i])-.35
    inside = values[2:-2,2:-2,2:-2] <= 0
    labels, count = ndimage.label(inside, structure=ndimage.generate_binary_structure(3,1))
    sizes = np.bincount(labels.ravel())[1:]
    connectivity = {'gridShape': list(values.shape), 'insideGridShape': list(inside.shape),
        'sampledSolidComponents6Neighbor': int(count), 'sampleComponentCountsDescending': sorted(sizes.tolist(), reverse=True),
        'sampledSolidCount': int(inside.sum()), 'diagnosticOnlyNoSampleComponentCensoring': True}
    del labels, inside
    for axis in range(3):
        sl = [slice(None)]*3; sl[axis] = 0; values[tuple(sl)] = 2.
        sl[axis] = -1; values[tuple(sl)] = 2.
    return values, connectivity


def as_mesh(solid):
    raw = solid.to_mesh64()
    return trimesh.Trimesh(np.asarray(raw.vert_properties)[:,:3], np.asarray(raw.tri_verts), process=False)


def worker(step, out):
    started = time.monotonic(); out.mkdir(parents=True, exist_ok=False)
    timing = {}
    def mark(name):
        timing[name] = time.monotonic()-started
        print(f'{step:g} mm {name}: {timing[name]:.2f}s', flush=True)
    values, connectivity = grid(step); mark('sampled')
    vertices, faces, _, _ = marching_cubes(values, level=0., spacing=(step,)*3, allow_degenerate=False)
    del values
    vertices = vertices.astype(np.float64)-2*step
    precursor = trimesh.Trimesh(vertices, faces, process=False)
    signed = float(precursor.volume)
    if signed < 0:
        faces = np.fliplr(faces)
    mark('extracted')
    solid = manifold3d.Manifold(manifold3d.Mesh64(vertices, faces.astype(np.uint64)))
    if solid.status() != manifold3d.Error.NoError:
        raise ValueError(f'Invalid extracted Manifold: {solid.status()}')
    del vertices, faces, precursor
    box = manifold3d.Manifold.cube(ENVELOPE.tolist())
    clipped = solid ^ box
    if clipped.status() != manifold3d.Error.NoError or clipped.num_tri() == 0:
        raise ValueError('Empty or invalid exact envelope intersection')
    del solid
    pieces = clipped.decompose()
    candidates = []
    for component in pieces:
        v = component.volume()
        if v <= 0:
            raise ValueError('Nonpositive decomposed solid')
        candidates.append((v, component.bounding_box(), component))
    # bounding-box then exact vertex lexicographic tie break, independent of decompose order.
    def tie(item):
        raw = item[2].to_mesh64(); v = np.asarray(raw.vert_properties)[:,:3]
        return tuple(v[np.lexsort((v[:,2],v[:,1],v[:,0]))[0]])
    largest = max(x[0] for x in candidates)
    tied = [x for x in candidates if x[0] == largest]
    selected = min(tied, key=tie)[2]
    connectivity.update({'closedSolidComponentsAfterClip': len(candidates),
        'componentVolumesMm3Descending': sorted([x[0] for x in candidates], reverse=True),
        'removedClosedSolidComponents': len(candidates)-1,
        'removedSignedVolumeDiagnosticMm3': float(sum(x[0] for x in candidates)-selected.volume()),
        'retentionRule': 'largest positive closed-solid volume, ties by first lexicographic vertex; NOT r2 sampled-solid rule',
        'bridgesAdded': 0, 'voidFillOperations': 0})
    before = {'faces': selected.num_tri(), 'volumeMm3': selected.volume()}
    reduced = selected.simplify(1e-7)
    if reduced.status() != manifold3d.Error.NoError:
        raise ValueError('Simplification invalid')
    mark('clipped_retained_simplified')
    mesh = as_mesh(reduced)
    artifact = out/'continuous-absF-035.stl'; mesh.export(artifact, file_type='stl')
    del mesh, selected, reduced, clipped, pieces, candidates
    mesh = load(artifact); m = metrics(mesh); mark('exported_reloaded_measured')
    record = {'revision': f'continuous-absF-035-h{step:g}mm-20261202', 'stepMm': step,
       'representationChangeFromR2': True, 'path': str(artifact), 'sha256': sha(artifact), 'bytes': artifact.stat().st_size,
       'fieldSampling': 'float64 analytic evaluation, float32 scalar storage, marching cubes g=abs(F)-0.35 at 0',
       'closure': 'outer shell positive two steps beyond envelope, then exact Manifold intersection',
       'connectivity': connectivity, 'metrics': m, 'residuals': residuals(mesh),
       'orientation': {'precursorSignedVolumeMm3': signed, 'globalWindingReversed': signed < 0},
       'simplification': {'toleranceMm': 1e-7, 'preFaces': before['faces'], 'preVolumeMm3': before['volumeMm3'],
          'postExportVolumeDeltaMm3': m['signedVolumeDiagnosticMm3']-before['volumeMm3']},
       'timingCumulativeSeconds': timing, 'runtimeSeconds': time.monotonic()-started,
       'g2Approved': False, 'g3Authorized': False, 'feaRun': False, 'minimumFeatureValidated': False,
       'status': 'STRUCTURALLY_CONSISTENT_STUDY_NOT_QUALIFIED' if m['structurallyConsistent'] else 'INCONSISTENT_DO_NOT_USE'}
    dump(out/'RESULT.json', record)
    if not m['structurallyConsistent']:
        raise ValueError('Fail closed: exported mesh inconsistent; artifact retained only as failed evidence')


def compare(a, b):
    start = time.monotonic()
    ma, mb = load(a['path']), load(b['path'])
    pa, pb = samples(ma), samples(mb)
    da = TriangleDistance(mb)(pa)
    del mb
    db = TriangleDistance(ma)(pb)
    return {'from': a['revision'], 'to': b['revision'], 'samplesPerDirection': SAMPLES,
       'fromToMm': stats(da), 'toFromMm': stats(db), 'pooledSampleMaximumMm': float(max(da.max(), db.max())),
       'runtimeSeconds': time.monotonic()-start,
       'method': 'deterministic area-stratified all-surface points; nearest true target triangles via exhaustive centroid-radius candidate bound',
       'hausdorffProof': False, 'qualification': False}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--worker-step', type=float); p.add_argument('--worker-out', type=Path)
    p.add_argument('--out', type=Path, default=OUT); p.add_argument('--budget-seconds', type=float, default=470.)
    args = p.parse_args()
    if args.worker_step:
        worker(args.worker_step, args.worker_out); return
    out = args.out; out.mkdir(parents=True, exist_ok=True)
    if not (out/'PREDECLARATION.md').exists():
        raise ValueError('Predeclaration required before computation')
    if (out/'SUMMARY.json').exists():
        raise FileExistsError('Do not overwrite completed evidence')
    start = time.monotonic()
    integrity_before, baseline = snapshot()
    dump(out/'r2-integrity-before.json', integrity_before)
    source = {'scriptSha256': sha(__file__), 'testsSha256': sha(Path(__file__).with_name('test_v04_geometry_refinement.py')),
              'predeclarationSha256': sha(out/'PREDECLARATION.md'), 'python': sys.version,
              'packages': {x: importlib.metadata.version(x) for x in ['numpy','scipy','trimesh','scikit-image','manifold3d']},
              'repositoryHeadAtStart': subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip()}
    dump(out/'SOURCE.json', source)
    mb = load(baseline)
    base = {'revision': BASE.name, 'path': str(baseline), 'sha256': sha(baseline), 'stepMm': .5,
            'representation': 'historical binary occupancy, unchanged', 'metrics': metrics(mb), 'residuals': residuals(mb)}
    del mb
    dump(out/'BASELINE.json', base)
    records, failures = [], []
    for step in (.5,.25,.125):
        remaining = args.budget_seconds-(time.monotonic()-start)
        if remaining < 75:
            failures.append({'stepMm': step, 'status': 'NOT_EXECUTED_TIME_BUDGET', 'remainingSeconds': remaining}); continue
        dest = out/f'continuous-h{step:g}mm'
        try:
            with (out/f'run-h{step:g}.log').open('w') as log:
                # Preserve at least 45 seconds for comparisons and evidence finalization.
                subprocess.run([sys.executable, __file__, '--worker-step', str(step), '--worker-out', str(dest)],
                               stdout=log, stderr=subprocess.STDOUT, check=True, timeout=max(1, remaining-45),
                               env={**os.environ, 'PYTHONDONTWRITEBYTECODE':'1'})
            record = json.loads((dest/'RESULT.json').read_text()); records.append(record)
            print(f'Completed {step} mm: {record["runtimeSeconds"]:.1f}s', flush=True)
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as exc:
            failures.append({'stepMm': step, 'status': 'FAILED_OR_BUDGET_STOPPED', 'reason': str(exc),
                             'partialArtifactsNotQualified': True})
    comparisons = []
    for a,b in [(base,r) for r in records] + list(zip(records[:-1],records[1:])):
        if time.monotonic()-start > args.budget_seconds-5:
            failures.append({'comparison': [a['revision'],b['revision']], 'status': 'NOT_EXECUTED_TIME_BUDGET'}); continue
        comparisons.append(compare(a,b))
        dump(out/'COMPARISONS.json', comparisons)
        print(f'Compared {a["revision"]} -> {b["revision"]}', flush=True)
    integrity_after,_ = snapshot(); dump(out/'r2-integrity-after.json', integrity_after)
    result = {'createdAtUtc': datetime.now(timezone.utc).isoformat(), 'baseline': base, 'studies': records,
       'comparisons': comparisons, 'failuresOrOmissions': failures, 'runtimeSeconds': time.monotonic()-start,
       'r2IntegrityPreserved': integrity_before == integrity_after, 'g2Approved': False, 'g3Authorized': False,
       'feaRun': False, 'selfIntersections': 'UNKNOWN', 'minimumFeatureValidated': False,
       'limit': 'No full self-intersection traversal; sampling is not Hausdorff proof; no wall thickness measured; representation and retention rule changed.'}
    dump(out/'SUMMARY.json', result)
    lines = ['# Continuous-field refinement evidence', '',
       'Internal study only. **Not repaired r2; no G2/G3 approval or FEA.**', '',
       '| Representation | Grid mm | Faces | Area mm² | Signed volume diagnostic mm³ | Residual RMS | Residual max |',
       '|---|---:|---:|---:|---:|---:|---:|']
    for r in [base]+records:
        m = r['metrics']; d = r['residuals']['absoluteFieldResidualDimensionless']
        lines.append(f'| {r["revision"]} | {r["stepMm"]} | {m["triangles"]} | {m["areaMm2"]:.6f} | {m["signedVolumeDiagnosticMm3"]:.6f} | {d["rms"]:.8f} | {d["max"]:.8f} |')
    lines += ['', '## Bounded mesh-to-mesh comparisons', '',
      '| From | To | Forward RMS mm | Reverse RMS mm | Sample max mm |', '|---|---|---:|---:|---:|']
    for c in comparisons:
        lines.append(f'| {c["from"]} | {c["to"]} | {c["fromToMm"]["rms"]:.7f} | {c["toFromMm"]["rms"]:.7f} | {c["pooledSampleMaximumMm"]:.7f} |')
    lines += ['', f'Runtime: {result["runtimeSeconds"]:.2f} seconds. r2 integrity preserved: {result["r2IntegrityPreserved"]}.',
      '', 'Each distance direction uses 2048 deterministic area-stratified surface points and true nearest target triangle distances. Sample maxima are **not** Hausdorff bounds. Residuals exclude exact plane caps; all-surface distances include caps.',
      '', 'Continuous-field extraction and largest closed-solid volume retention are explicit representation/selection changes from r2 binary sampling. Grid spacing is not wall thickness. No arbitrary acceptance threshold is assigned. Full self-intersections remain UNKNOWN; oriented volume is diagnostic, not certified physical volume.',
      '', 'See SUMMARY.json, each study RESULT.json, PREDECLARATION.md, source hashes, before/after baseline integrity records, logs, and SHA256SUMS.txt for exact provenance and omissions.',
      '', '## Failures or omissions', '', '```json', json.dumps(failures, indent=2), '```']
    (out/'REPORT.md').write_text('\n'.join(lines)+'\n')
    files = sorted(x for x in out.rglob('*') if x.is_file() and x.name != 'SHA256SUMS.txt')
    (out/'SHA256SUMS.txt').write_text(''.join(f'{sha(x)}  {x.relative_to(out)}\n' for x in files))
    print(json.dumps({'runtimeSeconds': result['runtimeSeconds'], 'studies': len(records), 'failures': failures}), flush=True)


if __name__ == '__main__':
    main()
