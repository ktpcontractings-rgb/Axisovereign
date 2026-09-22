export type CalibrationDisplayResult = {
  peakStressFactor: number;
  estimatedLoadBearingCapacityPsi: number;
  meetsNumericTargetEstimate: boolean;
  structuralDefectIndices: number[];
  method: "sequence-geometry-heuristic";
  physicalValidation: "not-performed";
};

export function CalibrationPanel({ result, targetPsi = 15_000 }: { result: CalibrationDisplayResult; targetPsi?: number }) {
  return <section aria-label="Dynamic Root calibration preview" className="rounded border border-amber-500/30 bg-black/70 p-4 text-sm text-slate-200">
    <h3 className="font-semibold text-amber-300">Calibration Preview</h3>
    <dl className="mt-3 grid grid-cols-2 gap-2">
      <dt>Target</dt><dd>{targetPsi.toLocaleString()} PSI (owner-supplied target)</dd>
      <dt>Heuristic estimate</dt><dd>{result.estimatedLoadBearingCapacityPsi.toLocaleString()} PSI</dd>
      <dt>Peak factor</dt><dd>{result.peakStressFactor}</dd>
      <dt>Physical validation</dt><dd>{result.physicalValidation}</dd>
    </dl>
    <p className="mt-3 text-xs text-amber-200">This mathematical heuristic is not FEA, test evidence, a safety certification, or proof of load-bearing capacity.</p>
  </section>;
}
