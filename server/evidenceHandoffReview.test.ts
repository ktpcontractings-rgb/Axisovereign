import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {validateEvidenceReview} from "./evidenceHandoffReview";
const packet=JSON.stringify({source:540002,target:"archimedes"});
const valid={reviewerSlug:"archimedes",targetSlug:"archimedes",packet,packetHash:createHash("sha256").update(packet).digest("hex"),response:"Actual review with live evidence; limitations and review disposition. ".repeat(5)};
describe("actual recipient-bound evidence handoff recording",()=>{
 it("accepts bounded substantive responses tied to exact recipient and packet",()=>{expect(()=>validateEvidenceReview(valid)).not.toThrow()});
 it("rejects mismatched reviewers, tampered packets and empty or oversized responses",()=>{
  expect(()=>validateEvidenceReview({...valid,reviewerSlug:"sigma"})).toThrow("recipient mismatch");
  expect(()=>validateEvidenceReview({...valid,packet:packet+" "})).toThrow("hash mismatch");
  expect(()=>validateEvidenceReview({...valid,response:"done"})).toThrow("Substantive");
  expect(()=>validateEvidenceReview({...valid,response:"x".repeat(30001)})).toThrow("Substantive");
 });
 it("preserves request packet bytes, owner scope, actual response hashes and no sprint updates",()=>{
  const code=readFileSync(new URL("./evidenceHandoffReview.ts",import.meta.url),"utf8");
  expect(code).toContain("eq(agentCollaborationHandoffs.ownerId,input.ownerId)");
  expect(code).toContain('set({status:"completed"})');expect(code).not.toContain('set({packet');
  expect(code).toContain("responseSha256=hash(input.response)");expect(code).toContain("sprintStatusChanged:false");
  expect(code).not.toContain("update(researchSprints)");expect(code).toContain("actual-evidence-review:handoff:");
 });
});
