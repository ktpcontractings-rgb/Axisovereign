import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { patentSceneV2Schema, PATENT_SCENE_V2_JSON_SCHEMA, type PatentSceneV2 } from "../shared/patentDrawingV2";
import { renderPatentVectorDraftV2 } from "./patentVectorRendererV2";

// Synthetic only: no actual patent, source packet, owner drawing or private document.
const provenance = { sourcePassageIds: ["synthetic-p1"], labelOrigin: "owner-brief" as const };
function syntheticScene(): PatentSceneV2 {
  return { version: 2, figureNumber: 1, title: "Synthetic primitives", sourceBriefSha256: "a".repeat(64), revision: "r1",
    sheet: { format: "Letter", orientation: "portrait" }, referenceRegistry: [], frames: [], brackets: [], annotations: [],
    nodes: [
      { id: "input", shape: "rectangle", x: 40, y: 45, w: 50, h: 30, lines: ["Input"], ...provenance },
      { id: "output", shape: "roundedRect", x: 120, y: 45, w: 50, h: 30, lines: ["Output"], ...provenance },
    ], edges: [{ id: "flow", from: "input", to: "output", points: [{ x: 90, y: 60 }, { x: 120, y: 60 }],
      style: "solid", arrow: "end", arrowheadSize: "normal", label: "Data", labelPosition: { x: 98, y: 53 }, ...provenance }] };
}
function singleNode() { const s = syntheticScene(); s.nodes = [s.nodes[0]]; s.edges = []; return s; }
function modified(change: (s: PatentSceneV2) => void) { const s = syntheticScene(); change(s); return renderPatentVectorDraftV2(s); }
function frame(id = "group"): PatentSceneV2["frames"][number] {
  return { id, x: 35, y: 40, w: 60, h: 40, style: "dashed", label: "Group", labelPosition: { x: 38, y: 38 }, memberNodeIds: ["input"], ...provenance };
}
function iconScene(icon: NonNullable<PatentSceneV2["nodes"][number]["icon"]>) {
  const s = singleNode(); Object.assign(s.nodes[0], { y: 45, w: 50, h: 55, icon,
    iconBox: { x: 55, y: 50, w: 20, h: 20 }, textPosition: { x: 50, y: 83 }, lines: ["Lower", "Label"] }); return s;
}
function pdfText(draft: ReturnType<typeof renderPatentVectorDraftV2>) { return Buffer.from(draft.pdfBase64, "base64").toString("latin1"); }
function digest(data: string | Buffer) { return createHash("sha256").update(data).digest("hex"); }
function gapScene(gap: number) {
  const s = syntheticScene(); s.nodes[1].x = 90 + gap;
  s.edges[0].points = [{ x: 90, y: 60 }, { x: 90 + gap, y: 60 }];
  s.edges[0].arrow = "both"; s.edges[0].arrowheadSize = "compact";
  delete s.edges[0].label; delete s.edges[0].labelPosition; return s;
}

describe("v2 strict bounded contract", () => {
  it("exports literal version 2, nested strict JSON schema and all bounded collections", () => {
    const schema = PATENT_SCENE_V2_JSON_SCHEMA as any;
    expect(schema.additionalProperties).toBe(false); expect(schema.properties.version.const).toBe(2);
    for (const [key, max] of [["nodes", 30], ["edges", 50], ["frames", 8], ["brackets", 8], ["annotations", 30]] as const) {
      expect(schema.properties[key].maxItems).toBe(max); expect(schema.properties[key].items.additionalProperties).toBe(false);
    }
    expect(schema.properties.nodes.items.properties.lines.minItems).toBe(0);
    expect(schema.properties.nodes.items.properties.w.minimum).toBe(8);
    expect(schema.properties.nodes.items.properties.iconBox.properties.w.maximum).toBe(20);
    expect(schema.properties.nodes.items.properties.iconBox.additionalProperties).toBe(false);
    expect(schema.properties.edges.items.properties.labelLines.maxItems).toBe(3);
    expect(schema.properties.edges.items.properties.points.maxItems).toBe(10);
    expect(schema.properties.frames.items.properties.memberNodeIds.maxItems).toBe(30);
    expect(schema.properties.annotations.items.properties.lines.maxItems).toBe(5);
    for (const key of ["nodes", "edges", "frames", "brackets", "annotations"]) {
      expect(schema.properties[key].items.properties.sourcePassageIds.maxItems).toBe(5);
      expect(schema.properties[key].items.required).toContain("labelOrigin");
      expect(schema.properties[key].items.required).toContain("sourcePassageIds");
    }
  });
  it("defaults registry, frames, brackets, annotations and edge choices without inventing provenance", () => {
    const s: any = syntheticScene(); delete s.referenceRegistry; delete s.frames; delete s.brackets; delete s.annotations;
    delete s.edges[0].style; delete s.edges[0].arrow; delete s.edges[0].arrowheadSize;
    const { scene } = renderPatentVectorDraftV2(s);
    expect(scene.referenceRegistry).toEqual([]); expect(scene.frames).toEqual([]); expect(scene.brackets).toEqual([]); expect(scene.annotations).toEqual([]);
    expect(scene.edges[0]).toMatchObject({ style: "solid", arrow: "none", arrowheadSize: "normal" });
    delete s.nodes[0].sourcePassageIds; expect(() => renderPatentVectorDraftV2(s)).toThrow();
  });
  it("rejects v1, string scenes, images, custom paths, colors and all nested extra fields", () => {
    expect(() => renderPatentVectorDraftV2("<svg/>" )).toThrow();
    for (const mutate of [
      (s: any) => { s.version = 1; }, (s: any) => { s.image = "asset"; }, (s: any) => { s.nodes[0].color = "red"; },
      (s: any) => { s.nodes[0].path = "M 0 0"; }, (s: any) => { s.edges[0].points[0].execute = "x"; },
      (s: any) => { s.sheet.width = 100; }, (s: any) => { s.frames = [{ ...frame(), fill: "white" }]; },
      (s: any) => { s.brackets = [{ id: "b", x: 30, y: 45, w: 5, h: 30, side: "left", label: "invented", ...provenance }]; },
      (s: any) => { s.nodes[0].icon = "arbitrary"; },
    ]) { const s: any = syntheticScene(); mutate(s); expect(() => renderPatentVectorDraftV2(s)).toThrow(); }
  });
  it("retains v1 ASCII, markup, URL, code and control restrictions on all new text fields", () => {
    for (const text of ["<script>x</script>", "https://example.com", "data:image/png;base64,x", "javascript:x", "eval('x')", "const x = 1", "x => x", "café", "A\nB", "A\tB", "A\u0000", "A\u007f"]) {
      for (const assign of [(s: PatentSceneV2) => { s.title = text; }, (s: PatentSceneV2) => { s.nodes[0].lines = [text]; },
        (s: PatentSceneV2) => { s.edges[0].label = text; }, (s: PatentSceneV2) => { s.edges[0].label = undefined; s.edges[0].labelLines = [text]; },
        (s: PatentSceneV2) => { s.frames = [{ ...frame(), label: text }]; },
        (s: PatentSceneV2) => { s.annotations = [{ id: "note", lines: [text], x: 40, y: 120, ...provenance }]; }]) {
        const s = syntheticScene(); assign(s); expect(() => renderPatentVectorDraftV2(s)).toThrow();
      }
    }
    const d = modified(s => { s.nodes[0].lines = ['A < B & "Q"']; });
    expect(d.svg).toContain("A &lt; B &amp; &quot;Q&quot;");
  });
  it("rejects all count overflows, unsafe provenance, invalid hashes and revisions", () => {
    for (const mutate of [
      (s: any) => { s.nodes = Array(31).fill(s.nodes[0]); }, (s: any) => { s.edges = Array(51).fill(s.edges[0]); },
      (s: any) => { s.frames = Array(9).fill(frame()); },
      (s: any) => { s.brackets = Array(9).fill({ id: "b", x: 30, y: 45, w: 5, h: 30, side: "left", ...provenance }); },
      (s: any) => { s.annotations = Array(31).fill({ id: "note", lines: ["A"], x: 40, y: 100, ...provenance }); },
      (s: any) => { s.edges[0].labelLines = ["A", "B", "C", "D"]; }, (s: any) => { s.nodes[0].lines = Array(6).fill("A"); },
      (s: any) => { s.nodes[0].sourcePassageIds = Array(6).fill("p"); }, (s: any) => { s.nodes[0].sourcePassageIds = ["<script>"]; },
      (s: any) => { s.edges[0].points = Array(11).fill({ x: 90, y: 60 }); },
      (s: any) => { s.title = "A".repeat(101); }, (s: any) => { s.sourceBriefSha256 = "g".repeat(64); },
      (s: any) => { s.revision = "../x"; }, (s: any) => { s.figureNumber = 100; },
    ]) { const s: any = syntheticScene(); mutate(s); expect(() => patentSceneV2Schema.parse(s)).toThrow(); }
  });
  it("requires unique IDs globally, including edge/node and all new collections", () => {
    expect(() => modified(s => { s.edges[0].id = "input"; })).toThrow(/Duplicate global/);
    expect(() => modified(s => { s.nodes[1].id = "input"; })).toThrow(/Duplicate global/);
    for (const key of ["frames", "brackets", "annotations"] as const) {
      const s = syntheticScene();
      if (key === "frames") s.frames = [frame("flow")];
      if (key === "brackets") s.brackets = [{ id: "flow", x: 30, y: 45, w: 5, h: 30, side: "left", ...provenance }];
      if (key === "annotations") s.annotations = [{ id: "flow", x: 40, y: 120, lines: ["A"], ...provenance }];
      expect(() => renderPatentVectorDraftV2(s)).toThrow(/Duplicate global/);
    }
  });
  it("preserves exact caller-supplied registry with omission, duplicate and unknown rejection", () => {
    expect(() => modified(s => { s.nodes[0].referenceNumeral = "101"; })).toThrow(/exactly match/);
    const d = modified(s => { s.nodes[0].referenceNumeral = "101"; s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }]; });
    expect(d.svg).toContain(">101</text>");
    expect(() => modified(s => { s.referenceRegistry = [{ nodeId: "missing", referenceNumeral: "101" }]; })).toThrow(/Unknown registry/);
    expect(() => modified(s => { s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }, { nodeId: "output", referenceNumeral: "101" }]; })).toThrow(/Duplicate registry reference/);
    expect(() => modified(s => { s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }, { nodeId: "input", referenceNumeral: "102" }]; })).toThrow(/Duplicate registry node/);
    expect(() => modified(s => { s.nodes[0].referenceNumeral = "102"; s.referenceRegistry = [{ nodeId: "input", referenceNumeral: "101" }]; })).toThrow(/exactly match/);
  });
});

describe("v2 shape, grouping and positioned text geometry", () => {
  it("allows an unlabeled 8 mm circle, without surrogate labels or numeral invention", () => {
    const s = singleNode(); Object.assign(s.nodes[0], { shape: "circle", w: 8, h: 8, lines: [] });
    const d = renderPatentVectorDraftV2(s); expect(d.scene.nodes[0].lines).toEqual([]);
    expect(d.svg).toContain('<circle cx="44" cy="49" r="4"/>'); expect(pdfText(d)).not.toContain("(Input) Tj");
    s.nodes[0].shape = "rectangle"; expect(() => renderPatentVectorDraftV2(s)).toThrow(/only for circles/);
    s.nodes[0].shape = "circle"; s.nodes[0].h = 9; expect(() => renderPatentVectorDraftV2(s)).toThrow(/equal w and h/);
    s.nodes[0].h = 8; s.nodes[0].textPosition = { x: 42, y: 50 }; expect(() => renderPatentVectorDraftV2(s)).toThrow(/requires rendered/);
  });
  it("renders intentionally contained members in transparent frames without node-overlap failure", () => {
    const d = modified(s => { s.frames = [frame()]; });
    expect(d.preflight.checks.exactFrameMembership).toBe(true);
    expect(d.svg).toMatch(/<rect data-element-id="group"[^>]*fill="none"[^>]*stroke-dasharray="3 1.5"/);
    // First rectangle path is frame (S), not a fill operator (B/f).
    expect(pdfText(d)).toMatch(/[-\d. ]+ re\nS\n/);
    expect(d.preflight.warnings).not.toContain("node overlap");
  });
  it("rejects unknown/duplicate members, uncontained members, and unlisted contained or intersecting nodes", () => {
    expect(() => modified(s => { s.frames = [{ ...frame(), memberNodeIds: ["missing"] }]; })).toThrow(/Unknown frame member/);
    expect(() => modified(s => { s.frames = [{ ...frame(), memberNodeIds: ["input", "input"] }]; })).toThrow(/Duplicate frame member/);
    expect(() => modified(s => { s.frames = [{ ...frame(), w: 40 }]; })).toThrow(/not contained/);
    expect(() => modified(s => { s.frames = [{ ...frame(), w: 140 }]; })).toThrow(/extra nonmember/);
    expect(() => modified(s => { s.frames = [{ ...frame(), w: 100 }]; })).toThrow(/extra nonmember/);
  });
  it("anchors edges on frames as either endpoint with exact boundaries, never bracket/annotation IDs", () => {
    const d = modified(s => { s.frames = [frame()]; s.edges[0].from = "group"; s.edges[0].points[0].x = 95; });
    expect(d.scene.edges[0].from).toBe("group");
    const back = modified(s => { s.frames = [frame()]; s.edges[0].from = "output"; s.edges[0].to = "group";
      s.edges[0].points = [{ x: 120, y: 60 }, { x: 95, y: 60 }]; });
    expect(back.scene.edges[0].to).toBe("group");
    const pair = modified(s => { s.frames = [frame(), { ...frame("group2"), x: 115, memberNodeIds: ["output"], style: "solid" }];
      s.edges[0].from = "group"; s.edges[0].to = "group2"; s.edges[0].points = [{ x: 95, y: 60 }, { x: 115, y: 60 }]; });
    expect(pair.preflight.checks.exactBoundaryAnchors).toBe(true);
    expect(() => modified(s => { s.frames = [frame()]; s.edges[0].from = "group"; s.edges[0].points[0].x = 94.999; })).toThrow(/exact.*boundaries/);
    expect(() => modified(s => { s.edges[0].to = "missing"; })).toThrow(/Unknown to/);
    expect(() => modified(s => { s.brackets = [{ id: "b", x: 30, y: 45, w: 5, h: 30, side: "left", ...provenance }]; s.edges[0].to = "b"; })).toThrow(/Unknown to/);
  });
  it("draws both square bracket orientations with explicit mm geometry and no invented label", () => {
    const d = modified(s => { s.brackets = [
      { id: "leftBracket", x: 30, y: 45, w: 5, h: 30, side: "left", ...provenance },
      { id: "rightBracket", x: 175, y: 45, w: 5, h: 30, side: "right", ...provenance },
    ]; });
    expect(d.svg).toContain('d="M35 45 L30 45 L30 75 L35 75"');
    expect(d.svg).toContain('d="M175 45 L180 45 L180 75 L175 75"');
    expect(pdfText(d)).not.toContain("(leftBracket) Tj");
  });
  it("renders all four icons as the same explicit vector coordinates in SVG and PDF, no raster/color/glyph substitution", () => {
    const signatures = new Set<string>();
    for (const icon of ["stacked-blocks", "node-link", "shield-check", "process-flow"] as const) {
      const d = renderPatentVectorDraftV2(iconScene(icon)), pdf = pdfText(d);
      const block = d.svg.match(new RegExp(`<g data-icon="${icon}"[^>]*>([\\s\\S]*?)</g>`))![1]; signatures.add(block);
      expect(block).not.toContain("<text"); expect(block).toContain("<path");
      // Each SVG path's first vertex must be present in the actual PDF's point-unit vector operators.
      const moves = [...pdf.matchAll(/\n([-\d.]+) ([-\d.]+) m\n/g)].map(m => [Number(m[1]), Number(m[2])]);
      for (const m of block.matchAll(/d="M([-\d.]+) ([-\d.]+)/g)) {
        const px = Number(m[1]) * 72 / 25.4, py = (279.4 - Number(m[2])) * 72 / 25.4;
        expect(moves.some(([x, y]) => Math.abs(x - px) < 0.00001 && Math.abs(y - py) < 0.00001)).toBe(true);
      }
      if (icon === "node-link") { expect(block.match(/<circle/g)).toHaveLength(3); expect(pdf.match(/\bc\n/g)!.length).toBeGreaterThanOrEqual(12); }
      expect(pdf).toMatch(/^%PDF-1\./); expect(pdf).toContain("/BaseFont /Helvetica"); expect(pdf).toContain("(Lower) Tj");
      expect(pdf).not.toMatch(/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/XObject\s*<<\s*\/|\/Annots|\/JavaScript|\b(?:rg|RG|k|K)\b/);
      expect(d.svg).not.toMatch(/<image|<script|foreignObject|<filter|gradient|#[0-9a-f]{3,6}/i);
    }
    expect(signatures.size).toBe(4);
  });
  it("rejects unpaired icons, size overflow, actual-shape box overflow and icon/text overlap", () => {
    const s = iconScene("stacked-blocks"); delete s.nodes[0].iconBox; expect(() => renderPatentVectorDraftV2(s)).toThrow(/supplied together/);
    const t = iconScene("shield-check"); t.nodes[0].iconBox!.w = 20.001; expect(() => renderPatentVectorDraftV2(t)).toThrow();
    t.nodes[0].iconBox!.w = 20; t.nodes[0].iconBox!.x = 39; expect(() => renderPatentVectorDraftV2(t)).toThrow(/icon box.*fit/);
    const c = iconScene("node-link"); c.nodes[0].textPosition = { x: 56, y: 62 }; expect(() => renderPatentVectorDraftV2(c)).toThrow(/icon\/text overlap/);
    const diamond = iconScene("process-flow"); diamond.nodes[0].shape = "diamond"; expect(() => renderPatentVectorDraftV2(diamond)).toThrow(/icon box.*fit/);
  });
  it("positions lower node text with exact left x and first baseline, and validates actual shapes and numeral fit", () => {
    const d = renderPatentVectorDraftV2(iconScene("stacked-blocks"));
    expect(d.svg).toMatch(/<text x="50" y="83"[^>]*>Lower<\/text>/); expect(d.svg).toMatch(/<text x="50" y="89"[^>]*>Label<\/text>/);
    expect(() => modified(s => { s.nodes[0].textPosition = { x: 40, y: 55 }; })).toThrow(/text.*fit/);
    expect(() => modified(s => { s.nodes[0].lines = ["W".repeat(70)]; })).toThrow(/text|margins/);
    for (const shape of ["diamond", "circle", "roundedRect"] as const) {
      const s = singleNode(); Object.assign(s.nodes[0], { shape, w: 40, h: 40, lines: ["A"] });
      expect(renderPatentVectorDraftV2(s).preflight.checks.helveticaTextFit).toBe(true);
      s.nodes[0].textPosition = { x: 42, y: 51 }; expect(() => renderPatentVectorDraftV2(s)).toThrow(/text.*fit/);
    }
  });
  it("renders multiline edge labels and annotations with fixed font and 6 mm baselines", () => {
    const d = modified(s => { delete s.edges[0].label; s.edges[0].labelLines = ["One", "Two", "Three"];
      s.edges[0].labelPosition = { x: 98, y: 90 }; s.annotations = [{ id: "note", lines: ["Alpha", "Beta"], x: 40, y: 120, ...provenance }]; });
    for (const [text, x, y] of [["One", 98, 90], ["Two", 98, 96], ["Three", 98, 102], ["Alpha", 40, 120], ["Beta", 40, 126]]) {
      expect(d.svg).toMatch(new RegExp(`<text x="${x}" y="${y}"[^>]*>${text}</text>`)); expect(pdfText(d)).toContain(`(${text}) Tj`);
    }
    expect(d.preflight.font).toMatchObject({ family: "Helvetica", sizeMm: 4.6, lineHeightMm: 6 });
    expect(() => modified(s => { s.edges[0].labelLines = ["A"]; })).toThrow(/mutually exclusive/);
    expect(() => modified(s => { delete s.edges[0].labelPosition; })).toThrow(/supplied together/);
    expect(() => modified(s => { delete s.edges[0].label; })).toThrow(/supplied together/);
  });
  it("rejects nonfinite, coercion, zero/negative and out-of-bounds new coordinates and dimensions", () => {
    for (const value of [NaN, Infinity, -Infinity, -1, 280, "40"]) {
      const s: any = syntheticScene(); s.nodes[0].x = value; expect(() => renderPatentVectorDraftV2(s)).toThrow();
      const a: any = syntheticScene(); a.annotations = [{ id: "note", x: value, y: 120, lines: ["A"], ...provenance }]; expect(() => renderPatentVectorDraftV2(a)).toThrow();
      const f: any = syntheticScene(); f.frames = [{ ...frame(), w: value }]; expect(() => renderPatentVectorDraftV2(f)).toThrow();
    }
    expect(() => modified(s => { s.brackets = [{ id: "b", x: 30, y: 45, w: 0, h: 30, side: "left", ...provenance }]; })).toThrow();
  });
  it("includes frame, bracket, annotation, node, icon and multiline extents in margins/title reserve", () => {
    expect(() => modified(s => { s.nodes[0].x = 25; })).toThrow(/margins/);
    expect(() => modified(s => { s.frames = [{ ...frame(), x: 25, w: 70 }]; })).toThrow(/margins/);
    expect(() => modified(s => { s.brackets = [{ id: "b", x: 25, y: 45, w: 5, h: 30, side: "left", ...provenance }]; })).toThrow(/margins/);
    expect(() => modified(s => { s.annotations = [{ id: "note", x: 25, y: 120, lines: ["A"], ...provenance }]; })).toThrow(/margins/);
    expect(() => modified(s => { s.annotations = [{ id: "note", x: 40, y: 246, lines: ["A", "B"], ...provenance }]; })).toThrow(/title reserve/);
    expect(() => modified(s => { s.edges[0].labelPosition = { x: 98, y: 248 }; })).toThrow(/title reserve/);
    const s = singleNode(); s.nodes[0].x = 25.175; s.nodes[0].y = 25.175;
    expect(renderPatentVectorDraftV2(s).preflight.status).toBe("draft"); s.nodes[0].x = 25.17449;
    expect(() => renderPatentVectorDraftV2(s)).toThrow(/margins/);
  });
});

describe("v2 edge safety, canonical bytes and explicit nonapproval", () => {
  it("uses actual circle, diamond and rounded-rectangle boundary geometry after quantization", () => {
    for (const shape of ["circle", "diamond", "roundedRect"] as const) {
      const s = syntheticScene(); Object.assign(s.nodes[0], { shape, w: 40, h: 40, lines: ["A"] });
      Object.assign(s.nodes[1], { shape, x: 110, w: 40, h: 40, lines: ["B"] });
      s.edges[0].points = [{ x: 80, y: 65 }, { x: 110, y: 65 }];
      expect(renderPatentVectorDraftV2(s).preflight.checks.exactBoundaryAnchors).toBe(true);
      s.edges[0].points[0].y = 45; expect(() => renderPatentVectorDraftV2(s)).toThrow(/exact.*boundaries/);
    }
  });
  it("rejects a short terminal gap at either end independently for both normal and compact arrowheads", () => {
    for (const size of ["normal", "compact"] as const) for (const shortStart of [true, false]) {
      const s = syntheticScene(); s.edges[0].arrow = "both"; s.edges[0].arrowheadSize = size;
      s.edges[0].points = shortStart ? [{ x: 90, y: 60 }, { x: 91, y: 60 }, { x: 120, y: 60 }] :
        [{ x: 90, y: 60 }, { x: 119, y: 60 }, { x: 120, y: 60 }];
      expect(() => renderPatentVectorDraftV2(s)).toThrow(/terminal gap/);
    }
  });
  it("bounds annotation line count and multiline last-line width/height, not only its first baseline", () => {
    expect(() => modified(s => { s.annotations = [{ id: "note", x: 40, y: 120, lines: Array(6).fill("A"), ...provenance }]; })).toThrow();
    expect(() => modified(s => { s.annotations = [{ id: "note", x: 40, y: 120, lines: ["A", "W".repeat(80)], ...provenance }]; })).toThrow(/margins/);
    expect(() => modified(s => { delete s.edges[0].label; s.edges[0].labelLines = ["A", "B", "C"]; s.edges[0].labelPosition = { x: 98, y: 240 }; })).toThrow(/title reserve/);
  });
  it("rejects inexact node anchors, normalized zero-length segments and inward terminal routing", () => {
    expect(() => modified(s => { s.edges[0].points[0].x = 90.001; })).toThrow(/exact.*boundaries/);
    expect(() => modified(s => { s.edges[0].points.splice(1, 0, { x: 90.0004, y: 60 }); })).toThrow(/zero-length/);
    expect(() => modified(s => { s.edges[0].points = [{ x: 90, y: 60 }, { x: 80, y: 60 }, { x: 100, y: 85 }, { x: 120, y: 60 }]; })).toThrow(/enters its assigned node/);
  });
  it("fits compact both arrowheads in a 2.85 mm gap while rejecting insufficient or normal gaps", () => {
    const s = gapScene(2.85); const d = renderPatentVectorDraftV2(s);
    expect(d.svg).toContain('d="M91.25 59.4 L90 60 L91.25 60.6"');
    expect(d.svg).toContain('d="M91.6 60.6 L92.85 60 L91.6 59.4"');
    expect(d.preflight.checks.terminalArrowGaps).toBe(true);
    expect(() => renderPatentVectorDraftV2(gapScene(2.849))).toThrow(/both arrowheads/);
    s.edges[0].arrowheadSize = "normal"; expect(() => renderPatentVectorDraftV2(s)).toThrow(/both arrowheads/);
    expect(() => renderPatentVectorDraftV2(gapScene(1))).toThrow(/terminal gap/);
    const single = gapScene(1.425); single.edges[0].arrow = "end"; expect(renderPatentVectorDraftV2(single).preflight.status).toBe("draft");
    single.edges[0].arrowheadSize = "normal"; expect(() => renderPatentVectorDraftV2(single)).toThrow(/terminal gap/);
  });
  it("checks arrowhead extents and both terminal segment lengths on multi-segment edges", () => {
    expect(() => modified(s => { s.edges[0].arrow = "both"; s.edges[0].points = [{ x: 90, y: 60 }, { x: 91, y: 60 }, { x: 119, y: 60 }, { x: 120, y: 60 }]; })).toThrow(/terminal gap/);
    const s = gapScene(10); s.nodes.forEach(n => { n.y = 25.175; n.shape = "rectangle"; }); s.edges[0].points = [{ x: 90, y: 25.175 }, { x: 100, y: 25.175 }];
    expect(() => renderPatentVectorDraftV2(s)).toThrow(/arrowhead.*margins/);
  });
  it("retains proper open-segment crossing and self-crossing rejection", () => {
    const s = syntheticScene(); s.edges[0].arrow = "none";
    s.nodes.push({ ...s.nodes[0], id: "top", x: 95, y: 35, w: 20, h: 15, lines: ["A"] },
      { ...s.nodes[0], id: "bottom", x: 95, y: 85, w: 20, h: 15, lines: ["B"] });
    s.edges.push({ ...s.edges[0], id: "vertical", from: "top", to: "bottom", points: [{ x: 105, y: 50 }, { x: 105, y: 85 }], label: undefined, labelPosition: undefined });
    expect(() => renderPatentVectorDraftV2(s)).toThrow(/proper crossing-edge/);
    expect(() => modified(t => { t.edges[0].arrow = "none"; t.edges[0].points = [{ x: 90, y: 60 }, { x: 100, y: 80 }, { x: 110, y: 55 }, { x: 95, y: 75 }, { x: 120, y: 60 }]; })).toThrow(/self-crossing/);
  });
  it("renders all inherited dash/arrow modes with normal defaults and black/white paths", () => {
    for (const style of ["solid", "dashed", "dash-dot", "short-dash"] as const) for (const arrow of ["none", "start", "end", "both"] as const) {
      const d = modified(s => { s.edges[0].style = style; s.edges[0].arrow = arrow; });
      expect(d.svg.match(/<path d=/g)).toHaveLength(1 + (arrow === "both" ? 2 : arrow === "none" ? 0 : 1));
      if (style !== "solid") expect(d.svg).toContain("stroke-dasharray=");
      expect(pdfText(d)).toMatch(/\[[\d. ]*\] 0\. d/);
    }
  });
  it("canonicalizes all new positions/dimensions, passage IDs, member IDs and collections without mutation", () => {
    const s = syntheticScene(); s.frames = [{ ...frame(), w: 140.0004, memberNodeIds: ["output", "input"], sourcePassageIds: ["p2", "p1", "p1"] }];
    s.brackets = [{ id: "zBracket", x: 30.0004, y: 45.0004, w: 2.0004, h: 30.0004, side: "left", ...provenance },
      { id: "aBracket", x: 180.0004, y: 45.0004, w: 2.0004, h: 30.0004, side: "right", ...provenance }];
    s.annotations = [{ id: "zNote", x: 40.0004, y: 120.0004, lines: ["Z"], ...provenance }, { id: "aNote", x: 90.0004, y: 120.0004, lines: ["A"], ...provenance }];
    const before = JSON.stringify(s), d = renderPatentVectorDraftV2(s); expect(JSON.stringify(s)).toBe(before);
    const t = JSON.parse(before) as PatentSceneV2; t.nodes.reverse(); t.frames.reverse(); t.brackets.reverse(); t.annotations.reverse(); t.edges.reverse();
    t.frames[0].memberNodeIds.reverse(); t.frames[0].sourcePassageIds.reverse(); t.sourceBriefSha256 = "A".repeat(64);
    expect(renderPatentVectorDraftV2(t)).toEqual(d);
    expect(d.scene.frames[0].memberNodeIds).toEqual(["input", "output"]); expect(d.scene.frames[0].sourcePassageIds).toEqual(["p1", "p2"]);
    expect(d.scene.frames[0].w).toBe(140); expect(d.scene.brackets[0].x).toBe(180); expect(d.scene.annotations[0].y).toBe(120);
    const icon = iconScene("stacked-blocks"); icon.nodes[0].iconBox!.x += 0.0004; icon.nodes[0].iconBox!.w -= 0.0004; icon.nodes[0].textPosition!.y += 0.0004;
    const normalized = renderPatentVectorDraftV2(icon); expect(normalized.scene.nodes[0].iconBox).toEqual({ x: 55, y: 50, w: 20, h: 20 }); expect(normalized.scene.nodes[0].textPosition).toEqual({ x: 50, y: 83 });
  });
  it("returns exact actual-byte hashes, canonical JSON payload and identical rerenders independent of time", () => {
    const d = renderPatentVectorDraftV2(iconScene("shield-check"));
    expect(d.svgSha256).toBe(digest(d.svg)); expect(d.pdfSha256).toBe(digest(Buffer.from(d.pdfBase64, "base64")));
    expect(d.sceneSha256).toBe(digest(JSON.stringify(d.scene))); expect(renderPatentVectorDraftV2(d.scene)).toEqual(d);
    vi.useFakeTimers(); vi.setSystemTime(new Date("2049-06-07T12:30:00Z"));
    try { expect(renderPatentVectorDraftV2(d.scene)).toEqual(d); } finally { vi.useRealTimers(); }
    expect(pdfText(d)).toContain("D:20000101000000+00'00'"); expect(pdfText(d)).toContain(d.sceneSha256.slice(0, 32).toUpperCase());
  });
  it("preserves meaningful line order and binds provenance/revision changes to scene and PDF hashes", () => {
    const d = renderPatentVectorDraftV2(iconScene("process-flow"));
    const s = structuredClone(d.scene); s.nodes[0].sourcePassageIds = ["synthetic-p2"];
    const remap = renderPatentVectorDraftV2(s); expect(remap.svgSha256).toBe(d.svgSha256); expect(remap.pdfSha256).not.toBe(d.pdfSha256); expect(remap.sceneSha256).not.toBe(d.sceneSha256);
    s.nodes[0].lines.reverse(); expect(renderPatentVectorDraftV2(s).svgSha256).not.toBe(d.svgSha256);
    s.revision = "r2"; expect(renderPatentVectorDraftV2(s).pdfSha256).not.toBe(remap.pdfSha256);
  });
  it("uses fixed Letter, margin/stroke/font profile, bold FIG/title below and top 1/1", () => {
    for (const orientation of ["portrait", "landscape"] as const) {
      const d = modified(s => { s.sheet.orientation = orientation; }); const p = orientation === "portrait";
      expect(d.preflight.sheet).toEqual({ format: "Letter", orientation, widthMm: p ? 215.9 : 279.4, heightMm: p ? 279.4 : 215.9 });
      expect(pdfText(d)).toMatch(p ? /\/MediaBox \[0 0 612\.?0* 792\.?0*\]/ : /\/MediaBox \[0 0 792\.?0* 612\.?0*\]/);
      expect(d.preflight.marginsMm).toEqual({ top: 25, left: 25, right: 15, bottom: 10 }); expect(d.preflight.strokeMm).toBe(0.35); expect(d.preflight.titleReserveMm).toBe(22);
      expect(d.svg).toMatch(/<text[^>]*font-weight="bold"[^>]*>FIG\. 1<\/text>/); expect(d.svg).toMatch(/<text[^>]*font-weight="bold"[^>]*>Synthetic primitives<\/text>/);
      expect(d.svg).toMatch(/<text[^>]*y="32"[^>]*>1\/1<\/text>/); expect(pdfText(d)).toContain("/Helvetica-Bold");
    }
  });
  it("explicitly disclaims complete geometry, semantics, provenance authentication and USPTO approval", () => {
    const d = modified(s => { s.nodes[0].sourcePassageIds = []; s.nodes[0].labelOrigin = "unmapped";
      s.annotations = [{ id: "note", x: 45, y: 57, lines: ["Unmapped"], sourcePassageIds: [], labelOrigin: "unmapped" }]; });
    expect(d.preflight.rendererVersion).toBe("bounded-vector-v2"); expect(d.preflight.checks.completeGeometryInspection).toBe(false);
    expect(d.preflight.semanticApproval).toBe(false); expect(d.preflight.usptoAcceptance).toBe(false);
    expect(d.preflight.semantic).toEqual({ newMatterApproval: false, sourcePassagesVerified: false, referenceCorrespondenceApproval: false, independentPerFigureDiscrepancyReviewRequired: true });
    expect(d.preflight.warnings).toContain("Element note: no source passage mapping supplied.");
    expect(d.preflight.warnings.some(w => w.includes("labelOrigin=unmapped"))).toBe(true);
    expect(d.preflight.warnings.some(w => w.includes("annotation note may overlap node input"))).toBe(true);
    expect(d.preflight.warnings.some(w => w.includes("collinear/shared-point/tangent"))).toBe(true);
  });
});
