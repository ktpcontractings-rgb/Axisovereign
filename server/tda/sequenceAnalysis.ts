import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const SCRIPT_PATH = new URL("./dynamic_root.py", import.meta.url).pathname;
const ARTIFACT_SHA256 = "c10cb3e5560742c526c5586d243334a00a1ae7d0e411768208c89300dbb07db7";
const SOURCES = new Set(["sin", "tan", "phi", "powered", "prime"]);
const EXTENSIONS = new Set(["phi_mult", "bitflip", "e_growth", "loop_mod", "void_abs"]);

export type SequenceAnalysisInput = {
  workstream: "drone-infrastructure" | "infrastructure" | "drone" | "bridge-inspection" | "weld-inspection" | "metal-inspection";
  surfaceResolutionMicrons?: number;
  n?: number;
  seed?: number;
  source?: string;
  extension?: string;
};

export async function runTdaSequenceAnalysis(input: SequenceAnalysisInput) {
  const n = Number.isInteger(input.n) ? Math.max(32, Math.min(10_000, input.n as number)) : 10_000;
  const seed = Number.isInteger(input.seed) ? Math.max(-1_000_000, Math.min(1_000_000, input.seed as number)) : 0;
  const source = input.source ?? "sin";
  const extension = input.extension ?? "void_abs";
  if (!SOURCES.has(source)) throw new Error("Unsupported sequence source.");
  if (!EXTENSIONS.has(extension)) throw new Error("Unsupported sequence extension.");

  const startedAt = Date.now();
  const { stdout } = await execFileAsync("python3", [SCRIPT_PATH, "--n", String(n), "--seed", String(seed), "--source", source, "--extension", extension], {
    timeout: 15_000,
    maxBuffer: 256 * 1024,
    windowsHide: true,
  });
  const lines = stdout.trim().split("\n");
  const metrics = JSON.parse(lines.slice(0, -1).join("\n"));
  const first32 = lines.at(-1)?.replace(/^first_32_digits:\s*/, "") ?? "";
  return {
    status: "tda-sequence-analysis-complete" as const,
    reviewOnly: true,
    workstream: input.workstream,
    measurementTarget: {
      surfaceResolutionMicrons: Number.isFinite(input.surfaceResolutionMicrons) ? Math.max(0.01, Math.min(1000, input.surfaceResolutionMicrons as number)) : 0.5,
      status: "target-only-not-measured-by-this-module",
    },
    artifact: {
      file: "dynamic_root.py",
      sha256: ARTIFACT_SHA256,
      sourceBoundary: "owner-supplied module; treated as a separate TDA/sequence-analysis artifact, not the engineering Dynamic Root",
    },
    input: { n, seed, source, extension },
    metrics,
    first32,
    provenance: {
      execution: "server-side-local-python",
      elapsedMs: Date.now() - startedAt,
      artifactDigest: createHash("sha256").update(ARTIFACT_SHA256).digest("hex"),
      externalTransmission: false,
      machineControl: false,
      flightControl: false,
      structuralValidation: false,
      engineeringValidation: false,
      scannerControl: false,
      digitalTwinGeneration: false,
      weldAcceptance: false,
      ndeInstrumentControl: false,
    },
    nextAction: "Use metrics as a bounded analysis layer over an attributable bridge scan or digital-twin pipeline; independently verify scanner calibration, point-cloud registration, and the 0.5-micron surface target.",
  };
}
