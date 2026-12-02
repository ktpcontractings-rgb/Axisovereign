import { createHash } from "node:crypto";
import { jsPDF } from "jspdf";
import { patentSceneV2Schema, type PatentSceneV2 } from "../shared/patentDrawingV2";

const MARGINS = { top: 25, left: 25, right: 15, bottom: 10 } as const;
const TITLE_RESERVE_MM = 22;
const STROKE_MM = 0.35;
const FONT_MM = 4.6;
const CAP_HEIGHT_MM = FONT_MM * 0.718;
const DESCENT_MM = FONT_MM * 0.25;
const LINE_HEIGHT_MM = 6;
const TEXT_PADDING_MM = 2;
const EPS = 1e-7;
const DASHES = { solid: [], dashed: [3, 1.5], "dash-dot": [3, 1.2, 0.35, 1.2], "short-dash": [1, 1] } satisfies Record<PatentSceneV2["edges"][number]["style"], number[]>;

type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
type Segment = { a: Point; b: Point };
type TextItem = { text: string; x: number; y: number; width: number; box: Box; context: string };
type Node = PatentSceneV2["nodes"][number];
type Frame = PatentSceneV2["frames"][number];
type Anchor = Node | Frame;
type IconPrimitive = { kind: "path"; points: Point[]; closed: boolean } | { kind: "circle"; center: Point; radius: number };

export type PatentVectorDraftV2 = {
  scene: PatentSceneV2; svg: string; pdfBase64: string;
  svgSha256: string; pdfSha256: string; sceneSha256: string;
  preflight: {
    status: "draft"; rendererVersion: "bounded-vector-v2"; figureNumber: number;
    sheet: { format: "Letter"; orientation: "portrait" | "landscape"; widthMm: number; heightMm: number };
    marginsMm: typeof MARGINS; titleReserveMm: number; strokeMm: number;
    font: { family: "Helvetica"; sizeMm: number; approximateCapHeightMm: number; lineHeightMm: number };
    checks: {
      boundedSchema: true; finiteCoordinates: true; graphReferences: true; uniqueGlobalElementIds: true;
      exactSuppliedReferenceRegistry: true; exactFrameMembership: true; exactBoundaryAnchors: true;
      marginsIncludingStrokeAndText: true; titleReserve: true; helveticaTextFit: true;
      conservativeNodeBoundingBoxesDisjoint: true; iconsInsideNodeShapes: true; iconTextBoxesDisjoint: true;
      terminalArrowGaps: true; properPolylineCrossingsAbsent: true; vectorOnlyBlackAndWhite: true;
      canonicalScene: true; completeGeometryInspection: false;
    };
    warnings: string[]; semanticApproval: false; usptoAcceptance: false;
    semantic: { newMatterApproval: false; sourcePassagesVerified: false; referenceCorrespondenceApproval: false;
      independentPerFigureDiscrepancyReviewRequired: true };
  };
};

const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const round = (n: number) => Math.round(n * 1000) / 1000;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const num = (n: number) => Number(n.toFixed(6)).toString();
const xml = (text: string) => text.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
})[char]!);
const point = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });
const box = (b: Box): Box => ({ x: round(b.x), y: round(b.y), w: round(b.w), h: round(b.h) });
const passages = (ids: string[]) => [...new Set(ids)].sort(compare);
const byId = <T extends { id: string }>(items: T[]) => items.sort((a, b) => compare(a.id, b.id));

/** Sorted keys; only meaningful line order and polyline point order are preserved. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).filter(key => object[key] !== undefined).sort(compare)
      .map(key => `${JSON.stringify(key)}:${canonicalJson(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
function normalize(parsed: PatentSceneV2): PatentSceneV2 {
  const scene: PatentSceneV2 = {
    ...parsed, sourceBriefSha256: parsed.sourceBriefSha256.toLowerCase(),
    nodes: byId(parsed.nodes.map(n => ({ ...n, ...box(n), sourcePassageIds: passages(n.sourcePassageIds),
      ...(n.iconBox ? { iconBox: box(n.iconBox) } : {}),
      ...(n.textPosition ? { textPosition: point(n.textPosition) } : {}) }))),
    edges: byId(parsed.edges.map(e => ({ ...e, points: e.points.map(point), sourcePassageIds: passages(e.sourcePassageIds),
      ...(e.labelPosition ? { labelPosition: point(e.labelPosition) } : {}) }))),
    frames: byId(parsed.frames.map(f => ({ ...f, ...box(f), labelPosition: point(f.labelPosition),
      memberNodeIds: [...f.memberNodeIds].sort(compare), sourcePassageIds: passages(f.sourcePassageIds) }))),
    brackets: byId(parsed.brackets.map(b => ({ ...b, ...box(b), sourcePassageIds: passages(b.sourcePassageIds) }))),
    annotations: byId(parsed.annotations.map(a => ({ ...a, ...point(a), sourcePassageIds: passages(a.sourcePassageIds) }))),
    referenceRegistry: [...parsed.referenceRegistry].sort((a, b) => compare(a.nodeId, b.nodeId)),
  };
  return JSON.parse(canonicalJson(scene)) as PatentSceneV2;
}
function fail(context: string, message: string): never { throw new Error(`Patent vector v2 preflight: ${context}: ${message}`); }
function contains(outer: Box, inner: Box) {
  return inner.x >= outer.x - EPS && inner.y >= outer.y - EPS &&
    inner.x + inner.w <= outer.x + outer.w + EPS && inner.y + inner.h <= outer.y + outer.h + EPS;
}
function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}
function expanded(b: Box, delta: number): Box {
  return { x: b.x - delta, y: b.y - delta, w: b.w + 2 * delta, h: b.h + 2 * delta };
}
function assertBounds(b: Box, bounds: Box, context: string) {
  if (!contains(bounds, b)) fail(context, "outside fixed sheet margins or drawing title reserve (including stroke/text extents)");
}
function segments(points: Point[]): Segment[] { return points.slice(1).map((b, i) => ({ a: points[i], b })); }
function cross(a: Point, b: Point, p: Point) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); }
/** Only proper open-segment crossings; tangent, collinear and shared endpoints remain review limitations. */
function properCrossing(a: Segment, b: Segment) {
  const c1 = cross(a.a, a.b, b.a), c2 = cross(a.a, a.b, b.b);
  const c3 = cross(b.a, b.b, a.a), c4 = cross(b.a, b.b, a.b);
  return ((c1 > EPS && c2 < -EPS) || (c1 < -EPS && c2 > EPS)) &&
    ((c3 > EPS && c4 < -EPS) || (c3 < -EPS && c4 > EPS));
}
function segmentTouchesBox(s: Segment, b: Box) {
  if (contains(b, { ...s.a, w: 0, h: 0 }) || contains(b, { ...s.b, w: 0, h: 0 })) return true;
  const tl = { x: b.x, y: b.y }, tr = { x: b.x + b.w, y: b.y };
  const bl = { x: b.x, y: b.y + b.h }, br = { x: b.x + b.w, y: b.y + b.h };
  return [{ a: tl, b: tr }, { a: tr, b: br }, { a: br, b: bl }, { a: bl, b: tl }].some(boundary => properCrossing(s, boundary));
}
function insideNode(node: Node, p: Point, inset = 0) {
  const dx = Math.abs(p.x - (node.x + node.w / 2)), dy = Math.abs(p.y - (node.y + node.h / 2));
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
function assertInNode(node: Node, b: Box, context: string) {
  for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h])
    if (!insideNode(node, { x, y }, TEXT_PADDING_MM + STROKE_MM / 2))
      fail(`node ${node.id}`, `${context} does not fit inside actual shape with fixed padding; enlarge node or move/shorten content`);
}
/** Analytic centerline boundary, not v1's 0.5 mm band. Numeric tolerance is only 1e-7 mm.
 * For curved shapes use exactly representable boundary coordinates (e.g. cardinal points).
 */
function onBoundary(anchor: Anchor, p: Point) {
  const dx = Math.abs(p.x - (anchor.x + anchor.w / 2)), dy = Math.abs(p.y - (anchor.y + anchor.h / 2));
  const hx = anchor.w / 2, hy = anchor.h / 2;
  if ("shape" in anchor) {
    if (anchor.shape === "circle") return Math.abs(Math.hypot(dx, dy) - hx) <= EPS;
    if (anchor.shape === "diamond") return Math.abs(dx / hx + dy / hy - 1) <= EPS;
    if (anchor.shape === "roundedRect") {
      const r = Math.min(3, anchor.w / 4, anchor.h / 4);
      if (dx > hx + EPS || dy > hy + EPS) return false;
      if (dx > hx - r && dy > hy - r) return Math.abs(Math.hypot(dx - (hx - r), dy - (hy - r)) - r) <= EPS;
    }
  }
  return (Math.abs(dx - hx) <= EPS && dy <= hy + EPS) || (Math.abs(dy - hy) <= EPS && dx <= hx + EPS);
}
function pathBox(points: Point[]): Box {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
function arrowWings(tip: Point, toward: Point, size: "normal" | "compact"): Point[] {
  const dx = tip.x - toward.x, dy = tip.y - toward.y, length = Math.hypot(dx, dy);
  const back = size === "normal" ? 2.5 : 1.25, halfWidth = size === "normal" ? 1.2 : 0.6;
  const minimum = size === "normal" ? 2.8 : back + STROKE_MM / 2;
  if (length < minimum - EPS) fail("arrow", `terminal gap must be at least ${minimum} mm for ${size} arrowhead`);
  const ux = dx / length, uy = dy / length;
  return [{ x: tip.x - back * ux - halfWidth * uy, y: tip.y - back * uy + halfWidth * ux }, tip,
    { x: tip.x - back * ux + halfWidth * uy, y: tip.y - back * uy - halfWidth * ux }];
}

/** The only icon selectors. Geometry is fixed bounded vector data; never a font glyph,
 * caller path, SVG parser or image. Both output formats consume these same mm primitives.
 */
function iconGeometry(node: Node): IconPrimitive[] {
  if (!node.icon || !node.iconBox) return [];
  const b = node.iconBox;
  const p = (x: number, y: number): Point => point({ x: b.x + x * b.w, y: b.y + y * b.h });
  const path = (coords: number[][], closed = false): IconPrimitive => ({ kind: "path", points: coords.map(([x, y]) => p(x, y)), closed });
  const rect = (x: number, y: number, w: number, h: number) => path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
  const circle = (x: number, y: number): IconPrimitive => ({ kind: "circle", center: p(x, y), radius: round(Math.min(b.w, b.h) * 0.12) });
  switch (node.icon) {
    case "stacked-blocks": return [rect(0.08, 0.08, 0.58, 0.42), rect(0.2, 0.3, 0.58, 0.42), rect(0.32, 0.52, 0.58, 0.4)];
    case "node-link": return [path([[0.25, 0.25], [0.75, 0.25]]), path([[0.25, 0.25], [0.5, 0.75]]),
      path([[0.75, 0.25], [0.5, 0.75]]), circle(0.25, 0.25), circle(0.75, 0.25), circle(0.5, 0.75)];
    case "shield-check": return [path([[0.5, 0.08], [0.88, 0.22], [0.82, 0.64], [0.5, 0.92], [0.18, 0.64], [0.12, 0.22]], true),
      path([[0.28, 0.48], [0.44, 0.65], [0.73, 0.34]])];
    case "process-flow": return [path([[0.5, 0.25], [0.5, 0.39]]), path([[0.44, 0.32], [0.5, 0.39], [0.56, 0.32]]),
      path([[0.5, 0.61], [0.5, 0.75]]), path([[0.44, 0.68], [0.5, 0.75], [0.56, 0.68]]),
      rect(0.18, 0.05, 0.64, 0.2), rect(0.18, 0.4, 0.64, 0.2), rect(0.18, 0.75, 0.64, 0.2)];
  }
}
function bracketPoints(b: PatentSceneV2["brackets"][number]): Point[] {
  const vertical = b.side === "left" ? b.x : b.x + b.w, open = b.side === "left" ? b.x + b.w : b.x;
  return [{ x: open, y: b.y }, { x: vertical, y: b.y }, { x: vertical, y: b.y + b.h }, { x: open, y: b.y + b.h }];
}

/** Pure bounded data renderer. No v1 invocation, I/O, external requests, persistence,
 * owner-document access or execution. Caller enforces authorization and saves hash-bound scene.
 */
export function renderPatentVectorDraftV2(input: unknown): PatentVectorDraftV2 {
  const scene = normalize(patentSceneV2Schema.parse(input));
  patentSceneV2Schema.parse(scene); // Quantization must not silently repair invalid input.
  const portrait = scene.sheet.orientation === "portrait";
  const width = portrait ? 215.9 : 279.4, height = portrait ? 279.4 : 215.9;
  const printable: Box = { x: MARGINS.left, y: MARGINS.top,
    w: width - MARGINS.left - MARGINS.right, h: height - MARGINS.top - MARGINS.bottom };
  const drawing: Box = { ...printable, h: printable.h - TITLE_RESERVE_MM };
  const titleArea: Box = { x: printable.x, y: drawing.y + drawing.h, w: printable.w, h: TITLE_RESERVE_MM };
  const doc = new jsPDF({ orientation: scene.sheet.orientation, unit: "mm", format: "letter",
    compress: false, putOnlyUsedFonts: true, floatPrecision: 6 });
  doc.setFont("helvetica", "normal"); doc.setFontSize(FONT_MM * 72 / 25.4);
  doc.setDrawColor(0); doc.setTextColor("0"); doc.setFillColor("1");
  doc.setLineWidth(STROKE_MM); doc.setLineCap("round"); doc.setLineJoin("round");
  const warnings: string[] = [
    "DRAFT ONLY: independent semantic, reference-correspondence, new-matter and actual-size print inspection are required; no formal USPTO acceptance is asserted.",
    "Independent per-figure written discrepancy review must enumerate every element, icon convention, original supporting passage mapping and invented label; supplied passage IDs and labelOrigin are unverified assertions, not that review.",
    "Geometry inspection is partial and conservative: node boxes, frame membership, actual-shape content fit, exact boundary anchors, terminal arrow gaps and proper polyline crossings are checked; collinear/shared-point/tangent contacts, all arrow/line/shape collisions, frame/bracket intersections and all label collisions still require inspection.",
    "SVG requires Helvetica or a metric-compatible font; PDF uses built-in Helvetica. The 0.35 mm stroke is a fixed renderer drafting choice, not a universal USPTO rule.",
    "Only bounded single-sheet software-diagram primitives are rendered; this is not full mechanical CAD, source-image reconstruction or a finalized multi-sheet filing set.",
    "Frame membership is caller-supplied exact node membership, not inferred semantic grouping. Brackets have no inferred members or generated labels. Fixed icon selectors are drafting conventions, not verified source illustrations.",
    "PDF metadata uses a fixed epoch sentinel and scene-derived file ID, not the actual drafting date. Byte reproducibility is scoped to this renderer and installed dependency versions.",
    "Exact boundary anchors use analytic centerlines with 1e-7 mm numeric tolerance after 0.001 mm normalization; use representable curved-shape boundary points (for example cardinal points).",
    "White-filled nodes/icons can cover underlying routed edges; transparent grouping frames do not cover members. Inspect the exported PDF and actual-size print independently.",
  ];
  const textItems: TextItem[] = [];
  const textItem = (text: string, x: number, y: number, context: string): TextItem => {
    const glyphWidth = [...text].reduce((total, char) => total + doc.getTextWidth(char), 0);
    const measured = Math.max(doc.getTextWidth(text), glyphWidth);
    return { text, x, y, width: measured, context,
      box: { x: x - 0.2, y: y - FONT_MM, w: measured + 0.4, h: FONT_MM + DESCENT_MM } };
  };
  const nodeBoxes = scene.nodes.map(node => ({ node, box: expanded(node, STROKE_MM / 2) }));
  const icons = scene.nodes.map(node => ({ node, primitives: iconGeometry(node) }));
  for (const [i, { node, box: bounds }] of nodeBoxes.entries()) {
    assertBounds(bounds, drawing, `node ${node.id}`);
    for (const previous of nodeBoxes.slice(0, i)) if (overlaps(bounds, previous.box))
      fail(`nodes ${previous.node.id}/${node.id}`, "node overlap in conservative stroke-expanded bounding boxes");
    const iconBounds = node.iconBox ? expanded(node.iconBox, STROKE_MM / 2) : undefined;
    if (iconBounds) { assertBounds(iconBounds, drawing, `node ${node.id} icon`); assertInNode(node, iconBounds, "icon box"); }
    const lines = [...node.lines, ...(node.referenceNumeral ? [node.referenceNumeral] : [])];
    const blockHeight = FONT_MM + DESCENT_MM + (lines.length - 1) * LINE_HEIGHT_MM;
    const firstBaseline = node.textPosition?.y ?? node.y + (node.h - blockHeight) / 2 + FONT_MM;
    for (const [j, text] of lines.entries()) {
      const provisional = textItem(text, 0, firstBaseline + j * LINE_HEIGHT_MM, `node ${node.id} text`);
      const item = textItem(text, node.textPosition?.x ?? node.x + (node.w - provisional.width) / 2, provisional.y, provisional.context);
      assertBounds(item.box, drawing, item.context); assertInNode(node, item.box, "text");
      if (iconBounds && overlaps(item.box, iconBounds)) fail(`node ${node.id}`, "icon/text overlap in conservative stroke-expanded icon and text boxes; position lower labels explicitly");
      textItems.push(item);
    }
  }
  for (const { node, primitives } of icons) for (const primitive of primitives) {
    const extent = primitive.kind === "path" ? pathBox(primitive.points) : {
      x: primitive.center.x - primitive.radius, y: primitive.center.y - primitive.radius, w: 2 * primitive.radius, h: 2 * primitive.radius };
    if (!contains(node.iconBox!, extent)) fail(`node ${node.id}`, "fixed icon geometry exceeds normalized icon box");
    assertBounds(expanded(extent, STROKE_MM / 2), drawing, `node ${node.id} icon geometry`);
  }
  for (const frame of scene.frames) {
    assertBounds(expanded(frame, STROKE_MM / 2), drawing, `frame ${frame.id}`);
    const interior = expanded(frame, -STROKE_MM / 2);
    for (const { node, box: nodeBox } of nodeBoxes) {
      if (frame.memberNodeIds.includes(node.id)) {
        if (!contains(interior, nodeBox)) fail(`frame ${frame.id}`, `member ${node.id} is not contained with stroke clearance`);
      } else if (overlaps(expanded(frame, STROKE_MM / 2), nodeBox))
        fail(`frame ${frame.id}`, `extra nonmember node ${node.id} is contained or intersects frame; supply exact membership`);
    }
    const item = textItem(frame.label, frame.labelPosition.x, frame.labelPosition.y, `frame ${frame.id} label`);
    assertBounds(item.box, drawing, item.context); textItems.push(item);
  }
  const bracketPaths = scene.brackets.map(b => ({ bracket: b, points: bracketPoints(b) }));
  for (const { bracket, points } of bracketPaths) assertBounds(expanded(pathBox(points), STROKE_MM / 2), drawing, `bracket ${bracket.id}`);
  for (const annotation of scene.annotations) for (const [i, text] of annotation.lines.entries()) {
    const item = textItem(text, annotation.x, annotation.y + i * LINE_HEIGHT_MM, `annotation ${annotation.id}`);
    assertBounds(item.box, drawing, item.context); textItems.push(item);
  }
  const anchorById = new Map<string, Anchor>([...scene.nodes, ...scene.frames].map(n => [n.id, n]));
  const edgeSegments = scene.edges.map(edge => ({ edge, segments: segments(edge.points) }));
  const arrowPaths: { edgeId: string; points: Point[] }[] = [];
  for (const [i, { edge, segments: currentSegments }] of edgeSegments.entries()) {
    for (const [j, p] of edge.points.entries()) assertBounds(expanded({ ...p, w: 0, h: 0 }, STROKE_MM / 2), drawing, `edge ${edge.id} point ${j}`);
    const from = anchorById.get(edge.from)!, to = anchorById.get(edge.to)!;
    const end = edge.points.length - 1;
    if (!onBoundary(from, edge.points[0]) || !onBoundary(to, edge.points[end]))
      fail(`edge ${edge.id}`, "first and last point must meet exact from/to node/frame shape boundaries");
    // Terminal node interiors must not be used as apparent gaps. Frames may intentionally route inward.
    for (const [anchor, tip, toward] of [[from, edge.points[0], edge.points[1]], [to, edge.points[end], edge.points[end - 1]]] as const) {
      if ("shape" in anchor) {
        const length = Math.hypot(toward.x - tip.x, toward.y - tip.y);
        if (length === 0) fail(`edge ${edge.id}`, "zero-length segment after coordinate normalization");
        const t = Math.min(0.01, 0.01 / length);
        if (insideNode(anchor, { x: tip.x + (toward.x - tip.x) * t, y: tip.y + (toward.y - tip.y) * t }, EPS * 10))
          fail(`edge ${edge.id}`, "terminal segment enters its assigned node instead of the external gap");
      }
    }
    for (const [j, segment] of currentSegments.entries()) {
      if (Math.hypot(segment.b.x - segment.a.x, segment.b.y - segment.a.y) < 0.001 - EPS)
        fail(`edge ${edge.id}`, "zero-length segment after coordinate normalization");
      for (const earlier of currentSegments.slice(0, j)) if (properCrossing(segment, earlier)) fail(`edge ${edge.id}`, "self-crossing polyline");
      for (const previous of edgeSegments.slice(0, i)) for (const other of previous.segments)
        if (properCrossing(segment, other)) fail(`edges ${previous.edge.id}/${edge.id}`, "proper crossing-edge lines; reroute explicitly");
      for (const { node, box: bounds } of nodeBoxes) if (node.id !== edge.from && node.id !== edge.to && segmentTouchesBox(segment, bounds))
        warnings.push(`Edge ${edge.id} may intersect unrelated node ${node.id}; inspect routing.`);
    }
    const localArrows: Point[][] = [];
    if (edge.arrow === "start" || edge.arrow === "both") localArrows.push(arrowWings(edge.points[0], edge.points[1], edge.arrowheadSize));
    if (edge.arrow === "end" || edge.arrow === "both") localArrows.push(arrowWings(edge.points[end], edge.points[end - 1], edge.arrowheadSize));
    if (edge.arrow === "both") {
      const back = edge.arrowheadSize === "normal" ? 2.5 : 1.25;
      if (end === 1 && Math.hypot(edge.points[1].x - edge.points[0].x, edge.points[1].y - edge.points[0].y) < 2 * back + STROKE_MM - EPS)
        fail(`edge ${edge.id}`, "both arrowheads do not fit terminal gap with stroke clearance");
      if (overlaps(expanded(pathBox(localArrows[0]), STROKE_MM / 2), expanded(pathBox(localArrows[1]), STROKE_MM / 2)))
        fail(`edge ${edge.id}`, "both arrowheads overlap in conservative stroke-expanded boxes; enlarge terminal gaps");
    }
    for (const path of localArrows) {
      assertBounds(expanded(pathBox(path), STROKE_MM / 2), drawing, `edge ${edge.id} arrowhead`);
      for (const anchor of [from, to]) if ("shape" in anchor) for (const wing of [path[0], path[2]])
        if (insideNode(anchor, wing, EPS * 10)) fail(`edge ${edge.id}`, "arrowhead wing enters terminal node; enlarge/reroute the gap");
      arrowPaths.push({ edgeId: edge.id, points: path });
    }
    const labels = edge.labelLines ?? (edge.label === undefined ? [] : [edge.label]);
    for (const [j, text] of labels.entries()) {
      const item = textItem(text, edge.labelPosition!.x, edge.labelPosition!.y + j * LINE_HEIGHT_MM, `edge ${edge.id} label`);
      assertBounds(item.box, drawing, item.context); textItems.push(item);
    }
  }
  const numbering = textItem("1/1", 0, printable.y + 7, "sheet numbering");
  numbering.x = printable.x + (printable.w - numbering.width) / 2; numbering.box.x = numbering.x - 0.2;
  assertBounds(numbering.box, printable, "sheet numbering"); textItems.push(numbering);
  doc.setFont("helvetica", "bold");
  for (const [i, text] of [`FIG. ${scene.figureNumber}`, scene.title, `Rev ${scene.revision}`].entries()) {
    const provisional = textItem(text, 0, titleArea.y + 6 + i * 6, "figure/title/sheet numbering");
    const item = textItem(text, printable.x + (printable.w - provisional.width) / 2, provisional.y, provisional.context);
    assertBounds(item.box, titleArea, item.context); assertBounds(item.box, printable, item.context); textItems.push(item);
  }
  doc.setFont("helvetica", "normal");
  for (const item of [...scene.nodes, ...scene.edges, ...scene.frames, ...scene.brackets, ...scene.annotations]) {
    if (item.sourcePassageIds.length === 0) warnings.push(`Element ${item.id}: no source passage mapping supplied.`);
    if (item.labelOrigin !== "source-verbatim") warnings.push(`Element ${item.id}: labelOrigin=${item.labelOrigin}; independently review invented-label/source correspondence.`);
  }
  for (const [i, item] of textItems.entries()) {
    for (const previous of textItems.slice(0, i)) if (overlaps(item.box, previous.box)) warnings.push(`Text may overlap: ${previous.context} / ${item.context}.`);
    for (const { node, box: bounds } of nodeBoxes) if (item.context !== `node ${node.id} text` && overlaps(item.box, bounds)) warnings.push(`${item.context} may overlap node ${node.id}.`);
    for (const { node } of icons) if (node.iconBox && overlaps(item.box, expanded(node.iconBox, STROKE_MM / 2))) warnings.push(`${item.context} may overlap icon in node ${node.id}.`);
    for (const edge of edgeSegments) if (edge.segments.some(s => segmentTouchesBox(s, item.box))) warnings.push(`Edge ${edge.edge.id} may intersect ${item.context}; inspect text clearance.`);
    for (const { bracket, points } of bracketPaths) if (segments(points).some(s => segmentTouchesBox(s, item.box))) warnings.push(`Bracket ${bracket.id} may intersect ${item.context}; inspect text clearance.`);
    for (const frame of scene.frames) {
      const corners = [{ x: frame.x, y: frame.y }, { x: frame.x + frame.w, y: frame.y },
        { x: frame.x + frame.w, y: frame.y + frame.h }, { x: frame.x, y: frame.y + frame.h }, { x: frame.x, y: frame.y }];
      if (segments(corners).some(s => segmentTouchesBox(s, item.box))) warnings.push(`Frame ${frame.id} border may intersect ${item.context}; inspect text clearance.`);
    }
  }
  for (const { bracket, points } of bracketPaths) for (const { node, box: bounds } of nodeBoxes)
    if (segments(points).some(s => segmentTouchesBox(s, bounds))) warnings.push(`Bracket ${bracket.id} may intersect node ${node.id}; inspect grouping clearance.`);
  for (const arrow of arrowPaths) for (const item of textItems) if (segments(arrow.points).some(s => segmentTouchesBox(s, item.box))) warnings.push(`Arrowhead on edge ${arrow.edgeId} may intersect ${item.context}; inspect clearance.`);

  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}mm" height="${num(height)}mm" viewBox="0 0 ${num(width)} ${num(height)}">`,
    `<title>${xml(`Draft FIG. ${scene.figureNumber}: ${scene.title}`)}</title>`,
    `<desc>${xml("Bounded vector v2 draft; independent semantic, source-reference, new-matter and print review required.")}</desc>`,
    `<rect x="0" y="0" width="${num(width)}" height="${num(height)}" fill="white" stroke="none"/>`,
    `<g fill="none" stroke="black" stroke-width="${STROKE_MM}" stroke-linecap="round" stroke-linejoin="round">`];
  const drawPath = (points: Point[], closed = false, fillWhite = false) => {
    const d = points.map((p, i) => `${i ? "L" : "M"}${num(p.x)} ${num(p.y)}`).join(" ");
    parts.push(`<path d="${d}${closed ? " Z" : ""}"${fillWhite ? ' fill="white"' : ""}/>`);
    doc.moveTo(points[0].x, points[0].y); for (const p of points.slice(1)) doc.lineTo(p.x, p.y);
    if (closed) doc.close(); if (fillWhite) doc.fillStroke(); else doc.stroke();
  };
  // Transparent frame borders: S only, never FD/white fill.
  for (const frame of scene.frames) {
    const dashes = DASHES[frame.style]; doc.setLineDashPattern(dashes, 0);
    parts.push(`<rect data-element-id="${frame.id}" x="${num(frame.x)}" y="${num(frame.y)}" width="${num(frame.w)}" height="${num(frame.h)}" fill="none"${dashes.length ? ` stroke-dasharray="${dashes.join(" ")}"` : ""}/>`);
    doc.rect(frame.x, frame.y, frame.w, frame.h, "S");
  }
  for (const edge of scene.edges) {
    const dashes = DASHES[edge.style]; doc.setLineDashPattern(dashes, 0);
    parts.push(`<g data-element-id="${edge.id}"${dashes.length ? ` stroke-dasharray="${dashes.join(" ")}"` : ""}>`); drawPath(edge.points); parts.push("</g>");
  }
  doc.setLineDashPattern([], 0);
  for (const arrow of arrowPaths) drawPath(arrow.points);
  for (const { bracket, points } of bracketPaths) { parts.push(`<g data-element-id="${bracket.id}">`); drawPath(points); parts.push("</g>"); }
  parts.push("</g>", `<g fill="white" stroke="black" stroke-width="${STROKE_MM}" stroke-linecap="round" stroke-linejoin="round">`);
  for (const node of scene.nodes) {
    const { x, y, w, h } = node;
    if (node.shape === "circle") {
      parts.push(`<circle cx="${num(x + w / 2)}" cy="${num(y + h / 2)}" r="${num(w / 2)}"/>`); doc.circle(x + w / 2, y + h / 2, w / 2, "FD");
    } else if (node.shape === "diamond") {
      drawPath([{ x: x + w / 2, y }, { x: x + w, y: y + h / 2 }, { x: x + w / 2, y: y + h }, { x, y: y + h / 2 }], true, true);
    } else if (node.shape === "roundedRect") {
      const r = Math.min(3, w / 4, h / 4);
      parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${num(r)}" ry="${num(r)}"/>`); doc.roundedRect(x, y, w, h, r, r, "FD");
    } else { parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"/>`); doc.rect(x, y, w, h, "FD"); }
  }
  parts.push("</g>", `<g fill="none" stroke="black" stroke-width="${STROKE_MM}" stroke-linecap="round" stroke-linejoin="round">`);
  for (const { node, primitives } of icons) if (node.icon) {
    parts.push(`<g data-icon="${node.icon}" data-node-id="${node.id}">`);
    for (const primitive of primitives) {
      if (primitive.kind === "path") drawPath(primitive.points, primitive.closed, primitive.closed);
      else { parts.push(`<circle cx="${num(primitive.center.x)}" cy="${num(primitive.center.y)}" r="${num(primitive.radius)}" fill="white"/>`); doc.circle(primitive.center.x, primitive.center.y, primitive.radius, "FD"); }
    }
    parts.push("</g>");
  }
  parts.push("</g>", `<g fill="black" stroke="none" font-family="Helvetica, Arial, sans-serif" font-size="${FONT_MM}" font-kerning="none">`);
  for (const item of textItems) {
    const bold = item.context === "figure/title/sheet numbering"; doc.setFont("helvetica", bold ? "bold" : "normal");
    parts.push(`<text x="${num(item.x)}" y="${num(item.y)}" font-weight="${bold ? "bold" : "normal"}" textLength="${num(item.width)}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${xml(item.text)}</text>`); doc.text(item.text, item.x, item.y);
  }
  parts.push("</g>", "</svg>");
  const svg = parts.join("\n") + "\n", sceneSha256 = hash(JSON.stringify(scene));
  doc.setFileId(sceneSha256.slice(0, 32).toUpperCase()); doc.setCreationDate("D:20000101000000+00'00'");
  doc.setProperties({ title: `DRAFT FIG. ${scene.figureNumber}: ${scene.title}`,
    subject: `bounded-vector-v2; scene SHA-256 ${sceneSha256}; revision ${scene.revision}`, author: "", creator: "Bounded patent vector draft renderer v2" });
  const pdf = Buffer.from(doc.output("arraybuffer"));
  return { scene, svg, pdfBase64: pdf.toString("base64"), svgSha256: hash(svg), pdfSha256: hash(pdf), sceneSha256,
    preflight: { status: "draft", rendererVersion: "bounded-vector-v2", figureNumber: scene.figureNumber,
      sheet: { format: "Letter", orientation: scene.sheet.orientation, widthMm: width, heightMm: height },
      marginsMm: { ...MARGINS }, titleReserveMm: TITLE_RESERVE_MM, strokeMm: STROKE_MM,
      font: { family: "Helvetica", sizeMm: FONT_MM, approximateCapHeightMm: CAP_HEIGHT_MM, lineHeightMm: LINE_HEIGHT_MM },
      checks: { boundedSchema: true, finiteCoordinates: true, graphReferences: true, uniqueGlobalElementIds: true,
        exactSuppliedReferenceRegistry: true, exactFrameMembership: true, exactBoundaryAnchors: true,
        marginsIncludingStrokeAndText: true, titleReserve: true, helveticaTextFit: true,
        conservativeNodeBoundingBoxesDisjoint: true, iconsInsideNodeShapes: true, iconTextBoxesDisjoint: true,
        terminalArrowGaps: true, properPolylineCrossingsAbsent: true, vectorOnlyBlackAndWhite: true, canonicalScene: true, completeGeometryInspection: false },
      warnings: [...new Set(warnings)].sort(compare), semanticApproval: false, usptoAcceptance: false,
      semantic: { newMatterApproval: false, sourcePassagesVerified: false, referenceCorrespondenceApproval: false, independentPerFigureDiscrepancyReviewRequired: true } } };
}
