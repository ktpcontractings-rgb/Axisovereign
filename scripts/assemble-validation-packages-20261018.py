#!/usr/bin/env python3
"""Assemble two metadata-only internal review packages; never execute their sources."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import hashlib
import json
import shutil

ROOT = Path('/home/ubuntu/exports/axi-validation-packages-2026-10-18')
PROJECT = Path('/home/ubuntu/hive-cc-recovery')
SPECS = {
    'experimental-pqc-v1': {
        'id': 'AXI-PQC-VALIDATION-20261018-v1',
        'gap_file': 'validation-gaps.json',
        'output': 'axi-experimental-pqc-validation-v1.zip',
        'tracks': ['cryptographic'],
        'reviewers': ['archimedes'],
        'source_files': ['server/cryptologyValidation.ts', 'server/cryptologyValidation.test.ts', 'scripts/kannan_lwe_audit.py', 'scripts/requirements-kannan-audit.txt', 'docs/schedule-split-validation-gates.md'],
    },
    'lattice-materials-v1': {
        'id': 'AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v1',
        'gap_file': 'qualification-gaps.json',
        'output': 'axi-lattice-materials-evidence-v1.zip',
        'tracks': ['lattice', 'materials'],
        'reviewers': ['lattice-engineer', 'archimedes'],
        'source_files': ['docs/vault-2730001-geometry-identification.md', 'docs/vault-2730001-geometry-identification.json', 'docs/lattice-source-recovery-specification-comparison.md', 'docs/companion-live-review-lattice-engineer.md', 'docs/source-baseline-review-lattice-engineer.md', 'docs/source-baseline-review-archimedes.md'],
    },
}
def sha(data):
    return hashlib.sha256(data).hexdigest()
def dump(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
def assemble(kind, spec):
    folder = ROOT / kind
    inventory = json.loads((folder / 'register-inventory.json').read_text())
    if inventory['packageKind'] != kind or inventory['recordCount'] != len(inventory['records']):
        raise ValueError('Inventory identity/count mismatch')
    for row in inventory['records']:
        if row['productLine'] not in spec['tracks'] or row['sourceBytesIncluded'] or row['currentArtifactByteHashRecomputed']:
            raise ValueError('Cross-track or invalid artifact evidence claim')
    sources = []
    for relative in spec['source_files']:
        data = (PROJECT / relative).read_bytes()
        sources.append({'sourcePath': relative, 'fileBytes': len(data), 'sha256': sha(data), 'hashScope': 'Current local source/report file only; not underlying Vault artifact bytes.', 'bytesIncludedInPackage': False})
    dump(folder / 'source-file-inventory.json', {'packageId': spec['id'], 'observedAtUtc': inventory['createdAtUtc'], 'sources': sources, 'sourcesExecuted': False, 'sourceBranchProvenanceIndependentlyVerified': False})
    dump(folder / 'review-request.json', {'packageId': spec['id'], 'status': 'proposed', 'requestedReviewerSlugs': spec['reviewers'],
        'actualAcknowledgmentRecorded': False, 'approvalGranted': False,
        'requestedAction': 'Review package completeness, provenance and domain-specific acceptance gaps; record a separate actual response bound to the package and manifest hashes. Do not treat this request as an acknowledgment or approval.',
        'reviewBoundary': 'Internal-only evidence packaging; no external release, source execution, geometry repair, fabrication, licensing, legal or technical approval.'})
    members = ['README.md', spec['gap_file'], 'register-inventory.json', 'source-file-inventory.json', 'review-request.json']
    entries = []
    for name in members:
        data = (folder / name).read_bytes()
        if not data or len(data) > 1024 * 1024:
            raise ValueError('Missing or unbounded package member')
        if name.endswith('.json'):
            json.loads(data)
        entries.append({'path': name, 'bytes': len(data), 'sha256': sha(data)})
    manifest = {'schemaVersion': 1, 'packageId': spec['id'], 'version': '1.0.0', 'packageKind': kind,
        'ownerId': inventory['ownerId'], 'snapshotAtUtc': inventory['createdAtUtc'], 'registerVersion': inventory['registerVersion'],
        'classification': 'internal-only', 'status': 'pending_independent_review', 'author': 'Manus AI',
        'contents': 'Reports, metadata inventories, and proposed review request only.', 'sourceBytesIncluded': False,
        'privateKeysIncluded': False, 'engineeringOrPqcQualification': False, 'externalReleaseAuthorized': False,
        'signatureStatus': 'unsigned_sha256_integrity_manifest_not_reviewer_signature', 'members': entries}
    dump(folder / 'manifest.json', manifest)
    checks = entries + [{'path': 'manifest.json', 'sha256': sha((folder / 'manifest.json').read_bytes())}]
    (folder / 'SHA256SUMS.txt').write_text(''.join(f"{entry['sha256']}  {entry['path']}\n" for entry in checks))
    archive = ROOT / spec['output']
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=9) as zipfile:
        for name in members + ['manifest.json', 'SHA256SUMS.txt']:
            entry = ZipInfo(name, date_time=(2026, 10, 18, 0, 0, 0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100600 << 16
            zipfile.writestr(entry, (folder / name).read_bytes())
    with ZipFile(archive) as zipfile:
        if zipfile.testzip() is not None:
            raise ValueError('ZIP integrity failure')
        for entry in checks:
            if sha(zipfile.read(entry['path'])) != entry['sha256']:
                raise ValueError('Archive member hash mismatch')
    destination = PROJECT / 'docs' / 'validation-packages' / kind
    destination.mkdir(parents=True, exist_ok=True)
    for name in members + ['manifest.json', 'SHA256SUMS.txt']:
        shutil.copyfile(folder / name, destination / name)
    return {'packageId': spec['id'], 'kind': kind, 'archivePath': str(archive), 'archiveBytes': archive.stat().st_size,
        'archiveSha256': sha(archive.read_bytes()), 'manifestSha256': sha((folder / 'manifest.json').read_bytes()),
        'reportSha256': sha((folder / 'README.md').read_bytes()), 'registerRecordCount': inventory['recordCount'],
        'sourceBytesIncluded': False, 'independentApproval': False}
if __name__ == '__main__':
    result = [assemble(kind, spec) for kind, spec in SPECS.items()]
    dump(ROOT / 'package-build-receipt.json', {'packages': result})
    (ROOT / 'ARCHIVE-SHA256SUMS.txt').write_text(''.join(f"{r['archiveSha256']}  {Path(r['archivePath']).name}\n" for r in result))
    print(json.dumps(result, indent=2))
