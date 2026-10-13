import { createHash } from "node:crypto";
import {
  clientManifestSchema,
  INTAKE_MAX_BYTES,
  INTAKE_MANIFEST_MAX_BYTES,
  INTAKE_REVIEW_BOUNDARY,
  type IntakeSubmit,
} from "../shared/clientIntake";
import { readBoundedZip } from "./boundedZipReview";

export class IntakeValidationError extends Error {}
export const intakeHash = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value))
    return "[" + value.map(canonicalJson).join(",") + "]";
  if (value !== null && typeof value === "object")
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonicalJson((value as Record<string, unknown>)[k]),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
const secretPattern =
  /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\b(?:sk_live_|sk_test_|ghp_|github_pat_)[a-zA-Z0-9_]{12,}|(?:password|api[_-]?key|access[_-]?token|secret)["']?\s*[=:]\s*["']?[^\s"',;]{8,}/i;
const protectedPath =
  /(?:^|\/)(?:\.env(?:\.[^/]*)?|id_rsa|id_ed25519|credentials(?:\.[^/]*)?|[^/]*private[_-]?key[^/]*)$/i;
export function parseClientManifest(text: string) {
  if (Buffer.byteLength(text, "utf8") > INTAKE_MANIFEST_MAX_BYTES)
    throw new IntakeValidationError("Manifest exceeds 64 KiB.");
  if (secretPattern.test(text))
    throw new IntakeValidationError(
      "Manifest appears to contain credentials; provide variable names only.",
    );
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new IntakeValidationError("Manifest must be valid JSON.");
  }
  const parsed = clientManifestSchema.safeParse(value);
  if (!parsed.success)
    throw new IntakeValidationError(
      "Manifest invalid: " +
        parsed.error.issues
          .slice(0, 4)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
    );
  const names = parsed.data.dependencies.map((d) =>
    d.name.toLowerCase().replace(/[-_.]+/g, "-"),
  );
  if (new Set(names).size !== names.length)
    throw new IntakeValidationError(
      "Manifest contains duplicate dependency names.",
    );
  return parsed.data;
}
export function prepareClientIntake(input: IntakeSubmit) {
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9._ -]{0,179}$/.test(input.fileName) ||
    input.fileName.includes("..") ||
    protectedPath.test(input.fileName)
  )
    throw new IntakeValidationError(
      "Use a plain filename without paths, parent traversal, or credential filenames.",
    );
  if (input.fileContent.length > 4 * Math.ceil(INTAKE_MAX_BYTES / 3))
    throw new IntakeValidationError("Artifact must be 1 byte–5 MiB.");
  if (
    input.fileContent.length % 4 !== 0 ||
    /[^A-Za-z0-9+/=]/.test(input.fileContent)
  )
    throw new IntakeValidationError(
      "Upload must use canonical Base64, without a data URL.",
    );
  const bytes = Buffer.from(input.fileContent, "base64");
  if (
    bytes.length < 1 ||
    bytes.length > INTAKE_MAX_BYTES ||
    bytes.toString("base64") !== input.fileContent
  )
    throw new IntakeValidationError("Artifact must be 1 byte–5 MiB.");
  const digest = intakeHash(bytes),
    isZip =
      /\.zip$/i.test(input.fileName) ||
      bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  const warnings: string[] = [
    "Secret screening is limited pattern detection, not a malware scan. No submitted code or machine instructions were executed.",
  ];
  let embedded: string | undefined;
  let inventory: Array<{ name: string; bytes: number; sha256: string }>;
  if (isZip) {
    let entries;
    try {
      entries = readBoundedZip(bytes);
    } catch (e) {
      throw new IntakeValidationError(
        e instanceof Error ? e.message : "ZIP rejected.",
      );
    }
    const files = entries.filter((e) => !e.directory);
    if (!files.length)
      throw new IntakeValidationError("ZIP must contain at least one file.");
    for (const e of files) {
      if (protectedPath.test(e.name))
        throw new IntakeValidationError(
          "Archive includes a credential filename. Remove secret files before upload.",
        );
      if (/\.(zip|tar|gz|7z|rar)$/i.test(e.name))
        throw new IntakeValidationError("Nested archives are not accepted.");
      if (secretPattern.test(e.bytes.toString("utf8")))
        throw new IntakeValidationError(
          "Archive appears to contain credentials. Remove secrets before upload.",
        );
    }
    const manifests = files.filter(
      (e) => e.name.toLowerCase() === "manifest.json",
    );
    if (manifests.length > 1)
      throw new IntakeValidationError(
        "Only one root manifest.json is allowed.",
      );
    if (manifests[0]) {
      if (manifests[0].byteSize > INTAKE_MANIFEST_MAX_BYTES)
        throw new IntakeValidationError("Embedded manifest exceeds 64 KiB.");
      embedded = manifests[0].bytes.toString("utf8");
    }
    inventory = files.map((e) => ({
      name: e.name,
      bytes: e.byteSize,
      sha256: intakeHash(e.bytes),
    }));
  } else {
    if (secretPattern.test(bytes.toString("utf8")))
      throw new IntakeValidationError(
        "Artifact appears to contain credentials. Remove secrets before upload.",
      );
    inventory = [{ name: input.fileName, bytes: bytes.length, sha256: digest }];
  }
  const manifestText = input.manifestText.trim()
    ? input.manifestText
    : embedded;
  if (!manifestText)
    throw new IntakeValidationError(
      "Provide a JSON manifest, or a ZIP containing root manifest.json.",
    );
  const manifest = parseClientManifest(manifestText);
  if (
    embedded &&
    input.manifestText.trim() &&
    canonicalJson(parseClientManifest(embedded)) !== canonicalJson(manifest)
  )
    throw new IntakeValidationError(
      "Sidecar and embedded manifests disagree. Submit a single consistent manifest.",
    );
  if (
    manifest.expectedArtifactSha256 &&
    manifest.expectedArtifactSha256.toLowerCase() !== digest
  )
    throw new IntakeValidationError(
      "Declared artifact SHA-256 does not match uploaded bytes.",
    );
  if (
    /replace|unknown|pending|tbd|to.be.determined/i.test(
      manifest.source.revision,
    )
  )
    warnings.push(
      "Source revision is a placeholder; authoritative revision still required.",
    );
  if (
    input.domain === "manufacturing" &&
    (!manifest.source.units || /unknown|tbd/i.test(manifest.source.units))
  )
    warnings.push("Manufacturing units are missing or unresolved.");
  if (!manifest.dependencies.length)
    warnings.push(
      "No dependencies declared. Confirm whether the artifact is dependency-free.",
    );
  const manifestBytes = Buffer.from(canonicalJson(manifest) + "\n", "utf8");
  const manifestState =
    warnings.length > 1 ? ("incomplete" as const) : ("complete" as const);
  const domainReviewers =
    input.domain === "manufacturing"
      ? ["lattice-engineer", "archimedes", "legal-ops-director"]
      : input.domain === "cryptology"
        ? ["archimedes", "cassandra-voss", "legal-ops-director"]
        : ["archimedes", "cassandra-voss"];
  const reviewerSlugs = ["research-retrieval-agent", ...domainReviewers];
  const fingerprint = intakeHash(
    canonicalJson({
      artifactSha256: digest,
      fileName: input.fileName,
      clientReference: input.clientReference,
      domain: input.domain,
      tier: input.tier,
      manifest,
    }),
  );
  return {
    bytes,
    artifactSha256: digest,
    manifest,
    manifestBytes,
    manifestSha256: intakeHash(manifestBytes),
    manifestState,
    warnings,
    reviewerSlugs,
    inventory,
    fingerprint,
    reviewBoundary: INTAKE_REVIEW_BOUNDARY,
  };
}
