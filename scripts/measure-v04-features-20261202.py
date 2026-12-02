#!/usr/bin/env python3
"""Read-only local material chord diagnostics; NOT minimum thickness or acceptance.

Floating-point analytic ray/triangle intersection accelerated by triangle AABB
Rtree. No voxel/SDF approximation, geometry processing, normal repair or export.
Face IDs are zero-based binary-STL triangle order (process=False).
"""
from __future__ import annotations
import argparse
import csv
import hashlib
import importlib.metadata
import json
import platform
import sys
import time
from pathlib import Path
import numpy as np
import trimesh

ROOT = Path(__file__).resolve().parents[1]
STUDY = Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2')
DEFAULT_INPUT = STUDY / 'geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl'
EXPECTED_SHA = 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe'
OUTPUT = Path('/home/ubuntu/exports/axi-g2-review-20261202/feature-metrology')
STATUS = {0: 'valid_first_material_exit', 1: 'no_intersection', 2: 'near_origin_ambiguous',
          3: 'first_event_grazing', 4: 'first_event_entry_or_mixed_orientation', 5: 'invalid_source_normal'}
CONTROLS = dict(originEpsilonMm=1e-7, eventMergeMm=1e-7, barycentricTolerance=1e-9,
                endpointEdgeBarycentricTolerance=1e-8, grazingCosine=1e-7,
                parallelCosine=1e-12, capPlaneToleranceMm=1e-7,
                initialSegmentMm=2.0, batchSize=512)


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def dump(path, obj):
    Path(path).write_text(json.dumps(obj, indent=2, allow_nan=False) + '\n')


def load_mesh(path):
    # STL normals in the file are not trusted: derive normals from ordered vertices.
    mesh = trimesh.load(path, force='mesh', process=False)
    # Exact coordinate indexing only for topology checks. Triangle order and
    # coordinates unchanged; no tolerance weld or face removal.
    tri = np.asarray(mesh.triangles).copy()
    vertices, inverse = np.unique(tri.reshape(-1, 3), axis=0, return_inverse=True)
    indexed = trimesh.Trimesh(vertices=vertices, faces=inverse.reshape(-1, 3), process=False)
    if not np.array_equal(indexed.triangles, tri):
        raise RuntimeError('Analysis indexing changed triangle coordinates or order')
    return indexed


def classify(mesh, envelope=None, tol=1e-7):
    classes = np.full(len(mesh.faces), 'lattice_noncap', dtype='U20')
    if envelope is not None:
        for axis, name in enumerate('xyz'):
            for value, side in ((0., 'min'), (float(envelope[axis]), 'max')):
                selected = np.all(np.abs(mesh.triangles[:, :, axis] - value) <= tol, axis=1)
                classes[selected] = 'cap_' + name + side
    return classes


def sample(mesh, face_ids=None, controls=None, progress=False):
    """First oriented crossing from each centroid along negative face normal.

    Intersection is evaluated from the unshifted centroid. The conceptual ray
    origin is epsilon inward; an intervening event <= epsilon is rejected,
    never skipped. The source triangle alone is excluded by face ID. A nearest
    distance cluster must contain only outward-facing hits. A grazing, entry,
    or mixed first event is a failure, NOT permission to choose a later exit.
    """
    c = dict(CONTROLS); c.update(controls or {})
    ids = np.arange(len(mesh.faces), dtype=np.int64) if face_ids is None else np.asarray(face_ids, dtype=np.int64)
    triangles = np.asarray(mesh.triangles)
    normals = np.asarray(mesh.face_normals)
    centroid = triangles[ids].mean(axis=1)
    source_n = normals[ids]
    direction = -source_n
    n = len(ids)
    result = dict(face_id=ids.copy(), source_xyz_mm=centroid.copy(), source_normal=source_n.copy(),
                  ray_origin_xyz_mm=centroid + c['originEpsilonMm'] * direction,
                  direction=direction.copy(), source_area_mm2=mesh.area_faces[ids].copy(),
                  status=np.full(n, 1, dtype=np.int8), chord_mm=np.full(n, np.nan),
                  first_event_distance_mm=np.full(n, np.nan), exit_face_id=np.full(n, -1, dtype=np.int64),
                  exit_xyz_mm=np.full((n, 3), np.nan), exit_normal=np.full((n, 3), np.nan),
                  exit_ray_dot=np.full(n, np.nan), source_exit_normal_dot=np.full(n, np.nan),
                  first_event_hit_count=np.zeros(n, dtype=np.int32),
                  endpoint_edge_or_vertex=np.zeros(n, dtype=bool),
                  source_self_hits_excluded=np.zeros(n, dtype=np.int32),
                  candidate_intersections_tested=np.zeros(n, dtype=np.int64))
    bad = (np.linalg.norm(source_n, axis=1) < .99) | (mesh.area_faces[ids] <= 0)
    result['status'][bad] = 5
    tree = mesh.triangles_tree
    max_length = float(np.linalg.norm(mesh.extents) * 1.01)
    eps = c['originEpsilonMm']; merge = c['eventMergeMm']
    started = time.monotonic()
    for batch_start in range(0, n, c['batchSize']):
        pending = np.arange(batch_start, min(n, batch_start + c['batchSize']))
        pending = pending[~bad[pending]]
        lower = 0.; upper = min(c['initialSegmentMm'], max_length)
        while len(pending):
            ray_list = []; tri_list = []
            for r in pending:
                a = centroid[r] + direction[r] * lower
                b = centroid[r] + direction[r] * upper
                bounds = np.r_[np.minimum(a, b) - merge, np.maximum(a, b) + merge]
                candidates = list(tree.intersection(bounds))
                result['candidate_intersections_tested'][r] += len(candidates)
                ray_list.extend([r] * len(candidates)); tri_list.extend(candidates)
            ri = np.asarray(ray_list, dtype=np.int64); ti = np.asarray(tri_list, dtype=np.int64)
            if len(ri):
                self_hit = ti == ids[ri]
                np.add.at(result['source_self_hits_excluded'], ri[self_hit], 1)
                ri = ri[~self_hit]; ti = ti[~self_hit]
                denom = np.einsum('ij,ij->i', normals[ti], direction[ri])
                nonparallel = np.abs(denom) > c['parallelCosine']
                ri = ri[nonparallel]; ti = ti[nonparallel]; denom = denom[nonparallel]
                distance = np.einsum('ij,ij->i', triangles[ti, 0] - centroid[ri], normals[ti]) / denom
                inside_segment = (distance >= max(0., lower - merge)) & (distance <= upper + merge)
                ri = ri[inside_segment]; ti = ti[inside_segment]
                denom = denom[inside_segment]; distance = distance[inside_segment]
                location = centroid[ri] + direction[ri] * distance[:, None]
                bary = trimesh.triangles.points_to_barycentric(triangles[ti], location)
                inside = np.all(bary >= -c['barycentricTolerance'], axis=1) & np.all(bary <= 1. + c['barycentricTolerance'], axis=1)
                ri = ri[inside]; ti = ti[inside]; distance = distance[inside]
                denom = denom[inside]; bary = bary[inside]; location = location[inside]
                order = np.lexsort((ti, distance, ri))
                ri = ri[order]; ti = ti[order]; distance = distance[order]
                denom = denom[order]; bary = bary[order]; location = location[order]
                if len(ri):
                    boundaries = np.r_[0, np.flatnonzero(np.diff(ri)) + 1, len(ri)]
                    resolved = []
                    for begin, end in zip(boundaries[:-1], boundaries[1:]):
                        r = int(ri[begin]); nearest = distance[begin]
                        cluster = np.arange(begin, end)[distance[begin:end] <= nearest + merge]
                        # Deterministic smallest face ID for geometrically tied hits.
                        chosen = cluster[np.argmin(ti[cluster])]
                        result['first_event_distance_mm'][r] = nearest
                        result['exit_face_id'][r] = ti[chosen]
                        result['exit_xyz_mm'][r] = location[chosen]
                        result['exit_normal'][r] = normals[ti[chosen]]
                        result['exit_ray_dot'][r] = denom[chosen]
                        result['source_exit_normal_dot'][r] = np.dot(source_n[r], normals[ti[chosen]])
                        result['first_event_hit_count'][r] = len(cluster)
                        result['endpoint_edge_or_vertex'][r] = np.any(bary[cluster] <= c['endpointEdgeBarycentricTolerance'])
                        if nearest <= eps:
                            status = 2
                        elif np.any(np.abs(denom[cluster]) <= c['grazingCosine']):
                            status = 3
                        elif np.any(denom[cluster] <= c['grazingCosine']):
                            status = 4
                        else:
                            status = 0
                            result['chord_mm'][r] = nearest
                        result['status'][r] = status
                        resolved.append(r)
                    pending = pending[~np.isin(pending, resolved)]
            if upper >= max_length:
                break
            lower = upper; upper = min(max_length, upper * 2.)
        if progress and ((batch_start // c['batchSize']) % 8 == 0 or batch_start + c['batchSize'] >= n):
            done = min(n, batch_start + c['batchSize'])
            print(f'Normal-ray metrology: {done}/{n} faces; {time.monotonic()-started:.1f}s', flush=True)
    return result


def weighted_quantile(values, weights, q):
    order = np.argsort(values, kind='stable')
    v = values[order]; w = weights[order]
    return v[np.searchsorted(np.cumsum(w), np.asarray(q) * w.sum(), side='left').clip(0, len(v)-1)]


def distribution(result, selected):
    valid = selected & (result['status'] == 0)
    v = result['chord_mm'][valid]; areas = result['source_area_mm2'][valid]
    percentiles = [0, .1, 1, 5, 10, 25, 50, 75, 90, 95, 99, 99.9, 100]
    record = dict(sampleCount=int(selected.sum()), validCount=int(valid.sum()),
                  sampleSourceAreaMm2=float(result['source_area_mm2'][selected].sum()),
                  validSourceAreaMm2=float(areas.sum()),
                  statusCounts={name: int(np.count_nonzero(selected & (result['status'] == code))) for code, name in STATUS.items()},
                  validEndpointEdgeOrVertexCount=int(np.count_nonzero(valid & result['endpoint_edge_or_vertex'])))
    if len(v):
        record.update(minNormalChordMm=float(v.min()), maxNormalChordMm=float(v.max()), meanNormalChordMm=float(v.mean()),
                      areaWeightedMeanNormalChordMm=float(np.average(v, weights=areas)),
                      percentilesMm={str(p): float(x) for p, x in zip(percentiles, np.percentile(v, percentiles))},
                      sourceAreaWeightedEmpiricalPercentilesMm={str(p): float(x) for p, x in zip(percentiles, weighted_quantile(v, areas, np.array(percentiles)/100))},
                      diagnosticBelowHistorical005MmCount=int(np.count_nonzero(v < .05)),
                      diagnosticBelowHistorical005MmSourceAreaMm2=float(areas[v < .05].sum()))
    return record


def plain(value):
    a = np.asarray(value)
    if a.ndim:
        return [plain(x) for x in a]
    v = a.item()
    return None if isinstance(v, float) and not np.isfinite(v) else v


def witness(result, i, classes):
    obj = {k: plain(v[i]) for k, v in result.items()}
    obj['source_class'] = str(classes[result['face_id'][i]])
    e = int(result['exit_face_id'][i]); obj['exit_class'] = str(classes[e]) if e >= 0 else None
    obj['status_name'] = STATUS[int(result['status'][i])]
    return obj


def save_raw(out, result, classes, stem='actual-study-samples'):
    values = dict(result)
    values['source_class'] = classes[result['face_id']]
    values['exit_class'] = np.array([classes[i] if i >= 0 else 'none' for i in result['exit_face_id']])
    values['status_name'] = np.array([STATUS[int(i)] for i in result['status']])
    np.savez_compressed(out / (stem + '.npz'), **values)
    headers = []; columns = []
    for key, arr in values.items():
        arr = np.asarray(arr)
        if arr.ndim == 1:
            headers.append(key); columns.append(arr)
        else:
            for j in range(arr.shape[1]):
                headers.append(key + '_' + 'xyz'[j]); columns.append(arr[:, j])
    with (out / (stem + '.csv')).open('w', newline='') as f:
        writer = csv.writer(f); writer.writerow(headers); writer.writerows(zip(*columns))


def run(args):
    start = time.monotonic(); out = args.out_dir.resolve()
    if out != OUTPUT:
        raise ValueError('Outputs restricted to ' + str(OUTPUT))
    out.mkdir(parents=True, exist_ok=True)
    input_path = args.input.resolve()
    if input_path != DEFAULT_INPUT:
        raise ValueError('Production execution restricted to actual specified study STL')
    before = sha(input_path)
    if before != EXPECTED_SHA:
        raise ValueError('Input SHA mismatch; no metrology performed')
    param_path = STUDY / 'source/parameters.json'
    params_before = sha(param_path); params = json.loads(param_path.read_text())
    criteria_path = ROOT / 'engineering/mesh-acceptance-v1.json'
    criteria_before = sha(criteria_path)
    mesh = load_mesh(input_path)
    preflight = dict(faces=len(mesh.faces), verticesExactlyIndexed=len(mesh.vertices),
                     watertight=bool(mesh.is_watertight), windingConsistent=bool(mesh.is_winding_consistent),
                     signedVolumeMm3=float(mesh.volume), zeroAreaFaces=int(np.count_nonzero(mesh.area_faces <= 0)),
                     boundsMm=mesh.bounds.tolist(), surfaceAreaMm2=float(mesh.area),
                     storedStlNormalsUsed=False, triangleCoordinatesAndOrderPreserved=True)
    if not (preflight['watertight'] and preflight['windingConsistent'] and preflight['signedVolumeMm3'] > 0 and preflight['zeroAreaFaces'] == 0):
        raise RuntimeError('Oriented closed-solid diagnostic prerequisites failed; no repair attempted')
    classes = classify(mesh, params['envelopeMm'], CONTROLS['capPlaneToleranceMm'])
    print(f'Input verified {before}; {len(mesh.faces)} face centroids; material is sheet-like gyroid band', flush=True)
    result = sample(mesh, progress=True)
    save_raw(out, result, classes)
    groups = {'all': np.ones(len(mesh.faces), bool), 'lattice_noncap': classes == 'lattice_noncap', 'all_caps': classes != 'lattice_noncap'}
    exit_classes = np.array([classes[i] if i >= 0 else 'none' for i in result['exit_face_id']])
    groups['lattice_to_lattice'] = (classes == 'lattice_noncap') & (exit_classes == 'lattice_noncap')
    groups['cap_involved_source_or_exit'] = (classes != 'lattice_noncap') | (exit_classes != 'lattice_noncap')
    groups.update({str(k): classes == k for k in sorted(set(classes)) if str(k).startswith('cap_')})
    distributions = {name: distribution(result, selected) for name, selected in groups.items()}
    valid_ids = np.flatnonzero(result['status'] == 0)
    sorted_ids = valid_ids[np.lexsort((valid_ids, result['chord_mm'][valid_ids]))]
    witnesses = {name: [witness(result, int(i), classes) for i in sorted_ids[selected[sorted_ids]][:20]] for name, selected in groups.items()}
    # Epsilon sensitivity on all 128 shortest valid chords plus 128 deterministic
    # cumulative-source-area strata, not a substitute for the full primary run.
    area_positions = weighted_quantile(np.arange(len(mesh.faces)), mesh.area_faces, (np.arange(128)+.5)/128).astype(int)
    sensitivity_ids = np.unique(np.r_[sorted_ids[:128], area_positions])
    sensitivity = []
    for epsilon in (1e-8, 1e-6):
        s = sample(mesh, sensitivity_ids, {'originEpsilonMm': epsilon})
        save_raw(out, s, classes, f'actual-study-sensitivity-eps-{epsilon:g}')
        matching = (s['status'] == 0) & (result['status'][sensitivity_ids] == 0)
        delta = np.abs(s['chord_mm'][matching] - result['chord_mm'][sensitivity_ids[matching]])
        sensitivity.append(dict(originEpsilonMm=epsilon, samples=len(sensitivity_ids),
                                 statusChanges=int(np.count_nonzero(s['status'] != result['status'][sensitivity_ids])),
                                 maxChordDeltaMm=float(delta.max()) if len(delta) else None))
    # Independent trimesh analytic intersection implementation on a documented
    # subset: full bounding-box ray candidate query, not our doubling segments.
    from trimesh.ray.ray_triangle import ray_triangle_id
    ti, ri, locations = ray_triangle_id(mesh.triangles,
        result['source_xyz_mm'][sensitivity_ids], result['direction'][sensitivity_ids],
        triangles_normal=mesh.face_normals, tree=mesh.triangles_tree, multiple_hits=True)
    distances = np.einsum('ij,ij->i', locations - result['source_xyz_mm'][sensitivity_ids[ri]], result['direction'][sensitivity_ids[ri]])
    accepted = (ti != sensitivity_ids[ri]) & (distances > CONTROLS['originEpsilonMm'])
    reference = np.full(len(sensitivity_ids), np.inf)
    np.minimum.at(reference, ri[accepted], distances[accepted])
    reference_delta = np.abs(reference - result['chord_mm'][sensitivity_ids])
    crosscheck = dict(method='trimesh.ray.ray_triangle.ray_triangle_id multiple_hits; full-ray Rtree candidate search',
                      subset='128 shortest primary chords plus 128 deterministic cumulative source-area strata; unique IDs',
                      samples=len(sensitivity_ids), nonfiniteReferenceCount=int(np.count_nonzero(~np.isfinite(reference))),
                      maximumAbsoluteChordDeltaMm=float(reference_delta.max()),
                      mismatchOver1e8MmCount=int(np.count_nonzero(reference_delta > 1e-8)),
                      independentExactPredicateKernel=False)
    if crosscheck['nonfiniteReferenceCount'] or crosscheck['mismatchOver1e8MmCount']:
        raise RuntimeError('Independent trimesh subset reference mismatch')
    after = sha(input_path)
    if before != after or params_before != sha(param_path) or criteria_before != sha(criteria_path):
        raise RuntimeError('Read-only source identity changed during measurement')
    toolchain = dict(python=sys.version, platform=platform.platform(), packages={name: importlib.metadata.version(name) for name in ('numpy', 'scipy', 'trimesh', 'rtree')})
    report = dict(schema='axi-local-normal-chord-diagnostic/1.0', samplePopulation='actual_study_only',
                  input=dict(path=str(input_path), sha256Before=before, sha256After=after, hashPreserved=before == after,
                             parametersPath=str(param_path), parametersSha256=params_before),
                  geometry=preflight, units='mm', unitsAuthority=params['unitsAuthority'],
                  representation='Sheet-like solid band abs(gyroid field)<=0.35; not recovered strut CAD; no strut diameter inferred.',
                  controlledAcceptance='not_established_no_wallcriterion', g2Approved=False, g3Authorized=False,
                  feaRun=False, physicalValidation=False, manufacturingRelease=False,
                  criteria=dict(path=str(criteria_path), sha256=criteria_before, scope='FE mesh criteria ONLY; no controlled wall or strut thickness threshold',
                                historicalStudyTargetMm=.05, historicalTargetProcessQualified=False,
                                comparisonMeaning='Diagnostic counts only; no pass/fail or automatic approval'),
                  method=dict(name='Deterministic face-centroid inward-normal first-material-exit ray chord',
                              backend='float64 analytic triangle-plane + barycentric intersections; trimesh triangle AABB Rtree; finite doubling segments',
                              controls=CONTROLS, maximumRayLengthMm=float(np.linalg.norm(mesh.extents)*1.01),
                              sampleSelection='Every STL face centroid, original zero-based triangle order, no randomness',
                              sourceNormal='Cross-product of ordered STL triangle vertices, unit normalized; direction=-source normal',
                              outwardEvidence='Consistent winding, positive signed volume, closed exact-index topology; source ray dot source normal=-1. Exit ray dot outward endpoint normal must be > grazingCosine, equivalently source/exit normals oppose.',
                              offsetHandling='Intersect from source centroid; exclude source face ID only; any other first event at distance<=originEpsilon is ambiguous (not skipped). Conceptual origin stored epsilon inward; reported chord measured from original surface.',
                              eventHandling='Only nearest distance cluster within eventMergeMm; all cluster normals must indicate material exit. Entry/mixed/grazing first event is invalid; later exits never substituted.',
                              coverage='100% face count and source surface area; only one point/direction per facet, NOT 100% continuous geometric feature coverage',
                              areaWeighting='Each centroid represents its source triangle area; empirical weighted quantiles, not uniform continuous-surface integration',
                              capClassification='All 3 triangle vertices coplanar with one study envelope plane; includes any preexisting coplanar faces; other faces lattice_noncap, not recovered semantic CAD'),
                  distributions=distributions, thinWitnesses=witnesses, epsilonSensitivity=sensitivity, referenceCrosscheck=crosscheck,
                  coverage=dict(sampledFaces=len(result['face_id']), totalFaces=len(mesh.faces), faceFraction=1.0,
                                sampledSourceAreaMm2=float(mesh.area), sourceAreaFraction=1.0),
                  toolchain=toolchain, elapsedSeconds=time.monotonic()-start,
                  limitations=[
                      'Normal-ray chords are NOT true minimum wall thickness, strut diameter, a global thickness lower bound, exact SDF, or process qualification.',
                      'Sharp edges, taper, and cap intersections can create tiny valid normal chords; the minimum is especially misleading as a manufacturing thickness.',
                      'Facets and mesh edge lengths are NOT wall thickness; tessellation and face-centroid sampling affect this diagnostic.',
                      'Positive global signed volume and consistent winding support outward orientation but do not independently prove local inside/outside everywhere; no self-intersection proof is provided here.',
                      'Coplanar/parallel ray-triangle cases are excluded from analytic hit calculation; first-event grazing/mixed and endpoint edge flags expose some, not all numerical ambiguity.',
                      'No independent point-in-solid probe or exact-predicate geometry kernel; near-contact events inside tolerance may remain unresolved.',
                      'All source area is represented by centroids; subfacet necks, oblique minima and unsampled directions can be missed.',
                      'Float32 STL coordinates evaluated in float64; precision is not restored; assumed mm comes from study parameters.',
                      'No geometry modified or exported, no material model/FEA, no G2 approval, no G3 authorization.'
                  ])
    dump(out / 'feature-metrology.json', report)
    compact = {k: report[k] for k in ('schema', 'input', 'units', 'unitsAuthority', 'representation',
        'controlledAcceptance', 'g2Approved', 'g3Authorized', 'criteria', 'method', 'coverage',
        'epsilonSensitivity', 'referenceCrosscheck', 'toolchain', 'elapsedSeconds', 'limitations')}
    compact['distributions'] = {k: distributions[k] for k in ('all', 'lattice_noncap', 'all_caps', 'lattice_to_lattice', 'cap_involved_source_or_exit')}
    compact['minimumWitnessPerRegion'] = {k: v[0] if v else None for k, v in witnesses.items()}
    compact['syntheticTests'] = json.loads((out / 'synthetic-calibration.json').read_text()) if (out / 'synthetic-calibration.json').exists() else 'not_run'
    if isinstance(compact['syntheticTests'], dict):
        compact['syntheticTests'].pop('syntheticRecords', None)
    dump(out / 'review-summary.json', compact)
    (out / 'source').mkdir(exist_ok=True)
    for path in (Path(__file__), ROOT / 'scripts/test_v04_feature_metrology.py'):
        (out / 'source' / path.name).write_bytes(path.read_bytes())
    dump(out / 'toolchain.json', toolchain)
    lines = ['# Actual v04-r2 local feature metrology', '',
             '**Diagnostic only — controlled wall/strut acceptance is not established. G2 approved: false. G3 authorized: false.**', '',
             f'Input SHA-256 `{before}` preserved. Every {len(mesh.faces):,} original STL triangle centroid sampled; 100% face and represented surface-area coverage.', '',
             'The study is a sheet-like gyroid solid band, not recovered strut CAD. The values below are inward-normal first material-exit chords, **not true minimum wall thickness, strut diameter, a global lower bound, or exact SDF**. Caps and sharp/tapered edges can produce tiny chords.', '',
             '| Source region | Faces | Valid | Minimum chord mm | P1 mm | Median mm | P99 mm | Below historical 0.05 mm |',
             '|---|---:|---:|---:|---:|---:|---:|---:|']
    for name, d in distributions.items():
        if d['validCount']:
            p = d['percentilesMm']
            lines.append(f"| {name} | {d['sampleCount']} | {d['validCount']} | {d['minNormalChordMm']:.12g} | {p['1']:.9g} | {p['50']:.9g} | {p['99']:.9g} | {d['diagnosticBelowHistorical005MmCount']} |")
    lines += ['', '## Controlled criteria and interpretation', '',
              '`engineering/mesh-acceptance-v1.json` controls FE mesh quality only, with no controlled wall/strut threshold. Historical 0.05 mm is not process-qualified and confers no approval.', '',
              'Full per-sample CSV and NPZ retain original source/exit face IDs, coordinates, normals, areas, chord, first-event status, edge/grazing ambiguity, self-hit exclusion count and classes. JSON includes unweighted and source-area-weighted distributions, witnesses per region, numerical controls, epsilon sensitivity, provenance and toolchain.', '',
              'The lattice-to-lattice subset excludes both cap sources and cap endpoints; it still does not establish a true global minimum. Endpoint edge/vertex flags are reported even when all tied face normals agree on an exit. `review-summary.json` is the compact machine-readable review entry point.', '',
              'See `synthetic-calibration.json` and `synthetic-tests.log` for separately identified synthetic calibration. Synthetic solids are never mixed with actual-study samples.', '',
              '## Limitations', ''] + ['- ' + text for text in report['limitations']]
    (out / 'README.md').write_text('\n'.join(lines) + '\n')
    print(json.dumps({'output': str(out), 'elapsedSeconds': report['elapsedSeconds'], 'distributions': distributions, 'g2Approved': False}, indent=2), flush=True)
    sums = [f'{sha(p)}  {p.relative_to(out)}' for p in sorted(out.rglob('*')) if p.is_file() and p.name != 'SHA256SUMS.txt']
    (out / 'SHA256SUMS.txt').write_text('\n'.join(sums)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=DEFAULT_INPUT)
    parser.add_argument('--out-dir', type=Path, default=OUTPUT)
    run(parser.parse_args())
