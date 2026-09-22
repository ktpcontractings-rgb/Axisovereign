import { TDAMathProxy, type Point3 } from "./TDAMathProxy";

export type DynamicRootPipelineResult = {
  sequenceLength: number;
  weave: number[];
  runningPrimeDensity: number[];
  primeDensity: number;
  pointCloud: Point3[];
  persistenceHeights: number[];
  maxPersistenceHeight: number;
  physicalValidation: "not-performed";
};

export class DynamicRootMonolith {
  constructor(public readonly N = 10_000) {
    if (!Number.isInteger(N) || N < 2 || N > 10_000) throw new Error("N must be an integer from 2 through 10,000.");
  }

  tanSource() { return Array.from({ length: this.N }, (_, i) => Math.floor(10 * Math.abs(Math.tan(i))) % 10); }

  phiSource() {
    const phi = 1.6180339887;
    let cumulative = 0;
    return Array.from({ length: this.N }, (_, i) => { cumulative += Math.pow(1 / phi, i); return Math.floor(10 * cumulative) % 10; });
  }

  weaveBase(source: number[], extension: number[]) {
    if (source.length < this.N || extension.length < this.N) throw new Error("Source arrays are shorter than N.");
    return Array.from({ length: this.N }, (_, i) => ((source[i] - extension[i]) % 10 + 10) % 10);
  }

  primeDensity(weave: number[]) {
    const primes = new Set([2, 3, 5, 7]);
    return weave.slice(0, this.N).filter(value => primes.has(value)).length / this.N * 100;
  }

  runPipeline(): DynamicRootPipelineResult {
    const weave = this.weaveBase(this.tanSource(), this.phiSource());
    const primes = new Set([2, 3, 5, 7]);
    let count = 0;
    const runningPrimeDensity = weave.map((value, index) => { if (primes.has(value)) count++; return count / (index + 1) * 100; });
    const pointCloud = TDAMathProxy.generatePointCloud(weave, runningPrimeDensity);
    const persistenceHeights = TDAMathProxy.computePersistenceHeights(pointCloud);
    return { sequenceLength: this.N, weave, runningPrimeDensity, primeDensity: this.primeDensity(weave), pointCloud, persistenceHeights, maxPersistenceHeight: persistenceHeights.length ? Math.max(...persistenceHeights) : 0, physicalValidation: "not-performed" };
  }
}
