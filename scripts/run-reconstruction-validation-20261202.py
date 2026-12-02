#!/usr/bin/env python3
"""Finite local validation only. No DB calls, geometry writes, or gate approvals."""
from __future__ import annotations
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

REPO = Path(__file__).resolve().parents[1]
ROOT = Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202')
VALIDATOR = REPO / 'scripts/validate-v04-topology-20261129.py'
CORPUS = REPO / 'server/fixtures/mesh-regression'
MAPPING = {'triangleCount': 'triangleCount', 'exactUniqueVertexCount': 'exactUniqueVertexCount',
           'edgeCount': 'edgeCount', 'boundaryEdgeCount': 'boundaryEdges', 'nonManifoldEdgeCount': 'nonManifoldEdges',
           'nonManifoldVertexCount': 'nonManifoldVertices', 'duplicateFacetCount': 'duplicateFacets',
           'degenerateFacetCount': 'degenerateFacets', 'inconsistentWindingEdgeCount': 'inconsistentWindingEdges',
           'edgeConnectedComponentCount': 'connectedComponents', 'eulerCharacteristic': 'eulerCharacteristic'}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run_case(case, out):
    start = time.monotonic()
    destination = out / case['id']
    cmd = [sys.executable, str(VALIDATOR), str(case['stl']), '--out-dir', str(destination),
           '--units', case['units'], '--min-feature-size', '0.05', '--revision', case['revision'],
           '--artifact-kind', case['kind'], '--self-intersection-timeout-seconds', str(case['seconds']),
           '--source-manifest', str(case['source']), '--self-intersection-max-candidate-pairs', '5000000']
    before = sha(case['stl'])
    proc = subprocess.run(cmd, cwd=REPO, text=True, capture_output=True, timeout=case['seconds'] + 600)
    destination.mkdir(parents=True, exist_ok=True)
    (destination / 'stdout.log').write_text(proc.stdout)
    (destination / 'stderr.log').write_text(proc.stderr)
    (destination / 'command.json').write_text(json.dumps(cmd, indent=2) + '\n')
    receipt_path = destination / 'v04-topology-receipt.json'
    receipt = json.loads(receipt_path.read_text()) if receipt_path.is_file() else None
    expected_rejection = case.get('expected_rejection', False)
    errors = []
    if before != sha(case['stl']):
        errors.append('Input STL changed during analysis')
    if expected_rejection:
        if receipt is not None or proc.returncode == 0:
            errors.append('Expected parser rejection, but a receipt was emitted or process succeeded')
    elif receipt is None:
        errors.append('No measured receipt was emitted')
    else:
        if receipt.get('g2', {}).get('passed') or receipt.get('independentApproval') or receipt.get('g3Authorized'):
            errors.append('Unexpected engineering approval')
        measured = receipt['topology']
        for expected_name, measured_name in MAPPING.items():
            if expected_name in case.get('expected', {}) and measured.get(measured_name) != case['expected'][expected_name]:
                errors.append(f'{expected_name}: expected {case["expected"][expected_name]}, got {measured.get(measured_name)}')
        for expected_name, gate_name in [('combinatoriallyWatertight', 'watertight'), ('consistentlyWound', 'windingConsistent')]:
            if expected_name in case.get('expected', {}) and receipt['hardGateChecks'].get(gate_name) != case['expected'][expected_name]:
                errors.append(f'{expected_name}: different from historical expectation')
        if 'expected_intersects' in case:
            assessment = receipt['selfIntersections']
            if assessment.get('status') != 'measured' or assessment.get('intersects') is not case['expected_intersects']:
                errors.append('Authored self-intersection expectation failed or remained unknown')
    result = {'id': case['id'], 'stl': str(case['stl']), 'sha256': before, 'returnCode': proc.returncode,
              'secondsElapsed': time.monotonic() - start, 'expectedParserRejection': expected_rejection,
              'receipt': str(receipt_path) if receipt else None, 'expectedResultMatches': not errors, 'errors': errors,
              'topology': receipt['topology'] if receipt else None,
              'selfIntersections': receipt['selfIntersections'] if receipt else None,
              'g2Approved': False, 'g3Authorized': False}
    print(json.dumps({'id': result['id'], 'returnCode': result['returnCode'], 'seconds': result['secondsElapsed'],
                      'expectationsMatch': result['expectedResultMatches'], 'selfIntersection': result['selfIntersections']}), flush=True)
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--group', choices=('fixtures', 'studies'), required=True)
    p.add_argument('--out-dir', type=Path, required=True)
    p.add_argument('--candidate-intersection-seconds', type=float, default=600)
    args = p.parse_args()
    if args.out_dir.exists():
        raise FileExistsError(f'Refusing existing batch output {args.out_dir}')
    if args.candidate_intersection_seconds <= 0:
        raise ValueError('Positive candidate limit required')
    args.out_dir.mkdir(parents=True)
    if args.group == 'fixtures':
        manifest = json.loads((CORPUS / 'manifest.json').read_text())
        cases = []
        for fixture in manifest['fixtures']:
            case = {'id': fixture['id'], 'stl': CORPUS / fixture['path'], 'units': 'synthetic_coordinate_units_not_engineering_mm',
                    'revision': 'synthetic-regression-' + fixture['id'], 'kind': 'synthetic_regression_fixture',
                    'source': CORPUS / 'manifest.json', 'seconds': 10,
                    'expected_rejection': fixture['expected_rejection'], 'expected': fixture['expected_metrics']}
            if 'authored_expectations' in fixture:
                case['expected_intersects'] = fixture['authored_expectations']['expected_self_intersection_pair_count'] > 0
            cases.append(case)
        rows = [run_case(case, args.out_dir) for case in cases]
    else:
        old = ROOT / 'historical-regenerations'
        candidate = ROOT / 'v0.4-reconstructed-study-20261202-r2'
        cases = [
            {'id': 'regenerated-v02', 'stl': old / 'v02/geometry/axi_lattice_coupon_v0_2_repair_study_candidate.stl',
             'source': old / 'v02/regeneration-receipt.json', 'revision': 'v0.2-regenerated-20261202', 'kind': 'regenerated_study', 'units': 'mm', 'seconds': 15},
            {'id': 'regenerated-v03', 'stl': old / 'v03/geometry/axi_lattice_coupon_v0_1_repair-study_v0_3_preview.stl',
             'source': old / 'v03/regeneration-receipt.json', 'revision': 'v0.3-regenerated-20261202', 'kind': 'regenerated_study', 'units': 'mm', 'seconds': 60},
            {'id': 'reconstructed-v04-r2', 'stl': candidate / 'geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl',
             'source': candidate / 'MANIFEST.json', 'revision': 'v0.4-reconstructed-study-20261202-r2', 'kind': 'reconstructed_study', 'units': 'mm', 'seconds': args.candidate_intersection_seconds},
        ]
        # Identical bounded command over three local inputs; not agentic research.
        with ThreadPoolExecutor(max_workers=3) as pool:
            rows = list(pool.map(lambda case: run_case(case, args.out_dir), cases))
    report = {'schema': 'axi-reconstruction-batch-validation/1.0', 'group': args.group,
              'validatorSha256': sha(VALIDATOR), 'runnerSha256': sha(Path(__file__)),
              'cases': len(rows), 'expectationsMatching': sum(r['expectedResultMatches'] for r in rows), 'rows': rows,
              'limits': 'Resource exhaustion is UNKNOWN, not absence. G2/G3 remain unapproved. Input bytes unchanged.',
              'g2Approved': False, 'g3Authorized': False, 'databaseWrites': False}
    (args.out_dir / 'BATCH-RESULTS.json').write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    return 0 if all(r['expectedResultMatches'] for r in rows) else 1


if __name__ == '__main__':
    raise SystemExit(main())
