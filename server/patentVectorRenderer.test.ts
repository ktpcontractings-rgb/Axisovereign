import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { patentSceneSchema, PATENT_SCENE_JSON_SCHEMA, type PatentScene } from "../shared/patentDrawing";
import { renderPatentVectorDraft } from "./patentVectorRenderer";

// Synthetic only: no owner drawing, source image, actual patent or legal mapping.
function syntheticScene(): PatentScene {
  return {
    version: 1, figureNumber: 2, title: "Synthetic data flow",
    sourceBriefSha256: "a".repeat(64), revision: "r1",
    sheet: { format: "Letter", orientation: "portrait" }, referenceRegistry: [],
    nodes: [
      { id: "input", shape: "rectangle", x: 40, y: 45, w: 50, h: 30,
        lines: ["Input"], sourcePassageIds: ["synthetic-p1"], labelOrigin: "owner-brief" },
      { id: "output", shape: "roundedRect", x: 120, y: 45, w: 50, h: 30,
        lines: ["Output"], sourcePassageIds: ["synthetic-p2"], labelOrigin: "owner-brief" },
    ],
    edges: [{ id: "flow", from: "input", to: "output", points: [{ x: 90, y: 60 }, { x: 120, y: 60 }],
      style: "solid", arrow: "end", label: "Data", labelPosition: { x: 98, y: 53 },
      sourcePassageIds: ["synthetic-p3"], labelOrigin: "drafting-convention" }],
  };
}
function digest(data: string | Buffer) { return createHash("sha256").update(data).digest("hex"); }
function renderModified(change: (scene: PatentScene) => void) {
  const scene = syntheticScene(); change(scene); return renderPatentVectorDraft(scene);
}
function onlyNode() { const scene = syntheticScene(); scene.nodes = [scene.nodes[0]]; scene.edges = []; return scene; }

describe("bounded patent vector draft schema", () => {
  it("accepts a synthetic figure with required per-element provenance", () => {
    const scene = patentSceneSchema.parse(syntheticScene());
    expect(scene.figureNumber).toBe(2);
    expect(scene.nodes[0].sourcePassageIds).toEqual(["synthetic-p1"]);
  });
  it("publishes strict JSON schema with all cardinality bounds", () => {
    const schema = PATENT_SCENE_JSON_SCHEMA as any;
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.nodes.maxItems).toBe(30);
    expect(schema.properties.edges.maxItems).toBe(50);
    expect(schema.properties.nodes.items.additionalProperties).toBe(false);
    expect(schema.properties.edges.items.properties.points.maxItems).toBe(10);
    expect(schema.properties.nodes.items.properties.lines.maxItems).toBe(5);
    expect(schema.properties.nodes.items.properties.sourcePassageIds.maxItems).toBe(5);
    expect(schema.properties.nodes.items.required).toContain("labelOrigin");
    expect(schema.properties.edges.items.required).toContain("sourcePassageIds");
    expect(schema.properties.sheet.additionalProperties).toBe(false);
  });
  it("rejects unknown top-level and nested schema extras including color and raw SVG", () => {
    for (const change of [
      (s: any) => { s.svg = "<svg/>"; },
      (s: any) => { s.nodes[0].color = "red"; },
      (s: any) => { s.nodes[0].strokeWidth = 9; },
      (s: any) => { s.edges[0].points[0].execute = "code"; },
      (s: any) => { s.sheet.width = 1000; },
    ]) {
      const scene: any = syntheticScene(); change(scene);
      expect(() => renderPatentVectorDraft(scene)).toThrow();
    }
  });
  it("rejects raw strings, injected markup, URLs and code instead of parsing them", () => {
    expect(() => renderPatentVectorDraft("<svg onload='alert(1)'/>" )).toThrow();
    for (const text of ["<svg onload='alert(1)'>", "<script>alert(1)</script>", "https://example.com", "data:image/png;base64,123", "javascript:alert(1)", "eval('x')", "const x = 1", "x => x"]) {
      expect(() => renderModified(s => { s.nodes[0].lines = [text]; })).toThrow();
    }
  });
  it("rejects non-ASCII and controls in every human-readable text field", () => {
    for (const text of ["A\nB", "A\tB", "café", "A\u0000", "A\u007f"]) {
      expect(() => renderModified(s => { s.title = text; })).toThrow();
      expect(() => renderModified(s => { s.nodes[0].lines = [text]; })).toThrow();
      expect(() => renderModified(s => { s.edges[0].label = text; })).toThrow();
    }
  });
  it("rejects nonfinite coordinates and dimensions without coercion", () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      expect(() => renderModified(s => { s.nodes[0].x = value; })).toThrow();
      expect(() => renderModified(s => { s.nodes[0].h = value; })).toThrow();
      expect(() => renderModified(s => { s.edges[0].points[0].y = value; })).toThrow();
    }
    const scene: any = syntheticScene(); scene.nodes[0].x = "40";
    expect(() => renderPatentVectorDraft(scene)).toThrow();
  });
  it("requires full source hash, bounded figure number and revision identifier", () => {
    for (const figureNumber of [0, 100, 1.5]) expect(() => renderModified(s => { s.figureNumber = figureNumber; })).toThrow();
    for (const sourceBriefSha256 of ["a".repeat(63), "g".repeat(64), "a".repeat(65)])
      expect(() => renderModified(s => { s.sourceBriefSha256 = sourceBriefSha256; })).toThrow();
    for (const revision of ["r 1", "../r1", "a".repeat(25)]) expect(() => renderModified(s => { s.revision = revision; })).toThrow();
  });
  it("rejects duplicate IDs and unknown graph references", () => {
    expect(() => renderModified(s => { s.nodes[1].id = s.nodes[0].id; })).toThrow(/Duplicate node id/);
    expect(() => renderModified(s => { s.edges.push({ ...s.edges[0] }); })).toThrow(/Duplicate edge id/);
    expect(() => renderModified(s => { s.edges[0].to = "unknown"; })).toThrow(/Unknown to node id/);
    expect(() => renderModified(s => { s.edges[0].from = "unknown"; })).toThrow(/Unknown from node id/);
  });
  it("requires explicit label coordinates and label together", () => {
    expect(() => renderModified(s => { delete s.edges[0].labelPosition; })).toThrow(/supplied together/);
    expect(() => renderModified(s => { delete s.edges[0].label; })).toThrow(/supplied together/);
  });
  it("never invents numeral mappings and requires exact registry correspondence", () => {
    expect(() => renderModified(s => { s.nodes[0].referenceNumeral = "101"; })).toThrow(/exactly match/);
    const draft = renderModified(s => {
      s.nodes[0].referenceNumeral = "101";
      s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }];
    });
    expect(draft.scene.nodes[0].referenceNumeral).toBe("101");
    expect(draft.svg).toContain(">101</text>");
    expect(() => renderModified(s => {
      s.nodes[0].referenceNumeral = "102";
      s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }];
    })).toThrow(/exactly match/);
    expect(() => renderModified(s => { s.referenceRegistry = [{ nodeId: "missing", referenceNumeral: "101" }]; })).toThrow(/Unknown registry/);
    expect(() => renderModified(s => { s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }]; })).toThrow(/exactly match/);
  });
  it("rejects duplicate registry mappings and numerals", () => {
    expect(() => renderModified(s => {
      s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }, { nodeId: "input", referenceNumeral: "102" }];
    })).toThrow(/Duplicate registry node/);
    expect(() => renderModified(s => {
      s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }, { nodeId: "output", referenceNumeral: "101" }];
    })).toThrow(/Duplicate registry reference/);
  });
  it("bounds arrays and demands source mapping provenance without fabricating defaults", () => {
    for (const change of [
      (s: any) => { s.nodes = Array(31).fill(s.nodes[0]); },
      (s: any) => { s.edges = Array(51).fill(s.edges[0]); },
      (s: any) => { s.nodes[0].lines = Array(6).fill("A"); },
      (s: any) => { s.edges[0].points = Array(11).fill({ x: 90, y: 60 }); },
      (s: any) => { s.nodes[0].sourcePassageIds = Array(6).fill("p1"); },
      (s: any) => { delete s.nodes[0].sourcePassageIds; },
      (s: any) => { delete s.edges[0].labelOrigin; },
    ]) {
      const scene: any = syntheticScene(); change(scene);
      expect(() => renderPatentVectorDraft(scene)).toThrow();
    }
  });
});

describe("vector preflight and geometry", () => {
  it("uses revised top25/left25/right15/bottom10 margins and a bottom title reserve", () => {
    const draft = renderPatentVectorDraft(syntheticScene());
    expect(draft.preflight.marginsMm).toEqual({ top: 25, left: 25, right: 15, bottom: 10 });
    expect(draft.preflight.titleReserveMm).toBe(22);
    expect(draft.preflight.font.sizeMm).toBe(4.6);
    expect(draft.preflight.font.approximateCapHeightMm).toBeGreaterThanOrEqual(3.2);
    expect(draft.preflight.strokeMm).toBe(0.35);
    expect(draft.svg).toContain("FIG. 2</text>");
    expect(draft.svg).toContain("1/1</text>");
    expect(draft.svg).toContain("Rev r1</text>");
  });
  it("rejects a node at the bare margin because stroke extends outside it", () => {
    expect(() => renderModified(s => { s.nodes[0].x = 25; })).toThrow(/margins/);
    expect(() => renderModified(s => { s.nodes[0].y = 25; })).toThrow(/margins/);
    const scene = onlyNode(); scene.nodes[0].x = 25.175; scene.nodes[0].y = 25.175;
    expect(renderPatentVectorDraft(scene).preflight.status).toBe("draft");
  });
  it("checks the smaller right margin and the drawing title reserve with stroke extents", () => {
    const scene = onlyNode(); scene.nodes[0].x = 150.725;
    expect(renderPatentVectorDraft(scene).preflight.status).toBe("draft");
    scene.nodes[0].x = 150.726;
    expect(() => renderPatentVectorDraft(scene)).toThrow(/margins/);
    scene.nodes[0].x = 40; scene.nodes[0].y = 217.225;
    expect(renderPatentVectorDraft(scene).preflight.status).toBe("draft");
    scene.nodes[0].y = 217.226;
    expect(() => renderPatentVectorDraft(scene)).toThrow(/title reserve/);
  });
  it("checks edge and label extents, including title reserve", () => {
    expect(() => renderModified(s => { s.edges[0].points = [{ x: 90, y: 60 }, { x: 10, y: 100 }, { x: 120, y: 60 }]; })).toThrow(/margins/);
    expect(() => renderModified(s => { s.edges[0].labelPosition = { x: 199, y: 53 }; })).toThrow(/margins/);
    expect(() => renderModified(s => { s.edges[0].labelPosition = { x: 98, y: 247 }; })).toThrow(/title reserve/);
  });
  it("rejects non-square circles, node overlaps and obviously too-wide or too-tall text", () => {
    expect(() => renderModified(s => { s.nodes[0].shape = "circle"; })).toThrow(/equal w and h/);
    expect(() => renderModified(s => { s.nodes[1].x = 80; })).toThrow(/node overlap/);
    expect(() => renderModified(s => { s.nodes[0].lines = ["W".repeat(70)]; })).toThrow(/text|margins/);
    expect(() => renderModified(s => { s.nodes[0].h = 10; s.nodes[0].lines = ["A", "B", "C"]; })).toThrow(/text does not fit/);
    expect(() => renderModified(s => { s.title = "W".repeat(100); })).toThrow(/figure\/title\/sheet/);
  });
  it("fits text inside the actual circle/diamond/rounded rectangle, not only its bounding box", () => {
    const scene = onlyNode(); Object.assign(scene.nodes[0], { w: 40, h: 40, lines: ["W".repeat(7), "W".repeat(7), "W".repeat(7), "W".repeat(7)] });
    expect(renderPatentVectorDraft(scene).preflight.status).toBe("draft");
    scene.nodes[0].shape = "circle";
    expect(() => renderPatentVectorDraft(scene)).toThrow(/text does not fit/);
    scene.nodes[0].shape = "diamond";
    expect(() => renderPatentVectorDraft(scene)).toThrow(/text does not fit/);
  });
  it("requires edge endpoints at their declared shape boundaries and nonzero segments", () => {
    expect(() => renderModified(s => { s.edges[0].points[0].x = 80; })).toThrow(/boundaries/);
    expect(() => renderModified(s => { s.edges[0].points.splice(1, 0, { ...s.edges[0].points[0] }); })).toThrow(/zero-length/);
    expect(() => renderModified(s => {
      s.edges[0].points = [{ x: 90, y: 60 }, { x: 119, y: 60 }, { x: 120, y: 60 }];
    })).toThrow(/at least 2.8/);
  });
  it("fails reliably detectable proper edge crossings", () => {
    const scene = syntheticScene(); scene.edges[0].arrow = "none";
    scene.nodes.push(
      { ...scene.nodes[0], id: "top", x: 95, y: 30, w: 20, h: 15, lines: ["A"] },
      { ...scene.nodes[0], id: "bottom", x: 95, y: 80, w: 20, h: 15, lines: ["B"] },
    );
    scene.edges.push({ ...scene.edges[0], id: "vertical", from: "top", to: "bottom", points: [{ x: 105, y: 45 }, { x: 105, y: 80 }], label: undefined, labelPosition: undefined });
    expect(() => renderPatentVectorDraft(scene)).toThrow(/proper crossing-edge/);
  });
  it("warns on label/node collision without claiming comprehensive inspection", () => {
    const draft = renderModified(s => { s.edges[0].labelPosition = { x: 45, y: 57 }; });
    expect(draft.preflight.warnings.some(warning => warning.includes("label may overlap node input"))).toBe(true);
    expect(draft.preflight.checks.completeGeometryInspection).toBe(false);
  });
  it("retains unmapped/invented-label provenance for mandatory independent discrepancy review", () => {
    const draft = renderModified(s => { s.nodes[0].sourcePassageIds = []; s.nodes[0].labelOrigin = "unmapped"; });
    expect(draft.scene.nodes[0].sourcePassageIds).toEqual([]);
    expect(draft.preflight.warnings).toContain("Element input: no source passage mapping supplied.");
    expect(draft.preflight.warnings.some(warning => warning.includes("labelOrigin=unmapped"))).toBe(true);
    expect(draft.preflight.semantic).toEqual({ newMatterApproval: false, sourcePassagesVerified: false,
      referenceCorrespondenceApproval: false, independentPerFigureDiscrepancyReviewRequired: true });
    expect(draft.preflight.semanticApproval).toBe(false);
    expect(draft.preflight.usptoAcceptance).toBe(false);
  });
});

describe("deterministic SVG and PDF vector output", () => {
  it("returns valid PDF signature, vector path and text operators, with no raster or color", () => {
    const draft = renderPatentVectorDraft(syntheticScene());
    const pdf = Buffer.from(draft.pdfBase64, "base64").toString("latin1");
    expect(pdf).toMatch(/^%PDF-1\.[0-9]/);
    expect(pdf).toContain("%%EOF");
    expect(pdf).toMatch(/\n[-\d.]+ [-\d.]+ m\n/);
    expect(pdf).toMatch(/\n[-\d.]+ [-\d.]+ l\n/);
    expect(pdf).toContain("(Input) Tj");
    expect(pdf).toContain("/BaseFont /Helvetica");
    expect(pdf).not.toMatch(/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/XObject\s*<<\s*\/|\/Annots|\/JavaScript|\b(?:rg|RG|k|K)\b/);
    expect(draft.svg).not.toMatch(/<image|<script|foreignObject|<filter|<linearGradient|#[0-9a-f]{3,6}|fill="(?:red|gray)"/i);
    expect(draft.svg).toContain('fill="white"');
    expect(draft.svg).toContain('stroke="black"');
    expect(draft.svg).toContain('font-family="Helvetica, Arial, sans-serif" font-size="4.6"');
  });
  it("XML-escapes literal ASCII comparison signs, ampersands and quotes", () => {
    const draft = renderModified(s => { s.nodes[0].lines = ['A < B & C > D "Q\'"']; s.title = 'A & B < C'; });
    expect(draft.svg).toContain("A &lt; B &amp; C &gt; D &quot;Q&apos;&quot;");
    expect(draft.svg).toContain("A &amp; B &lt; C");
    expect(draft.svg).not.toContain('A < B & C > D');
  });
  it("hashes actual UTF-8 SVG, raw PDF bytes and exactly JSON.stringify(normalized scene)", () => {
    const draft = renderPatentVectorDraft(syntheticScene());
    expect(draft.svgSha256).toBe(digest(draft.svg));
    expect(draft.pdfSha256).toBe(digest(Buffer.from(draft.pdfBase64, "base64")));
    expect(draft.sceneSha256).toBe(digest(JSON.stringify(draft.scene)));
    expect(draft.sceneSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(renderPatentVectorDraft(draft.scene)).toEqual(draft);
  });
  it("is independent of time and object/collection ordering, and does not mutate input", () => {
    const source = syntheticScene(); source.nodes[0].sourcePassageIds = ["p2", "p1", "p1"];
    const before = JSON.stringify(source), first = renderPatentVectorDraft(source);
    const reordered = JSON.parse(before) as PatentScene;
    reordered.nodes.reverse(); reordered.nodes[1].sourcePassageIds.reverse(); reordered.sourceBriefSha256 = "A".repeat(64);
    expect(JSON.stringify(source)).toBe(before);
    vi.useFakeTimers(); vi.setSystemTime(new Date("2049-06-07T12:30:00Z"));
    try { expect(renderPatentVectorDraft(reordered)).toEqual(first); } finally { vi.useRealTimers(); }
    expect(first.scene.nodes[0].sourcePassageIds).toEqual(["p1", "p2"]);
    expect(first.scene.sourceBriefSha256).toBe("a".repeat(64));
  });
  it("normalizes bounded coordinates and defaults reproducibly", () => {
    const input: any = syntheticScene(); input.nodes[0].x = 40.0004;
    delete input.edges[0].style; input.edges[0].arrow = "none"; delete input.referenceRegistry;
    const draft = renderPatentVectorDraft(input);
    expect(draft.scene.nodes[0].x).toBe(40);
    expect(draft.scene.edges[0].style).toBe("solid");
    expect(draft.scene.referenceRegistry).toEqual([]);
    expect(renderPatentVectorDraft(draft.scene).sceneSha256).toBe(draft.sceneSha256);
    expect(() => renderModified(s => { s.nodes[0].x = 25.17449; })).toThrow(/margins/);
  });
  it("changes scene/PDF hashes for revision or provenance changes", () => {
    const original = renderPatentVectorDraft(syntheticScene());
    const revised = renderModified(s => { s.revision = "r2"; });
    expect(revised.sceneSha256).not.toBe(original.sceneSha256);
    expect(revised.pdfSha256).not.toBe(original.pdfSha256);
    expect(revised.svgSha256).not.toBe(original.svgSha256);
    const remapped = renderModified(s => { s.nodes[0].sourcePassageIds = ["synthetic-p4"]; });
    expect(remapped.sceneSha256).not.toBe(original.sceneSha256);
    expect(remapped.pdfSha256).not.toBe(original.pdfSha256);
    expect(remapped.svgSha256).toBe(original.svgSha256);
  });
  it("uses exact Letter portrait/landscape mm SVG and physical PDF paper dimensions", () => {
    for (const orientation of ["portrait", "landscape"] as const) {
      const draft = renderModified(s => { s.sheet.orientation = orientation; });
      const width = orientation === "portrait" ? 215.9 : 279.4;
      const height = orientation === "portrait" ? 279.4 : 215.9;
      expect(draft.preflight.sheet).toEqual({ format: "Letter", orientation, widthMm: width, heightMm: height });
      expect(draft.svg).toContain(`width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}"`);
      const pdf = Buffer.from(draft.pdfBase64, "base64").toString("latin1");
      expect(pdf).toMatch(orientation === "portrait" ? /\/MediaBox \[0 0 612\.?0* 792\.?0*\]/ : /\/MediaBox \[0 0 792\.?0* 612\.?0*\]/);
    }
    const scene: any = syntheticScene(); scene.sheet.format = "A4";
    expect(() => renderPatentVectorDraft(scene)).toThrow();
  });
  it("renders every supported node primitive with direct PDF paths", () => {
    for (const shape of ["rectangle", "roundedRect", "diamond", "circle"] as const) {
      const scene = onlyNode(); Object.assign(scene.nodes[0], { shape, w: 40, h: 40, lines: ["A"] });
      const draft = renderPatentVectorDraft(scene);
      if (shape === "circle") expect(draft.svg).toContain("<circle");
      if (shape === "diamond") expect(draft.svg).toMatch(/<path d="M60 45 L80 65 L60 85 L40 65 Z"/);
      if (shape === "roundedRect") expect(draft.svg).toContain('rx="3" ry="3"');
      expect(Buffer.from(draft.pdfBase64, "base64").toString("latin1")).not.toContain("/Subtype /Image");
    }
  });
  it("renders all bounded dash/arrow choices with a uniform stroke", () => {
    for (const style of ["solid", "dashed", "dash-dot", "short-dash"] as const) for (const arrow of ["none", "start", "end", "both"] as const) {
      const draft = renderModified(s => { s.edges[0].style = style; s.edges[0].arrow = arrow; });
      expect(draft.svg.match(/<path d=/g)?.length).toBe(1 + (arrow === "both" ? 2 : arrow === "none" ? 0 : 1));
      if (style !== "solid") expect(draft.svg).toContain("stroke-dasharray=");
      expect(draft.preflight.strokeMm).toBe(0.35);
      expect(Buffer.from(draft.pdfBase64, "base64").toString("latin1")).toMatch(/\[[\d. ]*\] 0\. d/);
    }
  });
});

describe("figure captions and sheet formalities", () => {
  it("renders the figure number and title in bold in both vector formats", () => {
    const draft = renderPatentVectorDraft(syntheticScene());
    expect(draft.svg).toMatch(/<text[^>]*font-weight="bold"[^>]*>FIG\. 2<\/text>/);
    expect(draft.svg).toMatch(/<text[^>]*font-weight="bold"[^>]*>Synthetic data flow<\/text>/);
    expect(Buffer.from(draft.pdfBase64, "base64").toString("latin1")).toContain("/Helvetica-Bold");
  });
  it("uses n/N sheet numbering near the top within the sight", () => {
    const draft = renderPatentVectorDraft(syntheticScene());
    expect(draft.svg).toMatch(/<text[^>]*y="32"[^>]*>1\/1<\/text>/);
    expect(draft.svg).not.toContain("Sheet 1 of 1");
  });
});
