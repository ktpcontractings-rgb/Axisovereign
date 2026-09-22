export type Point3 = [number, number, number];

export class TDAMathProxy {
  private static euclideanDistance(p1: Point3, p2: Point3): number {
    return Math.hypot(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]);
  }

  static generatePointCloud(weave: number[], runningPrimeDensity: number[]): Point3[] {
    if (weave.length !== runningPrimeDensity.length) throw new Error("Weave and density arrays must have equal length.");
    return weave.map((value, index) => [value, index, runningPrimeDensity[index]]);
  }

  static computePersistenceHeights(points: Point3[]): number[] {
    if (points.length < 2) return [];
    const inTree = new Array(points.length).fill(false);
    const minDistance = new Array(points.length).fill(Number.POSITIVE_INFINITY);
    inTree[0] = true;
    for (let i = 1; i < points.length; i++) minDistance[i] = this.euclideanDistance(points[0], points[i]);
    const heights: number[] = [];
    for (let step = 1; step < points.length; step++) {
      let nextNode = -1;
      let minEdge = Number.POSITIVE_INFINITY;
      for (let i = 0; i < points.length; i++) if (!inTree[i] && minDistance[i] < minEdge) { minEdge = minDistance[i]; nextNode = i; }
      if (nextNode < 0) break;
      inTree[nextNode] = true;
      heights.push(minEdge);
      for (let i = 0; i < points.length; i++) if (!inTree[i]) minDistance[i] = Math.min(minDistance[i], this.euclideanDistance(points[nextNode], points[i]));
    }
    return heights;
  }
}
