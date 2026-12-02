import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { analyzeStlGeometry } from '../server/stlGeometryReview';

// Local read-only comparison; no agent handoff, DB call, repair, or gate approval.
const root = path.resolve('server/fixtures/mesh-regression');
const manifestPath = path.join(root, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const output = process.argv[2];
if (!output || existsSync(output)) throw new Error('Provide a new, non-existing output JSON path.');
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex');
function differences(actual: any, expected: any, prefix = ''): string[] {
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    return Object.entries(expected).flatMap(([key, value]) => differences(actual?.[key], value, prefix + '.' + key));
  }
  return JSON.stringify(actual) === JSON.stringify(expected) ? [] : [`${prefix}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];
}
const rows = manifest.fixtures.map((fixture: any) => {
  const bytes = readFileSync(path.join(root, fixture.path));
  const problems = [] as string[];
  if (hash(bytes) !== fixture.sha256) problems.push('Fixture hash mismatch');
  let result: any = null;
  let exception: string | null = null;
  try { result = analyzeStlGeometry(bytes); } catch (error) { exception = String(error); }
  if (fixture.expected_rejection_mode === 'throws') {
    if (!exception) problems.push('Expected parser exception');
  } else {
    if (exception) problems.push(`Unexpected parser exception ${exception}`);
    else problems.push(...differences(result, fixture.expected_metrics));
  }
  return { id: fixture.id, path: fixture.path, syntheticRegressionFixture: true, expectedRejection: fixture.expected_rejection,
    matchesHistoricalAssertions: problems.length === 0, problems, exception, measured: result,
    selfIntersectionAssessment: 'not supported by this TypeScript analyzer; see corrected Python validator' };
});
const report = { schema: 'axi-fixture-independent-cross-check/1.0', generatedAt: new Date().toISOString(),
  manifestSha256: hash(readFileSync(manifestPath)), analyzerSha256: hash(readFileSync('server/stlGeometryReview.ts')),
  fixtures: rows.length, matching: rows.filter((r: any) => r.matchesHistoricalAssertions).length, rows,
  g2Approved: false, g3Authorized: false, databaseWrites: false, independentEngineeringReview: false };
mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ output, fixtures: report.fixtures, matching: report.matching, g2Approved: false }));
if (report.matching !== report.fixtures) process.exitCode = 1;
