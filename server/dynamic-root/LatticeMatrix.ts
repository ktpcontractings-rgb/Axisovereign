const PHI = (1 + Math.sqrt(5)) / 2;
const PRIME_DIGITS = new Set([2, 3, 5, 7]);

export const BALANCED_PHI_PARAMETERS = Object.freeze({
  mode: "balanced_phi_source" as const,
  phi: PHI,
  phase: 0.175,
  buckets: [2, 3, 6, 4] as const,
  securityStatus: "experimental-deterministic-load-test-input-not-a-private-key-generator" as const,
});

export type LatticeMatrixResult = {
  matrix: number[][];
  sequence: number[];
  rows: number;
  columns: number;
  symbolCounts: Record<string, number>;
  primeDensityPercent: number;
  shannonEntropyBitsPerSymbol: number;
  theoreticalEntropyCeilingBitsPerSymbol: 2;
  parameters: typeof BALANCED_PHI_PARAMETERS;
};

function fractionalPart(value: number) {
  return value - Math.floor(value);
}

export function balancedPhiSource(length: number): number[] {
  if (!Number.isInteger(length) || length < 1 || length > 1_000_000) {
    throw new Error("length must be an integer from 1 through 1,000,000");
  }
  const { phase, buckets } = BALANCED_PHI_PARAMETERS;
  return Array.from({ length }, (_, n) => {
    const rotation = fractionalPart((n + 1) * PHI + phase);
    const bucketIndex = Math.min(buckets.length - 1, Math.floor(rotation * buckets.length));
    return buckets[bucketIndex];
  });
}

export function shannonEntropy(sequence: readonly number[]): number {
  if (!sequence.length) return 0;
  const counts = new Map<number, number>();
  for (const symbol of sequence) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const probability = count / sequence.length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
}

export function primeDensity(sequence: readonly number[]): number {
  if (!sequence.length) return 0;
  return sequence.filter(symbol => PRIME_DIGITS.has(symbol)).length / sequence.length * 100;
}

export function generateLatticeMatrix(rows: number, columns: number): LatticeMatrixResult {
  if (!Number.isInteger(rows) || rows < 1) throw new Error("rows must be a positive integer");
  if (!Number.isInteger(columns) || columns < 1) throw new Error("columns must be a positive integer");
  const length = rows * columns;
  if (!Number.isSafeInteger(length) || length > 1_000_000) throw new Error("matrix size must not exceed 1,000,000 symbols");
  const sequence = balancedPhiSource(length);
  const matrix = Array.from({ length: rows }, (_, row) => sequence.slice(row * columns, (row + 1) * columns));
  const symbolCounts: Record<string, number> = {};
  for (const symbol of sequence) symbolCounts[symbol] = (symbolCounts[symbol] ?? 0) + 1;
  return {
    matrix,
    sequence,
    rows,
    columns,
    symbolCounts,
    primeDensityPercent: primeDensity(sequence),
    shannonEntropyBitsPerSymbol: shannonEntropy(sequence),
    theoreticalEntropyCeilingBitsPerSymbol: 2,
    parameters: BALANCED_PHI_PARAMETERS,
  };
}
