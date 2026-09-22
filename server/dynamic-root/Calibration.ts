import type { Point3 } from "./TDAMathProxy";

export interface CalibrationResult {
  peakStressFactor: number;
  estimatedLoadBearingCapacityPsi: number;
  meetsNumericTargetEstimate: boolean;
  structuralDefectIndices: number[];
  method: "sequence-geometry-heuristic";
  physicalValidation: "not-performed";
}

export const CalibrationEngine = {
  analyzeLatticeIntegrity(vertices: Point3[], targetPsi = 15_000): CalibrationResult {
    let totalStress = 0;
    let maxStress = 0;
    const defects: number[] = [];
    for (let i = 0; i < vertices.length; i++) {
      let nodeStress = 0;
      let neighborCount = 0;
      for (let j = 0; j < vertices.length; j++) {
        if (i === j) continue;
        const distance = Math.hypot(vertices[i][0] - vertices[j][0], vertices[i][1] - vertices[j][1], vertices[i][2] - vertices[j][2]);
        if (distance > 0 && distance < 2) { nodeStress += Math.abs(vertices[i][2] - vertices[j][2]) / distance; neighborCount++; }
      }
      const local = neighborCount ? nodeStress / neighborCount : 0;
      totalStress += local; maxStress = Math.max(maxStress, local); if (local > 1.85) defects.push(i);
    }
    const average = totalStress / Math.max(1, vertices.length);
    const estimate = Math.round(15_000 / (1 + average * 0.15));
    return { peakStressFactor: Number(maxStress.toFixed(4)), estimatedLoadBearingCapacityPsi: estimate, meetsNumericTargetEstimate: estimate >= targetPsi, structuralDefectIndices: defects, method: "sequence-geometry-heuristic", physicalValidation: "not-performed" };
  },
};
