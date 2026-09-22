import { generateLatticeMatrix } from "../server/dynamic-root/LatticeMatrix";

const rows = Number(process.argv[2] ?? 100);
const columns = Number(process.argv[3] ?? 1000);
const result = generateLatticeMatrix(rows, columns);
console.log(JSON.stringify({
  rows: result.rows,
  columns: result.columns,
  symbols: result.sequence.length,
  parameters: result.parameters,
  symbolCounts: result.symbolCounts,
  primeDensityPercent: result.primeDensityPercent,
  shannonEntropyBitsPerSymbol: result.shannonEntropyBitsPerSymbol,
  theoreticalEntropyCeilingBitsPerSymbol: result.theoreticalEntropyCeilingBitsPerSymbol,
}, null, 2));
