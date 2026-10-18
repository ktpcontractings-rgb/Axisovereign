import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../docs/validation-packages');
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
for (const [kind, tracks, gapFile] of [
  ['experimental-pqc-v1', ['cryptographic'], 'validation-gaps.json'],
  ['lattice-materials-v1', ['lattice', 'materials'], 'qualification-gaps.json'],
] as const) {
  describe(`${kind} frozen evidence package`, () => {
    const folder = path.join(root, kind);
    const manifest = JSON.parse(readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
    it('contains every promised member with an exact byte length and SHA-256', () => {
      expect(manifest.members).toHaveLength(5);
      for (const member of manifest.members) {
        expect(member.path).not.toMatch(/\.\.|^\//);
        const bytes = readFileSync(path.join(folder, member.path));
        expect(bytes.length).toBe(member.bytes);
        expect(hash(bytes)).toBe(member.sha256);
      }
      const sums = readFileSync(path.join(folder, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
      expect(sums).toHaveLength(6);
      for (const line of sums) {
        const [digest, name] = line.split('  ');
        expect(hash(readFileSync(path.join(folder, name)))).toBe(digest);
      }
    });
    it('does not contain raw source, physical artifacts or keys and never claims qualification', () => {
      expect(manifest).toMatchObject({ version: '1.0.0', packageKind: kind, classification: 'internal-only',
        status: 'pending_independent_review', sourceBytesIncluded: false, privateKeysIncluded: false,
        engineeringOrPqcQualification: false, externalReleaseAuthorized: false,
        signatureStatus: 'unsigned_sha256_integrity_manifest_not_reviewer_signature' });
      expect(readdirSync(folder).sort()).toEqual(['README.md', gapFile, 'register-inventory.json', 'source-file-inventory.json', 'review-request.json', 'manifest.json', 'SHA256SUMS.txt'].sort());
    });
    it('preserves owner-scoped routing limits without upgrading historical artifact hashes', () => {
      const inventory = JSON.parse(readFileSync(path.join(folder, 'register-inventory.json'), 'utf8'));
      expect(inventory.packageKind).toBe(kind);
      expect(inventory.ownerId).toBe(manifest.ownerId);
      expect(inventory.recordCount).toBe(inventory.records.length);
      expect(inventory).toMatchObject({ originalBytesRetrieved: false, artifactsExecuted: false, historicalIntegrityClaimsRevalidated: false });
      for (const record of inventory.records) {
        expect((tracks as readonly string[]).includes(record.productLine)).toBe(true);
        expect(record).toMatchObject({ sourceBytesIncluded: false, currentArtifactByteHashRecomputed: false });
        expect(record).not.toHaveProperty('storageUrl');
        expect(record).not.toHaveProperty('storageKey');
        if (kind === 'experimental-pqc-v1') expect(record.title).not.toMatch(/\.stl\b|\.gcode\b|gyroid|tungsten|lpbf|manufactur|amil|qrls|ipdl/i);
      }
    });
    it('binds a proposed review request without impersonating the reviewers or recording approval', () => {
      const request = JSON.parse(readFileSync(path.join(folder, 'review-request.json'), 'utf8'));
      expect(request.packageId).toBe(manifest.packageId);
      expect(request).toMatchObject({ status: 'proposed', actualAcknowledgmentRecorded: false, approvalGranted: false });
      expect(request.requestedReviewerSlugs).toEqual(kind === 'experimental-pqc-v1' ? ['archimedes'] : ['lattice-engineer', 'archimedes']);
      expect(JSON.parse(readFileSync(path.join(folder, gapFile), 'utf8'))).toBeTruthy();
    });
  });
}
it('the registration script requires owner/active-conversation authorization and audited exact-byte verification', () => {
  const script = readFileSync(path.resolve(import.meta.dirname, '../scripts/register-validation-packages-20261018.ts'), 'utf8');
  expect(script).toContain('eq(boardroomSessions.userId, owner.id)');
  expect(script).toContain('eq(boardroomSessions.isActive, true)');
  expect(script).toContain('manifest.ownerId !== owner.id');
  expect(script).toContain('reviewOwnedVaultArtifact');
  expect(script).toContain('check.computedSha256 !== digest');
  expect(script).toContain('getOwnedVaultDocument(id, 2147483647)');
  expect(script).not.toMatch(/invokeLLM|execSync|update\(researchSprints\)|update\(autonomyMissions\)/);
});
