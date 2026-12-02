#!/usr/bin/env python3
"""Seal only the separately versioned r3 tree; never alter old bundles or manifests."""
from pathlib import Path
import hashlib
import json
import zipfile

BASE = Path('/home/ubuntu/exports/axi-g2-cap-fidelity-20261202-r3')
ARCHIVE = BASE.with_name(BASE.name + '-internal.zip')
RECEIPT = BASE.with_name(BASE.name + '-bundle-receipt.json')


def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda: f.read(2**20), b''):
            h.update(b)
    return h.hexdigest()


def main():
    manifest = BASE / 'SHA256SUMS-COMPLETE.txt'
    if ARCHIVE.exists() or RECEIPT.exists() or manifest.exists():
        raise FileExistsError('Refusing existing sealed output')
    required = ['G2-CAP-FIDELITY-REPORT.md', 'G2-FINAL-PERSISTENCE-VERIFICATION.json',
                'ANNEX-PERSISTENCE-VERIFICATION.json', 'g2-review-v1/REVIEW-EXECUTION-RECEIPT.json']
    for f in required:
        if not (BASE / f).is_file():
            raise FileNotFoundError(f)
    packet = json.loads((BASE / 'G2-CAP-FIDELITY-REVIEW-PACKET-v1.json').read_text())
    for b in packet['verifiedArtifacts']:
        p = Path(b['path'])
        if p.stat().st_size != b['bytes'] or sha(p) != b['sha256']:
            raise ValueError('Review-bound artifact changed: ' + str(p))
    files = sorted(p for p in BASE.rglob('*') if p.is_file())
    if any(p.is_symlink() for p in files):
        raise ValueError('Symlink in evidence tree')
    hashes = {p.relative_to(BASE).as_posix(): sha(p) for p in files}
    manifest.write_text(''.join(f'{h}  {p}\n' for p, h in hashes.items()))
    files.append(manifest)
    with zipfile.ZipFile(ARCHIVE, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as z:
        for p in files:
            if p.stat().st_size > 10_000_000:
                print('Archiving', p.relative_to(BASE), p.stat().st_size, flush=True)
            z.write(p, p.relative_to(BASE))
    with zipfile.ZipFile(ARCHIVE) as z:
        bad = z.testzip()
        if bad is not None:
            raise ValueError('Archive CRC failure: ' + bad)
        if len(z.namelist()) != len(files):
            raise ValueError('Archive member count mismatch')
        for name, expected in hashes.items():
            h = hashlib.sha256()
            with z.open(name) as f:
                for b in iter(lambda: f.read(2**20), b''):
                    h.update(b)
            if h.hexdigest() != expected:
                raise ValueError('Archive byte hash mismatch: ' + name)
    result = {'archive': str(ARCHIVE), 'bytes': ARCHIVE.stat().st_size, 'sha256': sha(ARCHIVE),
              'members': len(files), 'hashEntries': len(hashes), 'allMemberHashesVerified': True,
              'zipCrcVerified': True, 'reviewBoundArtifactsVerified': len(packet['verifiedArtifacts']),
              'classification': 'internal-only', 'rawRootImplementationIncluded': False,
              'masterEvidenceRegisterChanged': False, 'g3Authorized': False,
              'manufacturingRelease': False, 'externalRelease': False,
              'priorBundlesModified': False,
              'note': 'Contains new numerical outputs, source and actual review records. Original meshes are not duplicated; exact source hash/path bindings refer to preserved private prior-study artifacts. Earlier r3 intermediate reports are preserved and superseded explicitly by final delivery/supplement. Prior cycle synthetic-file exception is historical and not silently corrected.'}
    RECEIPT.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2), flush=True)


if __name__ == '__main__':
    main()
