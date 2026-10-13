import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import {
  INTAKE_EXAMPLE_MANIFEST,
  INTAKE_MAX_BYTES,
  intakeSubmitSchema,
} from "../shared/clientIntake";
import {
  canonicalJson,
  intakeHash,
  parseClientManifest,
  prepareClientIntake,
} from "./clientIntakeValidation";
import { zipCrc32 } from "./boundedZipReview";
const manifest = {
  ...INTAKE_EXAMPLE_MANIFEST,
  source: { revision: "commit-abc123", units: "mm", generator: "generator.py" },
};
const input = (overrides = {}) =>
  intakeSubmitSchema.parse({
    requestKey: "c0ab9acd-96d1-4f9b-b170-67e1554da3d5",
    fileName: "artifact.py",
    fileContent: Buffer.from("# inspection only\n").toString("base64"),
    clientReference: "SYNTHETIC-TEST",
    tier: "forensic",
    domain: "manufacturing",
    manifestText: JSON.stringify(manifest),
    ...overrides,
  });
function zip(entries: Array<{ name: string; content: string }>) {
  const locals: Buffer[] = [],
    centrals: Buffer[] = [];
  let offset = 0;
  for (const { name, content } of entries) {
    const nameBytes = Buffer.from(name),
      b = Buffer.from(content),
      packed = deflateRawSync(b),
      crc = zipCrc32(b);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50);
    l.writeUInt16LE(20, 4);
    l.writeUInt16LE(8, 8);
    l.writeUInt32LE(crc, 14);
    l.writeUInt32LE(packed.length, 18);
    l.writeUInt32LE(b.length, 22);
    l.writeUInt16LE(nameBytes.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(packed.length, 20);
    c.writeUInt32LE(b.length, 24);
    c.writeUInt16LE(nameBytes.length, 28);
    c.writeUInt32LE(offset, 42);
    locals.push(l, nameBytes, packed);
    centrals.push(c, nameBytes);
    offset += l.length + nameBytes.length + packed.length;
  }
  const central = Buffer.concat(centrals),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}
describe("bounded nonexecuting client intake", () => {
  it("hashes actual bytes and canonical manifest independently", () => {
    const p = prepareClientIntake(input());
    expect(p.artifactSha256).toBe(
      intakeHash(Buffer.from("# inspection only\n")),
    );
    expect(p.manifestSha256).toBe(intakeHash(p.manifestBytes));
    expect(p.manifestState).toBe("complete");
    expect(p.inventory).toEqual([
      { name: "artifact.py", bytes: 18, sha256: p.artifactSha256 },
    ]);
    expect(p.reviewBoundary).toContain("not approved");
  });
  it("produces stable fingerprints irrespective of manifest object ordering", () => {
    const a = prepareClientIntake(input()),
      b = prepareClientIntake(
        input({
          manifestText: JSON.stringify({
            source: manifest.source,
            dependencies: manifest.dependencies,
            runtime: manifest.runtime,
            schemaVersion: 1,
          }),
        }),
      );
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(canonicalJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
  });
  it("records placeholder revision as incomplete, never as reviewed", () => {
    const p = prepareClientIntake(
      input({ manifestText: JSON.stringify(INTAKE_EXAMPLE_MANIFEST) }),
    );
    expect(p.manifestState).toBe("incomplete");
    expect(p.warnings.join(" ")).toContain("placeholder");
  });
  it.each(["../evil.py", "/evil.py", "dir/code.py", ".env", "id_rsa"])(
    "rejects unsafe filename %s",
    (fileName) => {
      expect(() => prepareClientIntake(input({ fileName }))).toThrow();
    },
  );
  it.each(["!!!!", "data:text/plain;base64,YQ==", "YR==", "YQ==\n"])(
    "rejects malformed or noncanonical Base64 %s",
    (fileContent) => {
      expect(() => prepareClientIntake(input({ fileContent }))).toThrow();
    },
  );
  it("rejects over-size bytes before archive parsing", () => {
    expect(() =>
      prepareClientIntake({
        ...input(),
        fileContent: Buffer.alloc(INTAKE_MAX_BYTES + 1).toString("base64"),
      }),
    ).toThrow("1 byte–5 MiB");
  });
  it("requires valid JSON, exact versions, no unknown fields or duplicate names", () => {
    expect(() => parseClientManifest("{")).toThrow("valid JSON");
    expect(() =>
      parseClientManifest(
        JSON.stringify({
          ...manifest,
          dependencies: [{ name: "numpy", version: ">=1.0" }],
        }),
      ),
    ).toThrow("exact version");
    expect(() =>
      parseClientManifest(
        JSON.stringify({
          ...manifest,
          dependencies: [
            { name: "NumPy", version: "1.0.0" },
            { name: "numpy", version: "2.0.0" },
          ],
        }),
      ),
    ).toThrow("duplicate");
    expect(() =>
      parseClientManifest(JSON.stringify({ ...manifest, runCommand: "evil" })),
    ).toThrow("Manifest invalid");
  });
  it("rejects credential-like content before storage", () => {
    expect(() =>
      prepareClientIntake(
        input({
          fileContent: Buffer.from('api_key="1234567890abcdef"').toString(
            "base64",
          ),
        }),
      ),
    ).toThrow("credentials");
    expect(() =>
      parseClientManifest(
        JSON.stringify({ ...manifest, password: "1234567890abcdef" }),
      ),
    ).toThrow("credentials");
  });
  it("checks the optional declared digest against the artifact bytes", () => {
    expect(() =>
      prepareClientIntake(
        input({
          manifestText: JSON.stringify({
            ...manifest,
            expectedArtifactSha256: "0".repeat(64),
          }),
        }),
      ),
    ).toThrow("does not match");
  });
  it("reads a root manifest and member digests without filesystem extraction", () => {
    const bytes = zip([
      { name: "manifest.json", content: JSON.stringify(manifest) },
      { name: "generator.py", content: "# not executed" },
    ]);
    const p = prepareClientIntake(
      input({
        fileName: "package.zip",
        fileContent: bytes.toString("base64"),
        manifestText: "",
      }),
    );
    expect(p.inventory).toHaveLength(2);
    expect(p.inventory[1].sha256).toBe(intakeHash("# not executed"));
  });
  it("rejects embedded/sidecar disagreement rather than guessing", () => {
    const bytes = zip([
      {
        name: "manifest.json",
        content: JSON.stringify({
          ...manifest,
          source: { revision: "different" },
        }),
      },
    ]);
    expect(() =>
      prepareClientIntake(
        input({
          fileName: "package.zip",
          fileContent: bytes.toString("base64"),
        }),
      ),
    ).toThrow("disagree");
  });
  it.each(["../manifest.json", "backup.zip", ".env"])(
    "rejects unsafe ZIP entry %s",
    (name) => {
      const bytes = zip([{ name, content: "hello" }]);
      expect(() =>
        prepareClientIntake(
          input({
            fileName: "package.zip",
            fileContent: bytes.toString("base64"),
          }),
        ),
      ).toThrow();
    },
  );
  it("rejects missing manifest and corrupt archive", () => {
    expect(() => prepareClientIntake(input({ manifestText: "" }))).toThrow(
      "Provide a JSON manifest",
    );
    expect(() =>
      prepareClientIntake(input({ fileName: "package.zip" })),
    ).toThrow();
  });
  it("rejects supplied ownership or review-status fields in the input contract", () => {
    expect(() => input({ ownerId: 999, status: "approved" })).toThrow();
  });
});
