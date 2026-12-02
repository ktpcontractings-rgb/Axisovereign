import { describe, expect, it } from "vitest";
import { renderPatentVectorDraft } from "./patentVectorRenderer";
import { PATENT_DRAWING_INPUT_JSON_SCHEMA } from "../shared/patentDrawingInput";

const base = () => ({
  version: 1, figureNumber: 1, title: "Synthetic dispatch fixture", sourceBriefSha256: "a".repeat(64), revision: "test-r1",
  sheet: { format: "Letter", orientation: "portrait" }, referenceRegistry: [],
  nodes: [{ id: "only", shape: "rectangle", x: 40, y: 45, w: 80, h: 25, lines: ["Synthetic"], sourcePassageIds: [], labelOrigin: "drafting-convention" }], edges: [],
});

describe("strict version-isolated patent renderer integration", () => {
  it("preserves the legacy v1 branch and no new collections in normalized v1", () => {
    const result = renderPatentVectorDraft(base());
    expect(result.preflight.rendererVersion).toBe("bounded-vector-v1");
    expect(result.scene.version).toBe(1);
    expect(result.scene).not.toHaveProperty("frames");
    expect(result.scene).not.toHaveProperty("annotations");
    expect(renderPatentVectorDraft(result.scene)).toEqual(result);
  });
  it("dispatches an explicit version2 into an independent renderer", () => {
    const scene = { ...base(), version: 2, frames: [], brackets: [], annotations: [] };
    const result = renderPatentVectorDraft(scene);
    expect(result.preflight.rendererVersion).toBe("bounded-vector-v2");
    expect(result.scene.version).toBe(2);
    expect(renderPatentVectorDraft(result.scene)).toEqual(result);
  });
  it("never silently upgrades version1 to accept version2 fields", () => {
    expect(() => renderPatentVectorDraft({ ...base(), frames: [] })).toThrow();
  });
  it("rejects unknown/string versions and raw SVG", () => {
    expect(() => renderPatentVectorDraft({ ...base(), version: 3 })).toThrow();
    expect(() => renderPatentVectorDraft({ ...base(), version: "2" })).toThrow();
    expect(() => renderPatentVectorDraft("<svg/>" )).toThrow();
  });
  it("publishes two independently strict schemas rather than relaxing legacy schema extras", () => {
    const schemas = PATENT_DRAWING_INPUT_JSON_SCHEMA.anyOf as any[];
    expect(schemas).toHaveLength(2);
    expect(schemas.every(schema => schema.additionalProperties === false)).toBe(true);
    expect(schemas[0].properties.version.const).toBe(1);
    expect(schemas[1].properties.version.const).toBe(2);
  });
  it("does not convert either renderer into professional or semantic approval", () => {
    for (const version of [1, 2]) {
      const result = renderPatentVectorDraft({ ...base(), version });
      expect(result.preflight.semanticApproval).toBe(false);
      expect(result.preflight.usptoAcceptance).toBe(false);
      expect(result.preflight.checks.completeGeometryInspection).toBe(false);
    }
  });
});
