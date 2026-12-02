#!/usr/bin/env python3
"""Fresh-output evidence packet; read-only inputs, no gate/DB/MER writes."""
import hashlib
import json
from pathlib import Path

REPO = Path('/home/ubuntu/hive-cc-recovery')
OUT = Path('/home/ubuntu/exports/axi-g2-cap-fidelity-20261202-r3')
OLD = Path('/home/ubuntu/exports/axi-g2-closure-20261202')


def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda: f.read(2**20), b''):
            h.update(b)
    return h.hexdigest()


def load(p):
    return json.loads(p.read_text())


def main():
    target = OUT / 'G2-CAP-FIDELITY-REVIEW-PACKET-v1.json'
    if target.exists():
        raise FileExistsError('Refusing existing packet')
    annex = OUT / 'GEOMETRIC-FIDELITY-ANNEX-v1-PROPOSED.json'
    approval = load(OUT / 'annex-review-v1/REVIEW-EXECUTION-RECEIPT.json')
    if len(approval['records']) != 2 or any(
        r['result']['criterionDisposition'] != 'APPROVED_INTERNAL_SCREENING_ONLY'
        or r['result']['criterionSha256'] != sha(annex)
        for r in approval['records']
    ):
        raise ValueError('Both exact-hash approvals required')
    parent = REPO / 'engineering/internal-feature-acceptance-criterion-20261202-v1.json'
    cap = OUT / 'caps/final/assessment.json'
    capsule = OUT / 'fidelity/REVIEW-CAPSULE.json'
    witness = OUT / 'fidelity/witness-roundoff-supplement/CORRECTED-WITNESSES.json'
    sources = [REPO / 'scripts' / name for name in (
        'audit-v04-cap-material-20261202-r3.py', 'test_v04_cap_material_r3.py',
        'audit-v04-geometric-fidelity-20261202-r3.py', 'test_v04_geometric_fidelity_r3.py',
    )]
    # Full-array/chain data are hash-bound, not sent as millions of model tokens.
    files = set(p for directory in ('caps', 'fidelity', 'annex-review-v1')
                for p in (OUT / directory).rglob('*') if p.is_file())
    files.update([annex, parent, *sources,
        REPO / 'engineering/g2-followup-disposition-20261202.json',
        REPO / 'engineering/controlled-geometry-work-order-20261019.json',
        OLD / 'thickness/final-bounded-interval.json',
        OLD / 'thickness/exact-projection-certificate.json',
        OLD / 'thickness/FINAL-BOUNDED-CONCLUSION.md',
        OLD / 'refinement/SUMMARY.json',
        OLD / 'criterion-review-v1/REVIEW-EXECUTION-RECEIPT.json',
        OLD / 'g2-followup-review-v1/REVIEW-EXECUTION-RECEIPT.json',
        Path('/home/ubuntu/exports/axi-g2-review-20261202/candidate-evidence/review/v04-topology-receipt.json'),
    ])
    input_receipts = load(OUT / 'fidelity/INPUT-RECEIPTS.json')
    # The numerical receipt's format is included verbatim; actual meshes are also bound below.
    mesh_paths = [
        Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2/geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl'),
        Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2/geometry/02-retained-before-exact-envelope.stl'),
        *[OLD / f'refinement/continuous-h{h}mm/continuous-absF-035.stl' for h in ('0.5', '0.25', '0.125')],
    ]
    files.update(mesh_paths)
    bindings = [{'path': str(p), 'bytes': p.stat().st_size, 'sha256': sha(p)} for p in sorted(files)]
    packet = {
        'id': 'AXI-G2-CAP-FIDELITY-20261202-r3-v1', 'classification': 'internal-only',
        'sessionId': 390001, 'candidateSha256': load(cap)['candidateSha256'],
        'criterionSha256': sha(annex), 'parentCriterionSha256': sha(parent),
        'criterion': load(parent), 'geometricFidelityAnnex': load(annex),
        'actualAnnexApprovals': approval,
        'priorActualG2Dispositions': load(REPO / 'engineering/g2-followup-disposition-20261202.json'),
        'priorCriterionApprovals': load(OLD / 'criterion-review-v1/REVIEW-EXECUTION-RECEIPT.json'),
        'originalQualifiedGate': load(REPO / 'engineering/controlled-geometry-work-order-20261019.json'),
        'existingNoncapInterval': load(OLD / 'thickness/final-bounded-interval.json'),
        'existingNoncapConclusion': (OLD / 'thickness/FINAL-BOUNDED-CONCLUSION.md').read_text(),
        'exactHashR2TopologyReceipt': load(Path('/home/ubuntu/exports/axi-g2-review-20261202/candidate-evidence/review/v04-topology-receipt.json')),
        'capAssessment': load(cap), 'capDelivery': (OUT / 'caps/DELIVERY.md').read_text(),
        'capControls': load(OUT / 'caps/calibration-final/calibration.json'),
        'fidelityCapsule': load(capsule), 'correctedWitnesses': load(witness),
        'fidelityFindings': (OUT / 'fidelity/FINDINGS-FINAL.md').read_text(),
        'gradientCertificate': load(OUT / 'fidelity/GRADIENT-CERTIFICATE.json'),
        'midpointExecutionCheck': load(OUT / 'fidelity/MIDPOINT-AND-EXECUTION-CHECK.json'),
        'fidelityInputReceipts': input_receipts,
        'fidelityTests': (OUT / 'fidelity/TESTS-FINAL.log').read_text(),
        'fidelityMethod': (OUT / 'fidelity/PREDECLARATION.md').read_text(),
        'fidelityAddendum': (OUT / 'fidelity/PREDECLARATION-ADDENDUM.md').read_text(),
        'sourceTextSupplied': {p.name: p.read_text() for p in sources},
        'verifiedArtifacts': bindings,
        'wholeCandidateEvidenceComplete': False,
        'completenessBasis': 'Known missing reverse analytic-to-mesh and full cap-domain fidelity bounds, unresolved continuous-reference component correspondence; actual r2 discrepancy witness must be evaluated, not waived. This flag describes coverage and does not predetermine FAIL versus INCONCLUSIVE.',
        'sourceStatusReconciliation': 'Numerical specialists are not registered Kael/Okafor. Their local numericToleranceApproved=false and hypothetical-budget wording mean they did not grant approval; the supplied actual pre-result annex approvals establish the internal 0.0125 mm budget. Embedded prior PROPOSED statuses are preserved historical snapshots. Final cap delivery/source and corrected witness supplement supersede earlier runs/last digits without overwriting them.',
        'requestedDecisions': [
            'Dispose full-area cap evidence against parent region rules, stating accepted r2 floating topology and independently unproved precursor embedding prerequisites; do not require a fictitious positive cap-to-side trim-edge minimum.',
            'Evaluate the actual corrected r2 witness against approved annex. Distinguish proven scoped fidelity nonconformance from opposing-sheet feature failure and a loose/unproved upper bound.',
            'Evaluate three grids as separate studies: h0.125 has only a forward noncap bound, not whole-boundary fidelity or inherited topology/features. No automatic candidate substitution.',
            'Return actual whole-candidate internal G2 disposition, concrete next bounded actions and representation/retention decisions still requiring authorization. Root success is an access/operation check, not a G2 clearance command.',
        ],
        'reviewerScope': 'Supplied source, certificate summaries, corrected witnesses, test outputs and hash bindings. Raw meshes/large arrays are present in private workspace but not transmitted to model or executed by it. Same underlying model in separate registered-profile calls, no peer result from this G2 phase supplied. Not independent qualified human review.',
        'preservedPolicies': {'masterEvidenceRegisterWrites': False, 'g3Authorized': False,
                              'manufacturingRelease': False, 'externalRelease': False,
                              'rawRootSourceTransmitted': False},
    }
    target.write_text(json.dumps(packet, indent=2) + '\n')
    print(json.dumps({'packet': str(target), 'bytes': target.stat().st_size,
                      'sha256': sha(target), 'boundArtifacts': len(bindings)}))


if __name__ == '__main__':
    main()
