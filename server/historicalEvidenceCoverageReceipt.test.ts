import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8');

describe('historical evidence coverage receipt', () => {
  it('keeps row-level indexing separate from count-only preserved dump categories', () => {
    const script = read('scripts/register-historical-evidence-index-20261018.ts');
    expect(script).toContain('Source-dump count-only boundary');
    expect(script).toContain('individual rows for the following categories are not restored');
    expect(script).toContain("ORIGINAL_NEON_REMAINING_DOMAIN_COUNTS_2026-09-04.json");
    expect(script).toContain("countOnly");
  });

  it('requires owner scope, audited verification of the generated receipt, and never retrieves original bodies or artifacts', () => {
    const script = read('scripts/register-historical-evidence-index-20261018.ts');
    expect(script).toContain('getUserByOpenId(ENV.ownerOpenId)');
    expect(script).toContain("eq(boardroomSessions.userId, owner.id)");
    expect(script).toContain("reviewOwnedVaultArtifact");
    expect(script).toContain("getOwnedVaultDocument(vaultId, 2147483647)");
    expect(script).toContain('sourceBodiesCopied: false');
    expect(script).toContain('sourceArtifactBytesRetrieved: false');
    expect(script).toContain('historicalDigestRecomputed: false');
    expect(script).not.toMatch(/storageGet|invokeLLM|execSync/);
  });
});
