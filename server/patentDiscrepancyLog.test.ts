import { describe, it, expect } from "vitest";
import { validateCompleteDiscrepancyReview, writtenDiscrepancyLog } from "./patentDiscrepancyLog";
const expected = { reviewerSlug: "sarah-mitchell", figureNumber: 2, elementIds: ["node.execution", "edge.feedback"], passageIds: ["P6-Execution", "BRIEF-F2"] };
const base = () => ({ reviewerSlug: "sarah-mitchell", figureNumber: 2, entries: [
  { elementId: "node.execution", drawnTextOrMeaning: "Execution", sourcePassageIds: ["P6-Execution"], support: "source-verbatim", introducedOrChangedLabel: false, discrepancy: "", requiredAction: "" },
  { elementId: "edge.feedback", drawnTextOrMeaning: "No to feedback", sourcePassageIds: ["BRIEF-F2"], support: "owner-brief-only", introducedOrChangedLabel: true, discrepancy: "Not found in original passage", requiredAction: "Obtain support or revise before finalization" },
], semanticDisposition: "REQUIRES_REVISION", summary: "Feedback loop requires original support review.", professionalNewMatterDecision: false, usptoAcceptance: false, externalReleaseAuthorized: false });
describe("complete written discrepancy logs", () => {
  it("accepts a fully accounted, explicitly bounded review", () => expect(validateCompleteDiscrepancyReview(base(), expected).entries).toHaveLength(2));
  it("rejects a missing figure element", () => { const r = base(); r.entries.pop(); expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("EVERY"); });
  it("rejects a duplicated element in place of another", () => { const r = base(); r.entries[1].elementId = r.entries[0].elementId; expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("EVERY"); });
  it("rejects an invented source passage", () => { const r = base(); r.entries[0].sourcePassageIds = ["imaginary"]; expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("nonexistent"); });
  it("rejects asserted original support without a passage", () => { const r = base(); r.entries[0].sourcePassageIds = []; expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("requires"); });
  it("requires a written discrepancy and corrective action for unsupported elements", () => { const r = base(); r.entries[1].requiredAction = ""; expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("written discrepancy"); });
  it("rejects the wrong figure or reviewer", () => { const r = base(); r.reviewerSlug = "patent-illustrator"; expect(() => validateCompleteDiscrepancyReview(r, expected)).toThrow("Wrong"); });
  it("rejects a claimed professional new-matter decision", () => expect(() => validateCompleteDiscrepancyReview({ ...base(), professionalNewMatterDecision: true }, expected)).toThrow());
  it("writes every introduced label and source distinction into a bound per-figure log", () => { const r = validateCompleteDiscrepancyReview(base(), expected); const md = writtenDiscrepancyLog(r, {sceneSha256: "1".repeat(64),briefSha256: "2".repeat(64),originalSpecificationSha256: "3".repeat(64)}); expect(md).toContain("edge.feedback"); expect(md).toContain("Introduced or changed label: **yes**"); expect(md).toContain("Not found in original passage"); expect(md).toContain("missing-parts notice"); });
});
