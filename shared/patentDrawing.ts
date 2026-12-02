import { z } from "zod";

/** Text is data only. Neither renderer accepts markup, assets, URLs or programs. */
const printableText = (max: number) => z.string().min(1).max(max)
  .regex(/^[\x20-\x7e]+$/, "Use plain printable ASCII without control characters")
  .regex(/^(?!.*(?:<\/?[A-Za-z][^>]*>|<!|<\?|(?:[A-Za-z][A-Za-z0-9+.-]*:\/\/)|www\.|(?:javascript|data):|\b(?:eval|Function)\s*\(|\bfunction\s*\(|=>|\b(?:import|export)\s+|\b(?:const|let|var)\s+\w+\s*=)).*$/i,
    "Markup, URLs and executable-code input are not supported")
  .describe("Plain printable ASCII text; literal comparison signs are allowed, not markup, URLs or code");
const identifier = z.string().min(1).max(32).regex(/^[A-Za-z][A-Za-z0-9_-]*$/);
const coordinate = z.number().finite().min(0).max(279.4);
const pointSchema = z.strictObject({ x: coordinate, y: coordinate });
const referenceNumeral = z.string().min(1).max(8).regex(/^[0-9]{1,6}[A-Za-z]{0,2}$/)
  .describe("Exact caller-supplied reference numeral; not inferred from labels");

const provenanceFields = {
  sourcePassageIds: z.array(z.string().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/)).max(5)
    .describe("Caller-supplied original supporting passage IDs; empty means no mapping supplied; not independently verified"),
  labelOrigin: z.enum(["source-verbatim", "owner-brief", "drafting-convention", "unmapped"]),
};

const nodeSchema = z.strictObject({
  id: identifier,
  ...provenanceFields,
  shape: z.enum(["rectangle", "roundedRect", "diamond", "circle"]),
  x: coordinate,
  y: coordinate,
  w: z.number().finite().min(8).max(229.4),
  h: z.number().finite().min(8).max(229.4),
  lines: z.array(printableText(80)).min(1).max(5),
  referenceNumeral: referenceNumeral.optional(),
});
const edgeSchema = z.strictObject({
  id: identifier,
  ...provenanceFields,
  from: identifier,
  to: identifier,
  points: z.array(pointSchema).min(2).max(10),
  style: z.enum(["solid", "dashed", "dash-dot", "short-dash"]).default("solid"),
  arrow: z.enum(["end", "start", "both", "none"]).default("none"),
  label: printableText(80).optional(),
  labelPosition: pointSchema.optional().describe("Label left edge and alphabetic baseline in mm; required together with label"),
});

const structuralSceneSchema = z.strictObject({
  version: z.literal(1),
  figureNumber: z.number().int().min(1).max(99),
  title: printableText(100),
  sourceBriefSha256: z.string().regex(/^[0-9a-fA-F]{64}$/),
  revision: z.string().min(1).max(24).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  sheet: z.strictObject({
    format: z.literal("Letter"),
    orientation: z.enum(["portrait", "landscape"]),
  }),
  /** The integration must bind this to an owner-approved registry, not model claims. */
  referenceRegistry: z.array(z.strictObject({
    nodeId: identifier,
    referenceNumeral,
  })).max(30).default([]).describe("Exact node-to-numeral mappings supplied by the caller; authenticity and legal correspondence require independent review"),
  nodes: z.array(nodeSchema).min(1).max(30),
  edges: z.array(edgeSchema).max(50),
}).describe("Bounded vector patent draft v1. Letter only; fixed minimum margins top 25, left 25, right 15, bottom 10 mm, additional bottom 22 mm title reserve, 0.35 mm stroke and Helvetica 4.6 mm. Runtime additionally validates graph references, registry equality, geometry and text fit. Coordinates normalize to 0.001 mm. Passage IDs and label origins are assertions for independent per-figure discrepancy review, not verified support or new-matter approval.");

/** Structural JSON schema also rejects extra properties at every object level.
 * Cross-object invariants and physical text/geometry checks are enforced at runtime.
 */
export const PATENT_SCENE_JSON_SCHEMA = z.toJSONSchema(structuralSceneSchema, { io: "input" });

export const patentSceneSchema = structuralSceneSchema.superRefine((scene, ctx) => {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path, message });
  const nodeIds = new Set<string>();
  for (const [i, node] of scene.nodes.entries()) {
    if (nodeIds.has(node.id)) issue(["nodes", i, "id"], "Duplicate node id");
    nodeIds.add(node.id);
    if (node.shape === "circle" && node.w !== node.h)
      issue(["nodes", i, "h"], "Circle requires equal w and h");
  }
  const edgeIds = new Set<string>();
  for (const [i, edge] of scene.edges.entries()) {
    if (edgeIds.has(edge.id)) issue(["edges", i, "id"], "Duplicate edge id");
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.from)) issue(["edges", i, "from"], "Unknown from node id");
    if (!nodeIds.has(edge.to)) issue(["edges", i, "to"], "Unknown to node id");
    if ((edge.label === undefined) !== (edge.labelPosition === undefined))
      issue(["edges", i, "labelPosition"], "Label and explicit labelPosition must be supplied together");
  }
  const registryByNode = new Map<string, string>();
  const registeredNumerals = new Set<string>();
  for (const [i, entry] of scene.referenceRegistry.entries()) {
    if (!nodeIds.has(entry.nodeId)) issue(["referenceRegistry", i, "nodeId"], "Unknown registry node id");
    if (registryByNode.has(entry.nodeId)) issue(["referenceRegistry", i, "nodeId"], "Duplicate registry node id");
    if (registeredNumerals.has(entry.referenceNumeral))
      issue(["referenceRegistry", i, "referenceNumeral"], "Duplicate registry reference numeral");
    registryByNode.set(entry.nodeId, entry.referenceNumeral);
    registeredNumerals.add(entry.referenceNumeral);
  }
  for (const [i, node] of scene.nodes.entries()) {
    if (node.referenceNumeral !== registryByNode.get(node.id))
      issue(["nodes", i, "referenceNumeral"], "Reference numeral must exactly match the supplied registry (including omission)");
  }
});

/** Parsed/normalized output type; edge defaults and an empty registry are explicit. */
export type PatentScene = z.infer<typeof patentSceneSchema>;
