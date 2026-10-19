from __future__ import annotations

import json
from pathlib import Path

work_order = Path('/home/ubuntu/hive-cc-recovery/engineering/controlled-geometry-work-order-20261019.json')
package = Path('/home/ubuntu/exports/axi-lattice-v0_2-repair-study-20261019')
review = json.loads(Path('/tmp/v02-topology-review.out').read_text())
manifest = json.loads((package / 'MANIFEST.json').read_text())
manifest['topologyReview'] = 'completed_blocked'
manifest['topologyReviewReceipt'] = 'topology-review-receipt.json'
manifest['meshAcceptance'] = 'blocked_until_topology_pass'
manifest['nextAction'] = 'Qualified reviewer must revise the candidate or select a new source-controlled re-export before volume meshing.'
(package / 'topology-review-receipt.json').write_text(json.dumps(review, indent=2) + '\n')
(package / 'MANIFEST.json').write_text(json.dumps(manifest, indent=2) + '\n')
(package / 'review' / 'TOPOLOGY_AND_MESH_DISPOSITION.md').write_text(f'''# v0.2 Topology and Mesh Disposition

**Candidate:** `axi_lattice_coupon_v0_2_repair_study_candidate.stl`  
**Status:** `BLOCKED_OPEN_OR_INVALID_SURFACE`  
**Review method:** independent deterministic `axi-engineering-pipeline-v2` surface validation; no solver execution

## Measured result

- Input SHA-256: `{review["input"]["sha256"]}`
- Raw triangles: `{review["validation"]["before"]["faces"]}`
- Post-canonicalization faces: `{review["validation"]["after"]["faces"]}`
- Watertight: `{review["validation"]["watertight"]}`
- Volume-valid: `{review["validation"]["isVolume"]}`
- Winding consistent: `{review["validation"]["windingConsistent"]}`
- Boundary edges: `{review["validation"]["boundaryEdges"]}`
- Bounds: `{review["validation"]["bounds"]}`

The candidate fails the surface gate and is not eligible for volume meshing, solver-deck generation, convergence, or physical-correlation claims. The candidate is a new study artifact; it did not modify Vault 3930003 or any other baseline record.

## Required disposition

`REVISE_OR_REEXPORT`. The study source must be corrected under qualified review. A passing topology report is required before mesh acceptance can begin. No CalculiX run was performed.

**Mandatory label:** Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data.
''', encoding='utf-8')
wo = json.loads(work_order.read_text())
wo['status'] = 'G1_BLOCKED_TOPOLOGY_GATE'
wo['decisionGate']['recordedDecision'] = 'JUSTIFIED_REPAIR_STUDY'
wo['decisionGate']['reviewer'] = 'lattice-engineer / Dr. Kael Struthers profile'
wo['decisionGate']['reviewType'] = 'actual AI reviewer activity; not professional engineering sign-off'
wo['decisionGate']['recordedHandoffId'] = 3900001
wo['decisionGate']['recordedResponseHandoffId'] = 3900002
wo['decisionGate']['forensicId'] = 5610001
wo['decisionGate']['professionalQualificationGranted'] = False
wo['gates'][0]['status'] = 'recorded_recommendation_not_professional_signoff'
wo['gates'][1]['status'] = 'candidate_created_but_blocked_by_topology'
wo['gates'][2]['status'] = 'blocked_until_topology_pass'
wo['gates'][3]['status'] = 'blocked_until_G2'
wo['gates'][4]['status'] = 'blocked_until_G3'
wo['gates'][5]['status'] = 'blocked_until_G4'
wo['candidateRevision'] = {
    'id': 'axi_lattice_coupon_v0_2_repair_study_candidate',
    'packagePath': str(package),
    'stlSha256': manifest['candidateStl']['sha256'],
    'topologyStatus': 'blocked-open-or-invalid-surface',
    'meshAcceptanceStatus': 'blocked',
    'baselineModified': False
}
work_order.write_text(json.dumps(wo, indent=2) + '\n')
print(json.dumps({'workOrderStatus': wo['status'], 'candidate': wo['candidateRevision'], 'topology': review['validation']}, indent=2))
