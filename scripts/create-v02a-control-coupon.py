#!/usr/bin/env python3
"""Create a watertight toolchain-control coupon, not a lattice design."""
from pathlib import Path
import hashlib, json
import trimesh

OUT = Path('/home/ubuntu/exports/axi-lattice-v0_2a-toolchain-control-coupon-20261019')
OUT.mkdir(parents=True, exist_ok=True)
mesh = trimesh.creation.box(extents=[50.0, 50.0, 25.0])
stl = OUT / 'geometry' / 'v0_2a_toolchain_control_coupon.stl'
stl.parent.mkdir(parents=True, exist_ok=True)
mesh.export(stl, file_type='stl_ascii')
sha = hashlib.sha256(stl.read_bytes()).hexdigest()
manifest = {
  'packageId': 'AXI-LATTICE-TOOLCHAIN-CONTROL-20261019-v0.2a',
  'workOrderId': 'AXI-LATTICE-GEO-20261019-01',
  'classification': 'internal-only',
  'status': 'toolchain-control-only_not_lattice_design',
  'purpose': 'Validate watertight surface handling, volumetric meshing, solver deck generation, and convergence bookkeeping on a known closed coupon.',
  'dimensionsMm': {'x': 50.0, 'y': 50.0, 'z': 25.0},
  'stlSha256': sha,
  'baselinePreserved': True,
  'notLatticeGeometry': True,
  'notDesignIntentEvidence': True,
  'engineeringQualification': False,
  'manufacturingRelease': False,
  'externalReleaseAuthorized': False,
  'nextAction': 'Replace with a qualified lattice revision before interpreting any result as lattice evidence.'
}
(OUT/'MANIFEST.json').write_text(json.dumps(manifest, indent=2)+'\n')
(OUT/'README.md').write_text('# v0.2a toolchain-control coupon\n\nThis is a known watertight rectangular control coupon used only to validate the internal geometry-to-mesh-to-solver pipeline. It is not the gyroid lattice, not a repaired version of Vault 3930003, and not evidence of lattice performance or 15,000 PSI capability.\n')
print(json.dumps({'path':str(stl),'sha256':sha,'watertight':bool(mesh.is_watertight),'isVolume':bool(mesh.is_volume),'faces':len(mesh.faces)}, indent=2))
