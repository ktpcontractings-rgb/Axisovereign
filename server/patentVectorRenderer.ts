import { createHash } from "node:crypto";
import { jsPDF } from "jspdf";
import { patentSceneSchema, type PatentScene } from "../shared/patentDrawing";
import { renderPatentVectorDraftV2, type PatentVectorDraftV2 } from "./patentVectorRendererV2";

const MARGINS = { top: 25, left: 25, right: 15, bottom: 10 } as const;
const TITLE_RESERVE_MM = 22;
const STROKE_MM = 0.35;
const FONT_MM = 4.6;
const CAP_HEIGHT_MM = FONT_MM * 0.718;
const DESCENT_MM = FONT_MM * 0.25;
const LINE_HEIGHT_MM = 6;
const TEXT_PADDING_MM = 2;
const EPS = 1e-7;
const DASHES = {
  solid: [],
  dashed: [3, 1.5],
  "dash-dot": [3, 1.2, 0.35, 1.2],
  "short-dash": [1, 1],
} satisfies Record<PatentScene["edges"][number]["style"], number[]>;

type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
type Segment = { a: Point; b: Point };
type TextItem = { text: string; x: number; y: number; width: number; box: Box; context: string };
type Node = PatentScene["nodes"][number];

export type PatentVectorDraft = {
  scene: PatentScene;
  svg: string;
  pdfBase64: string;
  svgSha256: string;
  pdfSha256: string;
  sceneSha256: string;
  preflight: {
    status: "draft";
    rendererVersion: "bounded-vector-v1";
    figureNumber: number;
    sheet: { format: "Letter"; orientation: "portrait" | "landscape"; widthMm: number; heightMm: number };
    marginsMm: typeof MARGINS;
    titleReserveMm: number;
    strokeMm: number;
    font: { family: "Helvetica"; sizeMm: number; approximateCapHeightMm: number };
    checks: {
      boundedSchema: true;
      finiteCoordinates: true;
      graphReferences: true;
      exactSuppliedReferenceRegistry: true;
      marginsIncludingStrokeAndText: true;
      titleReserve: true;
      helveticaTextFit: true;
      conservativeNodeBoundingBoxesDisjoint: true;
      properPolylineCrossingsAbsent: true;
      vectorOnlyBlackAndWhite: true;
      canonicalScene: true;
      completeGeometryInspection: false;
    };
    warnings: string[];
    semanticApproval: false;
    usptoAcceptance: false;
    semantic: {
      newMatterApproval: false;
      sourcePassagesVerified: false;
      referenceCorrespondenceApproval: false;
      independentPerFigureDiscrepancyReviewRequired: true;
    };
  };
};

const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const round = (n: number) => Math.round(n * 1000) / 1000;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const num = (n: number) => Number(n.toFixed(6)).toString();
const xml = (text: string) => text.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
})[char]!);

/** Stable sorted object keys, preserving meaningful ordered polylines and text lines. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).filter(key => object[key] !== undefined).sort(compare)
      .map(key => `${JSON.stringify(key)}:${canonicalJson(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** 0.001 mm precision, explicit defaults, lowercase hash, sorted unordered collections.
 * Returned scene has canonical key insertion order: JSON.stringify(scene) is the
 * exact UTF-8 sceneSha256 payload. Persist that scene, never reconstruct from SVG.
 */
function normalize(parsed: PatentScene): PatentScene {
  const scene: PatentScene = {
    ...parsed,
    sourceBriefSha256: parsed.sourceBriefSha256.toLowerCase(),
    nodes: parsed.nodes.map(node => ({
      ...node, x: round(node.x), y: round(node.y), w: round(node.w), h: round(node.h),
      sourcePassageIds: [...new Set(node.sourcePassageIds)].sort(compare),
    })).sort((a, b) => compare(a.id, b.id)),
    edges: parsed.edges.map(edge => ({
      ...edge, points: edge.points.map(point => ({ x: round(point.x), y: round(point.y) })),
      ...(edge.labelPosition ? { labelPosition: { x: round(edge.labelPosition.x), y: round(edge.labelPosition.y) } } : {}),
      sourcePassageIds: [...new Set(edge.sourcePassageIds)].sort(compare),
    })).sort((a, b) => compare(a.id, b.id)),
    referenceRegistry: [...parsed.referenceRegistry].sort((a, b) => compare(a.nodeId, b.nodeId)),
  };
  return JSON.parse(canonicalJson(scene)) as PatentScene;
}

function fail(context: string, message: string): never {
  throw new Error(`Patent vector preflight: ${context}: ${message}`);
}
function contains(outer: Box, inner: Box) {
  return inner.x >= outer.x - EPS && inner.y >= outer.y - EPS &&
    inner.x + inner.w <= outer.x + outer.w + EPS && inner.y + inner.h <= outer.y + outer.h + EPS;
}
function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS &&
    a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}
function expanded(box: Box, delta: number): Box {
  return { x: box.x - delta, y: box.y - delta, w: box.w + 2 * delta, h: box.h + 2 * delta };
}
function assertBounds(box: Box, bounds: Box, context: string) {
  if (!contains(bounds, box)) fail(context, "outside fixed sheet margins or drawing title reserve (including stroke/text extents)");
}
function assertPoint(point: Point, bounds: Box, context: string) {
  assertBounds({ ...point, w: 0, h: 0 }, bounds, context);
}
function segments(points: Point[]): Segment[] {
  return points.slice(1).map((b, i) => ({ a: points[i], b }));
}
function cross(a: Point, b: Point, p: Point) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}
/** Proper open-segment crossings only. Shared endpoints, tangent and collinear
 * cases are not asserted safe; they are explicitly covered by review warnings. */
function properCrossing(a: Segment, b: Segment) {
  const c1 = cross(a.a, a.b, b.a), c2 = cross(a.a, a.b, b.b);
  const c3 = cross(b.a, b.b, a.a), c4 = cross(b.a, b.b, a.b);
  return ((c1 > EPS && c2 < -EPS) || (c1 < -EPS && c2 > EPS)) &&
    ((c3 > EPS && c4 < -EPS) || (c3 < -EPS && c4 > EPS));
}
function segmentTouchesBox(segment: Segment, box: Box) {
  if (contains(box, { ...segment.a, w: 0, h: 0 }) || contains(box, { ...segment.b, w: 0, h: 0 })) return true;
  const tl = { x: box.x, y: box.y }, tr = { x: box.x + box.w, y: box.y };
  const bl = { x: box.x, y: box.y + box.h }, br = { x: box.x + box.w, y: box.y + box.h };
  return [{ a: tl, b: tr }, { a: tr, b: br }, { a: br, b: bl }, { a: bl, b: tl }]
    .some(boundary => properCrossing(segment, boundary));
}
function insideNode(node: Node, point: Point, inset = 0) {
  const dx = Math.abs(point.x - (node.x + node.w / 2));
  const dy = Math.abs(point.y - (node.y + node.h / 2));
  const hx = node.w / 2 - inset, hy = node.h / 2 - inset;
  if (hx <= 0 || hy <= 0) return false;
  if (node.shape === "diamond") return dx / hx + dy / hy <= 1 + EPS;
  if (node.shape === "circle") return dx * dx + dy * dy <= hx * hx + EPS;
  if (node.shape === "roundedRect") {
    const r = Math.max(0, Math.min(3, node.w / 4, node.h / 4) - inset);
    const cx = Math.max(0, dx - (hx - r)), cy = Math.max(0, dy - (hy - r));
    return dx <= hx + EPS && dy <= hy + EPS && cx * cx + cy * cy <= r * r + EPS;
  }
  return dx <= hx + EPS && dy <= hy + EPS;
}
function assertNodeText(node: Node, box: Box) {
  for (const x of [box.x, box.x + box.w]) for (const y of [box.y, box.y + box.h]) {
    if (!insideNode(node, { x, y }, TEXT_PADDING_MM + STROKE_MM / 2))
      fail(`node ${node.id}`, "text does not fit inside shape with Helvetica metrics and padding; enlarge node or shorten text");
  }
}
function onBoundary(node: Node, point: Point) {
  return insideNode(node, point, -0.5) && !insideNode(node, point, 0.5);
}
function arrowWings(tip: Point, toward: Point): Point[] {
  const dx = tip.x - toward.x, dy = tip.y - toward.y;
  const length = Math.hypot(dx, dy);
  if (length < 2.8) fail("arrow", "terminal segment must be at least 2.8 mm long");
  const ux = dx / length, uy = dy / length;
  return [
    { x: tip.x - 2.5 * ux - 1.2 * uy, y: tip.y - 2.5 * uy + 1.2 * ux },
    tip,
    { x: tip.x - 2.5 * ux + 1.2 * uy, y: tip.y - 2.5 * uy - 1.2 * ux },
  ];
}

/** No I/O, persistence, external requests, SVG parsing, images or arbitrary
 * execution. The caller must enforce owner/session authorization and persist the
 * normalized scene plus its hashes. A supplied source hash/registry/provenance is
 * an assertion, never source authentication or legal correspondence approval.
 */
export function renderPatentVectorDraft(input: unknown): PatentVectorDraft | PatentVectorDraftV2 {
  if (input !== null && typeof input === "object" && (input as { version?: unknown }).version === 2) return renderPatentVectorDraftV2(input);
  const scene = normalize(patentSceneSchema.parse(input));
  // Revalidate after quantization so circles and short polylines cannot silently change validity.
  patentSceneSchema.parse(scene);
  const portrait = scene.sheet.orientation === "portrait";
  const width = portrait ? 215.9 : 279.4, height = portrait ? 279.4 : 215.9;
  const printable: Box = { x: MARGINS.left, y: MARGINS.top,
    w: width - MARGINS.left - MARGINS.right, h: height - MARGINS.top - MARGINS.bottom };
  const drawing: Box = { ...printable, h: printable.h - TITLE_RESERVE_MM };
  const titleArea: Box = { x: printable.x, y: drawing.y + drawing.h, w: printable.w, h: TITLE_RESERVE_MM };
  const doc = new jsPDF({ orientation: scene.sheet.orientation, unit: "mm", format: "letter",
    compress: false, putOnlyUsedFonts: true, floatPrecision: 6 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(FONT_MM * 72 / 25.4);
  doc.setDrawColor(0); doc.setTextColor("0"); doc.setFillColor("1");
  doc.setLineWidth(STROKE_MM); doc.setLineCap("round"); doc.setLineJoin("round");
  const warnings: string[] = [
    "DRAFT ONLY: independent semantic, reference-correspondence, new-matter and actual-size print inspection are required; no formal USPTO acceptance is asserted.",
    "Independent per-figure written discrepancy review must enumerate every element without original supporting passage mapping and every invented label; supplied passage IDs and labelOrigin are unverified assertions, not that review.",
    "Geometry inspection is partial and conservative: node bounding boxes and proper polyline crossings are checked; collinear/shared-point edge contacts, arrow collisions, endpoint routing, full shape intersections and all label collisions still require inspection.",
    "SVG requires Helvetica or a metric-compatible font; PDF uses built-in Helvetica. The 0.35 mm stroke is this renderer's fixed drafting choice, not a universal USPTO rule.",
    "Only bounded software-diagram primitives are rendered; this is not full mechanical CAD or a source-image reconstruction.",
  ];
  const textItems: TextItem[] = [];
  const nodeBoxes = scene.nodes.map(node => ({ node, box: expanded(node, STROKE_MM / 2) }));
  const textItem = (text: string, x: number, y: number, context: string): TextItem => {
    // jsPDF's whole-string measurement includes kerning; sum glyph widths is a
    // conservative bound for plain PDF Tj output and SVG with font-kerning="none".
    const glyphWidth = [...text].reduce((total, char) => total + doc.getTextWidth(char), 0);
    const measured = Math.max(doc.getTextWidth(text), glyphWidth);
    return { text, x, y, width: measured, context,
      box: { x: x - 0.2, y: y - FONT_MM, w: measured + 0.4, h: FONT_MM + DESCENT_MM } };
  };
  for (const [i, { node, box }] of nodeBoxes.entries()) {
    assertBounds(box, drawing, `node ${node.id}`);
    for (const previous of nodeBoxes.slice(0, i)) if (overlaps(box, previous.box))
      fail(`nodes ${previous.node.id}/${node.id}`, "node overlap in conservative stroke-expanded bounding boxes");
    const lines = [...node.lines, ...(node.referenceNumeral ? [node.referenceNumeral] : [])];
    const blockHeight = FONT_MM + DESCENT_MM + (lines.length - 1) * LINE_HEIGHT_MM;
    const firstBaseline = node.y + (node.h - blockHeight) / 2 + FONT_MM;
    for (const [j, text] of lines.entries()) {
      const provisional = textItem(text, 0, firstBaseline + j * LINE_HEIGHT_MM, `node ${node.id} text`);
      const item = textItem(text, node.x + (node.w - provisional.width) / 2, provisional.y, provisional.context);
      assertBounds(item.box, drawing, item.context);
      assertNodeText(node, item.box);
      textItems.push(item);
    }
  }
  const nodeById = new Map(scene.nodes.map(node => [node.id, node]));
  const edgeSegments = scene.edges.map(edge => ({ edge, segments: segments(edge.points) }));
  const arrowPaths: Point[][] = [];
  for (const [i, { edge, segments: currentSegments }] of edgeSegments.entries()) {
    for (const [j, point] of edge.points.entries())
      assertBounds(expanded({ ...point, w: 0, h: 0 }, STROKE_MM / 2), drawing, `edge ${edge.id} point ${j}`);
    if (!onBoundary(nodeById.get(edge.from)!, edge.points[0]) ||
      !onBoundary(nodeById.get(edge.to)!, edge.points.at(-1)!))
      fail(`edge ${edge.id}`, "first and last point must meet their from/to shape boundaries within 0.5 mm");
    for (const [j, segment] of currentSegments.entries()) {
      if (Math.hypot(segment.b.x - segment.a.x, segment.b.y - segment.a.y) < 0.001 - EPS)
        fail(`edge ${edge.id}`, "zero-length segment after coordinate normalization");
      for (const earlier of currentSegments.slice(0, j)) if (properCrossing(segment, earlier))
        fail(`edge ${edge.id}`, "self-crossing polyline");
      for (const previous of edgeSegments.slice(0, i)) for (const other of previous.segments)
        if (properCrossing(segment, other)) fail(`edges ${previous.edge.id}/${edge.id}`, "proper crossing-edge lines; reroute explicitly");
      for (const { node, box } of nodeBoxes) if (node.id !== edge.from && node.id !== edge.to && segmentTouchesBox(segment, box))
        warnings.push(`Edge ${edge.id} may intersect unrelated node ${node.id}; inspect routing.`);
    }
    const end = edge.points.length - 1;
    if (edge.arrow === "start" || edge.arrow === "both") arrowPaths.push(arrowWings(edge.points[0], edge.points[1]));
    if (edge.arrow === "end" || edge.arrow === "both") arrowPaths.push(arrowWings(edge.points[end], edge.points[end - 1]));
    if (edge.label !== undefined && edge.labelPosition) {
      const item = textItem(edge.label, edge.labelPosition.x, edge.labelPosition.y, `edge ${edge.id} label`);
      assertBounds(item.box, drawing, item.context);
      for (const { node, box } of nodeBoxes) if (overlaps(item.box, box)) warnings.push(`Edge ${edge.id} label may overlap node ${node.id}.`);
      textItems.push(item);
    }
  }
  for (const path of arrowPaths) for (const point of path)
    assertBounds(expanded({ ...point, w: 0, h: 0 }, STROKE_MM / 2), drawing, "arrowhead");
  const numbering = textItem("1/1", 0, printable.y + 7, "sheet numbering");
  numbering.x = printable.x + (printable.w - numbering.width) / 2;
  numbering.box.x = numbering.x - 0.2;
  assertBounds(numbering.box, printable, "sheet numbering");
  textItems.push(numbering);
  doc.setFont("helvetica", "bold");
  const footerLines = [`FIG. ${scene.figureNumber}`, scene.title, `Rev ${scene.revision}`];
  for (const [i, text] of footerLines.entries()) {
    const provisional = textItem(text, 0, titleArea.y + 6 + i * 6, "figure/title/sheet numbering");
    const item = textItem(text, printable.x + (printable.w - provisional.width) / 2, provisional.y, provisional.context);
    assertBounds(item.box, titleArea, item.context);
    assertBounds(item.box, printable, item.context);
    textItems.push(item);
  }
  doc.setFont("helvetica", "normal");
  // Mechanical warnings aid, but never replace, the independently authored log.
  for (const item of [...scene.nodes, ...scene.edges]) {
    if (item.sourcePassageIds.length === 0) warnings.push(`Element ${item.id}: no source passage mapping supplied.`);
    if (item.labelOrigin !== "source-verbatim") warnings.push(`Element ${item.id}: labelOrigin=${item.labelOrigin}; independently review invented-label/source correspondence.`);
  }
  for (const [i, item] of textItems.entries()) for (const previous of textItems.slice(0, i))
    if (overlaps(item.box, previous.box)) warnings.push(`Text may overlap: ${previous.context} / ${item.context}.`);
  for (const item of textItems) for (const edge of edgeSegments)
    if (edge.segments.some(segment => segmentTouchesBox(segment, item.box)))
      warnings.push(`Edge ${edge.edge.id} may intersect ${item.context}; inspect text clearance.`);

  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}mm" height="${num(height)}mm" viewBox="0 0 ${num(width)} ${num(height)}">`,
    `<title>${xml(`Draft FIG. ${scene.figureNumber}: ${scene.title}`)}</title>`,
    `<desc>${xml("Bounded vector draft; independent semantic, source-reference, new-matter and print review required.")}</desc>`,
    `<rect x="0" y="0" width="${num(width)}" height="${num(height)}" fill="white" stroke="none"/>`,
    `<g fill="none" stroke="black" stroke-width="${STROKE_MM}" stroke-linecap="round" stroke-linejoin="round">`];
  const drawPolyline = (points: Point[]) => {
    const d = points.map((p, i) => `${i ? "L" : "M"}${num(p.x)} ${num(p.y)}`).join(" ");
    parts.push(`<path d="${d}"/>`);
    doc.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) doc.lineTo(point.x, point.y);
    doc.stroke();
  };
  for (const edge of scene.edges) {
    const dashes = DASHES[edge.style];
    parts.push(`<g${dashes.length ? ` stroke-dasharray="${dashes.join(" ")}"` : ""}>`);
    doc.setLineDashPattern(dashes, 0);
    drawPolyline(edge.points);
    parts.push("</g>");
  }
  doc.setLineDashPattern([], 0);
  for (const path of arrowPaths) drawPolyline(path);
  parts.push("</g>", `<g fill="white" stroke="black" stroke-width="${STROKE_MM}" stroke-linecap="round" stroke-linejoin="round">`);
  for (const node of scene.nodes) {
    const { x, y, w, h } = node;
    if (node.shape === "circle") {
      parts.push(`<circle cx="${num(x + w / 2)}" cy="${num(y + h / 2)}" r="${num(w / 2)}"/>`);
      doc.circle(x + w / 2, y + h / 2, w / 2, "FD");
    } else if (node.shape === "diamond") {
      const points = [{ x: x + w / 2, y }, { x: x + w, y: y + h / 2 }, { x: x + w / 2, y: y + h }, { x, y: y + h / 2 }];
      parts.push(`<path d="${points.map((p, i) => `${i ? "L" : "M"}${num(p.x)} ${num(p.y)}`).join(" ")} Z"/>`);
      doc.moveTo(points[0].x, points[0].y);
      for (const point of points.slice(1)) doc.lineTo(point.x, point.y);
      doc.close().fillStroke();
    } else if (node.shape === "roundedRect") {
      const r = Math.min(3, w / 4, h / 4);
      parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${num(r)}" ry="${num(r)}"/>`);
      doc.roundedRect(x, y, w, h, r, r, "FD");
    } else {
      parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"/>`);
      doc.rect(x, y, w, h, "FD");
    }
  }
  parts.push("</g>", `<g fill="black" stroke="none" font-family="Helvetica, Arial, sans-serif" font-size="${FONT_MM}" font-kerning="none">`);
  for (const item of textItems) {
    const bold = item.context === "figure/title/sheet numbering";
    doc.setFont("helvetica", bold ? "bold" : "normal");
    // textLength bounds metric-compatible SVG fallback; the PDF uses Helvetica glyphs directly.
    parts.push(`<text x="${num(item.x)}" y="${num(item.y)}" font-weight="${bold ? "bold" : "normal"}" textLength="${num(item.width)}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${xml(item.text)}</text>`);
    doc.text(item.text, item.x, item.y);
  }
  parts.push("</g>", "</svg>");
  const svg = parts.join("\n") + "\n";
  const sceneSha256 = hash(JSON.stringify(scene));
  doc.setFileId(sceneSha256.slice(0, 32).toUpperCase());
  // Fixed metadata makes reproducibility independent of time, timezone and randomness.
  // This is an epoch sentinel, not a representation of the real drafting date.
  doc.setCreationDate("D:20000101000000+00'00'");
  doc.setProperties({ title: `DRAFT FIG. ${scene.figureNumber}: ${scene.title}`,
    subject: `bounded-vector-v1; scene SHA-256 ${sceneSha256}; revision ${scene.revision}`,
    author: "", creator: "Bounded patent vector draft renderer" });
  const pdf = Buffer.from(doc.output("arraybuffer"));
  return {
    scene, svg, pdfBase64: pdf.toString("base64"),
    svgSha256: hash(svg), pdfSha256: hash(pdf), sceneSha256,
    preflight: {
      status: "draft", rendererVersion: "bounded-vector-v1", figureNumber: scene.figureNumber,
      sheet: { format: "Letter", orientation: scene.sheet.orientation, widthMm: width, heightMm: height },
      marginsMm: { ...MARGINS }, titleReserveMm: TITLE_RESERVE_MM, strokeMm: STROKE_MM,
      font: { family: "Helvetica", sizeMm: FONT_MM, approximateCapHeightMm: CAP_HEIGHT_MM },
      checks: {
        boundedSchema: true, finiteCoordinates: true, graphReferences: true,
        exactSuppliedReferenceRegistry: true, marginsIncludingStrokeAndText: true,
        titleReserve: true, helveticaTextFit: true, conservativeNodeBoundingBoxesDisjoint: true,
        properPolylineCrossingsAbsent: true, vectorOnlyBlackAndWhite: true, canonicalScene: true,
        completeGeometryInspection: false,
      },
      warnings: [...new Set(warnings)].sort(compare),
      semanticApproval: false, usptoAcceptance: false,
      semantic: { newMatterApproval: false, sourcePassagesVerified: false,
        referenceCorrespondenceApproval: false, independentPerFigureDiscrepancyReviewRequired: true },
    },
  };
}
