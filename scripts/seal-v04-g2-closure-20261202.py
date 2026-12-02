#!/usr/bin/env python3
"""Seal the completed internal G2 package; never hides historical hash changes."""
from pathlib import Path
import hashlib
import json
import zipfile
from datetime import datetime, timezone

BASE = Path('/home/ubuntu/exports/axi-g2-closure-20261202')
OUT = BASE.parent / 'axi-g2-closure-20261202-internal.zip'


def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(8 * 1024 * 1024):
            h.update(chunk)
    return h.hexdigest()


def main():
    if OUT.exists():
        raise FileExistsError('Refusing an existing sealed bundle')
    for name in ['CRITERION-PERSISTENCE-VERIFICATION.json', 'G2-FOLLOWUP-PERSISTENCE-VERIFICATION.json']:
        assert json.loads((BASE / name).read_text())['allVerified']
    provenance = json.loads((BASE / 'CALIBRATION-RERUN-PROVENANCE.json').read_text())
    exceptions = []
    for tree in ['thickness', 'refinement']:
        for line in (BASE / tree / 'SHA256SUMS.txt').read_text().splitlines():
            if not line.strip():
                continue
            expected, name = line.split(None, 1)
            path = Path(name.lstrip('* '))
            if not path.is_absolute():
                path = BASE / tree / path
            actual = sha(path)
            if expected != actual:
                assert path == BASE / 'thickness/synthetic-calibration.json'
                assert expected == provenance['originalCalibrationSha256']
                assert actual == provenance['currentCalibrationSha256']
                exceptions.append({'path': str(path.relative_to(BASE)), 'historicalSha256': expected,
                                   'deliveredSha256': actual, 'provenance': 'CALIBRATION-RERUN-PROVENANCE.json'})
        print(tree, 'historical submanifest checked; disclosed exceptions:', len(exceptions), flush=True)
    assert len(exceptions) == 1
    packet = json.loads((BASE / 'G2-FOLLOWUP-REVIEW-PACKET-v1.json').read_text())
    for artifact in packet['verifiedArtifacts']:
        assert sha(Path(artifact['path'])) == artifact['sha256']
    files = sorted(p for p in BASE.rglob('*') if p.is_file() and p.name not in ['MANIFEST.json', 'SHA256SUMS-ALL.txt'])
    rows = [{'path': str(p.relative_to(BASE)), 'bytes': p.stat().st_size, 'sha256': sha(p)} for p in files]
    manifest = {
        'schemaVersion': 'axi-g2-closure-bundle/1.1',
        'createdAt': datetime.now(timezone.utc).isoformat(),
        'classification': 'internal-only', 'candidateSha256': packet['candidateSha256'],
        'criterionSha256': packet['criterionSha256'],
        'criterionApproval': 'APPROVED_INTERNAL_SCREENING_ONLY_BY_BOTH',
        'g2Disposition': 'INCONCLUSIVE_BY_BOTH', 'g3Authorized': False,
        'qualifiedProfessionalApproval': False, 'masterEvidenceRegisterChanged': False,
        'protectedRootSourceIncluded': False, 'historicalSubmanifestExceptions': exceptions,
        'allDirectlyG2ReviewedArtifactsUnchanged': True, 'files': rows,
    }
    (BASE / 'MANIFEST.json').write_text(json.dumps(manifest, indent=2) + '\n')
    allfiles = files + [BASE / 'MANIFEST.json']
    sums = ''.join(f'{sha(p)}  {p.relative_to(BASE)}\n' for p in sorted(allfiles))
    (BASE / 'SHA256SUMS-ALL.txt').write_text(sums)
    print('Sealing', len(allfiles) + 1, 'members', flush=True)
    with zipfile.ZipFile(OUT, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(allfiles + [BASE / 'SHA256SUMS-ALL.txt']):
            archive.write(path, str(Path(BASE.name) / path.relative_to(BASE)))
    print('Verifying all ZIP member hashes', flush=True)
    with zipfile.ZipFile(OUT) as archive:
        assert archive.testzip() is None
        for path in allfiles:
            name = str(Path(BASE.name) / path.relative_to(BASE))
            h = hashlib.sha256()
            with archive.open(name) as stream:
                while chunk := stream.read(8 * 1024 * 1024):
                    h.update(chunk)
            assert h.hexdigest() == sha(path), name
        assert archive.read(str(Path(BASE.name) / 'SHA256SUMS-ALL.txt')) == sums.encode()
    result = {'bundlePath': str(OUT), 'bytes': OUT.stat().st_size, 'sha256': sha(OUT),
              'members': len(allfiles) + 1, 'hashEntriesVerified': len(allfiles),
              'zipCRCVerified': True, 'perMemberHashesVerified': True,
              'historicalSubmanifestExceptionsDisclosed': exceptions}
    (OUT.parent / 'axi-g2-closure-20261202-bundle-receipt.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
