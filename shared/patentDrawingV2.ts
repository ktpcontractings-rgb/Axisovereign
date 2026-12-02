import { z } from "zod";

/** Data only: the same ASCII/injection restrictions and original bounds as v1. */
const printableText = (max: number) => z.string().min(1).max(max)
  .regex(/^[\x20-\x7e]+$/, "Use plain printable ASCII without control characters")
  .regex(/^(?!.*(?:<\/?[A-Za-z][^>]*>|<!|<\?|(?:[A-Za-z][A-Za-z0-9+.-]*:\/\/)|www\.|(?:javascript|data):|\b(?:eval|Function)\s*\(|\bfunction\s*\(|=>|\b(?:import|export)\s+|\b(?:const|let|var)\s+\w+\s*=)).*$/i,
    "Markup, URLs and executable-code input are not supported")
  .describe("Plain printable ASCII text; literal comparison signs are allowed, not markup, URLs or code");
const identifier = z.string().min(1).max(32).regex(/^[A-Za-z][A-Za-z0-9_-]*$/);
const coordinate = z.number().finite().min(0).max(279.4);
const dimension = z.number().finite().min(8).max(229.4);
const pointSchema = z.strictObject({ x: coordinate, y: coordinate });
const referenceNumeral = z.string().min(1).max(8).regex(/^[0-9]{1,6}[A-Za-z]{0,2}$/)
  .describe("Exact caller-supplied reference numeral; not inferred from labels");
const provenanceFields = {
  sourcePassageIds: z.array(z.string().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/)).max(5)
    .describe("Original supporting passage IDs asserted by the caller, not authenticated; empty means no mapping supplied"),
  labelOrigin: z.enum(["source-verbatim", "owner-brief", "drafting-convention", "unmapped"]),
};
const nodeSchema = z.strictObject({
  id: identifier, ...provenanceFields,
  shape: z.enum(["rectangle", "roundedRect", "diamond", "circle"]),
  x: coordinate, y: coordinate, w: dimension, h: dimension,
  lines: z.array(printableText(80)).min(0).max(5)
    .describe("Ordered labels; empty is permitted only for circles. Registry numeral, if any, is rendered last."),
  referenceNumeral: referenceNumeral.optional(),
  icon: z.enum(["stacked-blocks", "node-link", "shield-check", "process-flow"]).optional(),
  iconBox: z.strictObject({ x: coordinate, y: coordinate,
    w: z.number().finite().min(2).max(20), h: z.number().finite().min(2).max(20) }).optional()
    .describe("Explicit absolute mm icon box, supplied with icon; runtime checks stroke-expanded box inside actual node shape with 2 mm padding"),
  textPosition: pointSchema.optional()
    .describe("Absolute left x and first alphabetic baseline y in mm for all ordered node label/numeral lines; otherwise centered"),
});
const edgeSchema = z.strictObject({
  id: identifier, ...provenanceFields,
  from: identifier, to: identifier,
  points: z.array(pointSchema).min(2).max(10),
  style: z.enum(["solid", "dashed", "dash-dot", "short-dash"]).default("solid"),
  arrow: z.enum(["end", "start", "both", "none"]).default("none"),
  label: printableText(80).optional(),
  labelLines: z.array(printableText(80)).min(1).max(3).optional(),
  labelPosition: pointSchema.optional()
    .describe("Left x and first alphabetic baseline y in mm; required with exactly one of label or labelLines"),
  arrowheadSize: z.enum(["normal", "compact"]).default("normal")
    .describe("Open vector arrowheads: normal back 2.5 / half-width 1.2 mm, compact 1.25 / 0.6; runtime validates terminal gap clearance"),
});
const frameSchema = z.strictObject({
  id: identifier, ...provenanceFields,
  x: coordinate, y: coordinate, w: dimension, h: dimension,
  style: z.enum(["solid", "dashed"]),
  label: printableText(80), labelPosition: pointSchema,
  memberNodeIds: z.array(identifier).min(1).max(30)
    .describe("Unique exact membership: every named node must be contained with stroke clearance; no additional or partially intersecting nodes allowed"),
});
const bracketSchema = z.strictObject({
  id: identifier, ...provenanceFields,
  x: coordinate, y: coordinate,
  w: z.number().finite().min(1).max(229.4), h: z.number().finite().min(1).max(229.4),
  side: z.enum(["left", "right"])
    .describe("left: vertical at x, ticks extend right; right: vertical at x+w, ticks extend left; no generated label"),
});
const annotationSchema = z.strictObject({
  id: identifier, ...provenanceFields,
  lines: z.array(printableText(80)).min(1).max(5), x: coordinate, y: coordinate,
}).describe("Explicit absolute left x / first alphabetic baseline y; fixed Helvetica 4.6 mm / 6 mm line height");
const structuralSceneSchema = z.strictObject({
  version: z.literal(2),
  figureNumber: z.number().int().min(1).max(99), title: printableText(100),
  sourceBriefSha256: z.string().regex(/^[0-9a-fA-F]{64}$/),
  revision: z.string().min(1).max(24).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  sheet: z.strictObject({ format: z.literal("Letter"), orientation: z.enum(["portrait", "landscape"]) }),
  referenceRegistry: z.array(z.strictObject({ nodeId: identifier, referenceNumeral })).max(30).default([])
    .describe("Exact supplied node/numeral mappings; authenticity and legal correspondence require independent review"),
  nodes: z.array(nodeSchema).min(1).max(30), edges: z.array(edgeSchema).max(50),
  frames: z.array(frameSchema).max(8).default([]),
  brackets: z.array(bracketSchema).max(8).default([]),
  annotations: z.array(annotationSchema).max(30).default([]),
}).describe("Bounded vector patent draft v2. Letter; top/left/right/bottom margins 25/25/15/10 mm, bottom title reserve 22 mm, stroke 0.35 mm, Helvetica 4.6 mm, line height 6 mm. Coordinates canonicalized to 0.001 mm. Structural schema rejects all unknown properties; runtime enforces global IDs, exact registry, actual-shape text/icon fits, frame membership, exact edge boundary anchors, terminal arrow gaps and partial geometric checks. No arbitrary paths/assets/colors/markup/execution. Provenance is asserted, not source or new-matter approval.");

/** Structural contract; cross-object and physical geometry invariants are runtime checks. */
export const PATENT_SCENE_V2_JSON_SCHEMA = z.toJSONSchema(structuralSceneSchema, { io: "input" });

export const patentSceneV2Schema = structuralSceneSchema.superRefine((scene, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  const ids = new Set<string>();
  for (const key of ["nodes", "edges", "frames", "brackets", "annotations"] as const) {
    for (const [i, element] of scene[key].entries()) {
      if (ids.has(element.id)) issue([key, i, "id"], "Duplicate global element id");
      ids.add(element.id);
    }
  }
  const nodeIds = new Set(scene.nodes.map(n => n.id));
  const anchorIds = new Set([...nodeIds, ...scene.frames.map(f => f.id)]);
  for (const [i, node] of scene.nodes.entries()) {
    if (node.shape === "circle" && node.w !== node.h) issue(["nodes", i, "h"], "Circle requires equal w and h");
    if (node.lines.length === 0 && node.shape !== "circle") issue(["nodes", i, "lines"], "Empty lines are permitted only for circles");
    if ((node.icon === undefined) !== (node.iconBox === undefined))
      issue(["nodes", i, "iconBox"], "Icon and iconBox must be supplied together");
    if (node.textPosition && node.lines.length === 0 && !node.referenceNumeral)
      issue(["nodes", i, "textPosition"], "textPosition requires rendered node text");
  }
  for (const [i, edge] of scene.edges.entries()) {
    if (!anchorIds.has(edge.from)) issue(["edges", i, "from"], "Unknown from node/frame id");
    if (!anchorIds.has(edge.to)) issue(["edges", i, "to"], "Unknown to node/frame id");
    if (edge.label !== undefined && edge.labelLines !== undefined)
      issue(["edges", i, "labelLines"], "label and labelLines are mutually exclusive");
    if ((edge.label !== undefined || edge.labelLines !== undefined) !== (edge.labelPosition !== undefined))
      issue(["edges", i, "labelPosition"], "Label or labelLines and explicit labelPosition must be supplied together");
  }
  for (const [i, frame] of scene.frames.entries()) {
    const members = new Set<string>();
    for (const [j, id] of frame.memberNodeIds.entries()) {
      if (!nodeIds.has(id)) issue(["frames", i, "memberNodeIds", j], "Unknown frame member node id");
      if (members.has(id)) issue(["frames", i, "memberNodeIds", j], "Duplicate frame member node id");
      members.add(id);
    }
  }
  const registryByNode = new Map<string, string>();
  const registeredNumerals = new Set<string>();
  for (const [i, entry] of scene.referenceRegistry.entries()) {
    if (!nodeIds.has(entry.nodeId)) issue(["referenceRegistry", i, "nodeId"], "Unknown registry node id");
    if (registryByNode.has(entry.nodeId)) issue(["referenceRegistry", i, "nodeId"], "Duplicate registry node id");
    if (registeredNumerals.has(entry.referenceNumeral)) issue(["referenceRegistry", i, "referenceNumeral"], "Duplicate registry reference numeral");
    registryByNode.set(entry.nodeId, entry.referenceNumeral);
    registeredNumerals.add(entry.referenceNumeral);
  }
  for (const [i, node] of scene.nodes.entries()) if (node.referenceNumeral !== registryByNode.get(node.id))
    issue(["nodes", i, "referenceNumeral"], "Reference numeral must exactly match the supplied registry (including omission)");
});

/** Parsed canonical output includes explicit edge defaults and empty optional collections. */
export type PatentSceneV2 = z.infer<typeof patentSceneV2Schema>;
