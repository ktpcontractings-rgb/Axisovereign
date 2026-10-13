import { z } from "zod";

export const INTAKE_MAX_BYTES = 5 * 1024 * 1024;
export const INTAKE_MANIFEST_MAX_BYTES = 65536;
export const clientManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    runtime: z
      .object({
        name: z.string().trim().min(1).max(80),
        version: z
          .string()
          .trim()
          .regex(
            /^\d+\.\d+(?:\.\d+)?(?:[-+._a-zA-Z0-9]*)$/,
            "Use an exact runtime version.",
          ),
        platform: z.string().trim().min(1).max(120),
      })
      .strict(),
    dependencies: z
      .array(
        z
          .object({
            name: z
              .string()
              .trim()
              .regex(/^[a-zA-Z0-9@][a-zA-Z0-9@/._-]{0,119}$/),
            version: z
              .string()
              .trim()
              .regex(
                /^\d+\.\d+(?:\.\d+)?(?:[-+._a-zA-Z0-9]*)$/,
                "Pin each dependency to an exact version; ranges are not accepted.",
              ),
          })
          .strict(),
      )
      .max(100),
    source: z
      .object({
        revision: z.string().trim().min(1).max(160),
        units: z.string().trim().max(40).optional(),
        generator: z.string().trim().max(256).optional(),
      })
      .strict(),
    expectedArtifactSha256: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/)
      .optional(),
    evidenceReferences: z
      .array(
        z
          .object({
            vaultDocumentId: z.number().int().positive(),
          })
          .strict(),
      )
      .max(2)
      .optional(),
    environmentVariables: z
      .array(z.string().regex(/^[A-Z_][A-Z0-9_]{0,79}$/))
      .max(100)
      .optional(),
  })
  .strict();
export type ClientManifest = z.infer<typeof clientManifestSchema>;
export const intakeSubmitSchema = z
  .object({
    requestKey: z.string().uuid(),
    fileName: z.string().trim().min(1).max(180),
    fileContent: z
      .string()
      .min(4)
      .max(4 * Math.ceil(INTAKE_MAX_BYTES / 3)),
    clientReference: z.string().trim().min(1).max(120),
    tier: z.enum(["forensic", "digital_thread", "qualification"]),
    domain: z.enum(["manufacturing", "cryptology", "general"]),
    manifestText: z.string().max(INTAKE_MANIFEST_MAX_BYTES).default(""),
  })
  .strict();
export type IntakeSubmit = z.infer<typeof intakeSubmitSchema>;
export const INTAKE_REVIEW_BOUNDARY =
  "Received and hashed, not approved. Dependencies are declared, not installed or executed. Suggested reviewers are queue metadata, not acknowledged reviews. SHA-256 is a digest, not a signature, proof of authorship, tamper prevention, or qualification.";
export const INTAKE_EXAMPLE_MANIFEST = {
  schemaVersion: 1,
  runtime: { name: "python", version: "3.11.9", platform: "linux" },
  dependencies: [
    { name: "numpy", version: "1.26.4" },
    { name: "fpylll", version: "0.6.4" },
  ],
  source: {
    revision: "REPLACE_WITH_COMMIT_OR_REVISION",
    units: "mm",
    generator: "generator.py",
  },
};
