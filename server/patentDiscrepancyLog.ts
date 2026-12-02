import { z } from "zod";
export const discrepancyEntrySchema = z.object({
  elementId: z.string().min(1).max(100),
  drawnTextOrMeaning: z.string().max(1500),
  sourcePassageIds: z.array(z.string().max(100)).max(8),
  support: z.enum(["source-verbatim", "source-supported", "partial", "owner-brief-only", "drafting-convention", "unmapped"]),
  introducedOrChangedLabel: z.boolean(),
  discrepancy: z.string().max(2000),
  requiredAction: z.string().max(1500),
}).strict();
export const discrepancyReviewSchema = z.object({
  reviewerSlug: z.string().min(1).max(64),
  figureNumber: z.number().int().positive(),
  entries: z.array(discrepancyEntrySchema).min(1).max(150),
  semanticDisposition: z.enum(["REQUIRES_REVISION", "INCONCLUSIVE", "ACCEPT_SCOPED_DRAFT"]),
  summary: z.string().min(10).max(4000),
  professionalNewMatterDecision: z.literal(false),
  usptoAcceptance: z.literal(false),
  externalReleaseAuthorized: z.literal(false),
}).strict();
export type DiscrepancyReview = z.infer<typeof discrepancyReviewSchema>;

/** No reviewer may silently omit an element or cite a nonexistent supporting passage. */
export function validateCompleteDiscrepancyReview(input: unknown, expected: { reviewerSlug: string; figureNumber: number; elementIds: string[]; passageIds: string[] }) {
  const review = discrepancyReviewSchema.parse(input);
  if (review.reviewerSlug !== expected.reviewerSlug || review.figureNumber !== expected.figureNumber) throw new Error("Wrong independent reviewer or figure identity");
  if (new Set(expected.elementIds).size !== expected.elementIds.length) throw new Error("Ambiguous duplicate inventory IDs");
  const ids = review.entries.map(e => e.elementId);
  if (ids.length !== expected.elementIds.length || new Set(ids).size !== ids.length || ids.some(id => !expected.elementIds.includes(id))) throw new Error("Discrepancy log must account for EVERY figure element exactly once");
  for (const e of review.entries) {
    if (e.sourcePassageIds.some(id => !expected.passageIds.includes(id))) throw new Error("Discrepancy log cites a nonexistent supporting passage");
    if (["source-verbatim", "source-supported", "partial"].includes(e.support) && !e.sourcePassageIds.length) throw new Error("A support assertion requires a source passage");
    if (["partial", "owner-brief-only", "unmapped"].includes(e.support) && (!e.discrepancy.trim() || !e.requiredAction.trim())) throw new Error("Unsupported or partial elements require a written discrepancy and action");
  }
  return review;
}

export function writtenDiscrepancyLog(review: DiscrepancyReview, binding: { sceneSha256: string; briefSha256: string; originalSpecificationSha256: string }) {
  const lines = [`# Figure ${review.figureNumber} — Independent Discrepancy Log`, "", `Reviewer: @${review.reviewerSlug} (registered AI research persona; not a practitioner determination).`, "", `Disposition: **${review.semanticDisposition}**. ${review.summary}`, "", `Scene SHA-256: \`${binding.sceneSha256}\``, `Owner brief SHA-256: \`${binding.briefSha256}\``, `Original filed specification copy SHA-256: \`${binding.originalSpecificationSha256}\``, "", "Each item below distinguishes original disclosure from later owner instructions and graphical drafting conventions. An AI support assessment is not a legal new-matter opinion or USPTO acceptance.", ""];
  for (const e of review.entries) lines.push(`## ${e.elementId}`, "", `Drawn label or relationship: ${e.drawnTextOrMeaning}`, "", `Support classification: **${e.support}**. Passage IDs: ${e.sourcePassageIds.join(", ") || "none"}. Introduced or changed label: **${e.introducedOrChangedLabel ? "yes" : "no"}**.`, "", `Discrepancy: ${e.discrepancy || "None identified within the supplied passages."}`, "", `Required action: ${e.requiredAction || "Retain within the scoped draft; qualified final review remains required."}`, "");
  lines.push("## Status boundary", "", "This log records an independent AI review of the bound typed scene and supplied source passages. It does not establish original deposit of drawings, priority entitlement, a professional new-matter decision, resolution of any missing-parts notice, or permission to file or disclose externally.", "");
  return lines.join("\n");
}
