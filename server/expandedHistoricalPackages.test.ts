import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../docs/validation-packages');
const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
for (const [kind, lines, gapFile, previous] of [
  ['experimental-pqc-v2', ['cryptographic'], 'expanded-validation-gaps.json', 'AXI-PQC-VALIDATION-20261018-v1'],
  ['lattice-materials-v2', ['lattice', 'materials'], 'expanded-qualification-gaps.json', 'AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v1'],
] as const) {
  describe(`${kind} expanded metadata package`, () => {
    const folder = path.join(root, kind);
    const manifest = JSON.parse(readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
    const inventory = JSON.parse(readFileSync(path.join(folder, 'expanded-register-inventory.json'), 'utf8'));
    it('has exactly the bounded metadata members, matching digests, and a distinct v2 identity', () => {
      expect(manifest).toMatchObject({ version: '2.0.0', packageKind: kind, previousPackage: previous, classification: 'internal-only', status: 'pending_independent_review', sourceBodiesIncluded: false, sourceArtifactBytesRetrieved: false, historicalDigestsRecomputed: false, externalReleaseAuthorized: false });
      expect(readdirSync(folder).sort()).toEqual(['README.md', gapFile, 'expanded-register-inventory.json', 'source-file-inventory.json', 'review-request.json', 'manifest.json', 'SHA256SUMS.txt'].sort());
      for (const member of manifest.members) {
        const bytes = readFileSync(path.join(folder, member.path));
        expect(bytes.length).toBe(member.bytes);
        expect(sha(bytes)).toBe(member.sha256);
      }
    });
    it('includes only routed product-line metadata and preserves original record fields without source bodies or access locators', () => {
      expect(inventory).toMatchObject({ packageKind: kind, previousPackage: previous, sourceBodiesIncluded: false, sourceArtifactBytesRetrieved: false, historicalDigestsRecomputed: false });
      expect(inventory.recordCount).toBe(inventory.records.length);
      for (const row of inventory.records) {
        expect((lines as readonly string[]).includes(row.productLine)).toBe(true);
        expect(row).toMatchObject({ sourceBodyIncluded: false, artifactBytesRetrievedForThisPackage: false });
        expect(row).not.toHaveProperty('storageKey');
        expect(row).not.toHaveProperty('storageUrl');
        expect(row).not.toHaveProperty('content');
      }
    });
  });
}

it('keeps v2 generation deterministic, owner-scoped, non-executing and non-releasing', () => {
  const generator = readFileSync(path.resolve(import.meta.dirname, '../scripts/generate-expanded-validation-packages-20261018.ts'), 'utf8');
  const assembler = readFileSync(path.resolve(import.meta.dirname, '../scripts/assemble-expanded-validation-packages-20261018.py'), 'utf8');
  expect(generator).toContain('getUserByOpenId(ENV.ownerOpenId)');
  expect(generator).toContain('sourceBodiesIncluded: false');
  expect(generator).toContain('sourceArtifactBytesRetrieved: false');
  expect(generator).toContain('historicalDigestsRecomputed: false');
  expect(generator).not.toMatch(/invokeLLM|execSync|storageGet|storagePut/);
  expect(assembler).toContain("record['sourceBodyIncluded']");
  expect(assembler).toContain("record['artifactBytesRetrievedForThisPackage']");
  expect(assembler).toContain("externalReleaseAuthorized':False");
});
