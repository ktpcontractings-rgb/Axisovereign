import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, getOwnedSession, getRecoveredAgents } from "./db";
import { agentCollaborationHandoffs, boardroomMessages, forensicEvents, truthLedgerEntries } from "../drizzle/schema";
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export function validateEvidenceReview(input:{response:string;reviewerSlug:string;targetSlug:string;packet:string;packetHash:string}){
 if(input.reviewerSlug!==input.targetSlug)throw Error("Review recipient mismatch");
 if(hash(input.packet)!==input.packetHash)throw Error("Review request packet hash mismatch");
 if(input.response.trim().length<200||input.response.length>30000)throw Error("Substantive bounded actual response required");
}
/** Completion is review activity only; packet findings never imply engineering acceptance or sprint closure. */
export async function recordActualEvidenceHandoffReview(input:{ownerId:number;sessionId:number;handoffId:number;reviewerSlug:string;response:string;respondedAtUtc:string;model:string;evidenceRefs:Array<{documentId:number;computedSha256:string;extractionStatus:string}>}){
 const db=await getDb(),session=await getOwnedSession(input.sessionId,input.ownerId);
 if(!db||!session?.isActive)throw Error("Active owner consultation required");
 const agent=(await getRecoveredAgents()).find(a=>a.slug===input.reviewerSlug&&a.status==="active");
 if(!agent)throw Error("Active reviewer unavailable");
 const ref=`actual-evidence-review:handoff:${input.handoffId}`;
 const original=(await db.select().from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.id,input.handoffId),eq(agentCollaborationHandoffs.ownerId,input.ownerId),eq(agentCollaborationHandoffs.sessionId,input.sessionId))).limit(1))[0];
 if(!original)throw Error("Owned handoff not found");
 validateEvidenceReview({response:input.response,reviewerSlug:input.reviewerSlug,targetSlug:original.toAgentSlug,packet:original.packet,packetHash:original.handoffHash});
 const existing=(await db.select().from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId,input.ownerId),eq(agentCollaborationHandoffs.sourceRef,ref),eq(agentCollaborationHandoffs.fromAgentSlug,input.reviewerSlug))).limit(1))[0];
 if(existing)return {alreadyRecorded:true,responseHandoffId:existing.id,responseSha256:JSON.parse(existing.packet).responseSha256};
 if(original.status!=="proposed"&&original.status!=="accepted")throw Error("Handoff is not awaiting review");
 const responseSha256=hash(input.response);
 return db.transaction(async tx=>{
  const packet=JSON.stringify({originalHandoffId:original.id,originalPacketHash:original.handoffHash,reviewer:{slug:agent.slug,id:agent.id,name:agent.name,originalAgentId:agent.originalAgentId},respondedAtUtc:input.respondedAtUtc,model:input.model,responseSha256,response:input.response,evidenceRefs:input.evidenceRefs,boundary:"Actual synthetic agent interpretation of freshly audited Rocky results. Review activity completed, not human certification, independent engineering approval, sprint closure or release."});
  const h=await tx.insert(agentCollaborationHandoffs).values({ownerId:input.ownerId,sessionId:input.sessionId,fromAgentSlug:agent.slug,toAgentSlug:original.fromAgentSlug,collaborationType:"handoff",objective:`Actual ${agent.slug} review of Handoff ${original.id}; disposition in response`,packet,status:"completed",handoffHash:hash(packet),sourceRef:ref});
  const responseHandoffId=Number(h[0].insertId);
  const m=await tx.insert(boardroomMessages).values({sessionId:input.sessionId,agentId:agent.id,role:"assistant",content:`[${agent.name}]: ${input.response}\n\n[Actual live-evidence review: request ${original.id}; response ${responseHandoffId}; UTC ${input.respondedAtUtc}; exact response SHA-256 ${responseSha256}. Completed review activity is not engineering approval or sprint completion.]`,sourceRef:ref});
  const messageId=Number(m[0].insertId);
  await tx.update(agentCollaborationHandoffs).set({status:"completed"}).where(and(eq(agentCollaborationHandoffs.id,original.id),eq(agentCollaborationHandoffs.ownerId,input.ownerId),eq(agentCollaborationHandoffs.toAgentSlug,agent.slug),eq(agentCollaborationHandoffs.status,original.status)));
  const prior=(await tx.select({hash:forensicEvents.hash}).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
  const details={ownerId:input.ownerId,sessionId:input.sessionId,requestHandoffId:original.id,requestPacketHash:original.handoffHash,previousStatus:original.status,reviewActivityStatus:"completed",reviewerSlug:agent.slug,reviewerId:agent.id,responseHandoffId,messageId,responseSha256,respondedAtUtc:input.respondedAtUtc,model:input.model,evidenceRefs:input.evidenceRefs,sprintStatusChanged:false,sourceBytesChanged:false,externalRelease:false};
  const a=await tx.insert(forensicEvents).values({action:"actual_evidence_handoff_review",entityType:"agent_collaboration_handoff",entityId:original.id,hash:hash(JSON.stringify({previousHash:prior??null,details})),previousHash:prior,performedBy:input.ownerId,details});
  const l=await tx.insert(truthLedgerEntries).values({eventType:"custom",description:`Actual internal ${agent.slug} review recorded for Handoff ${original.id}; response ${responseHandoffId}; fresh Rocky evidence linked. Review activity complete only. No sprint closure, engineering certification or external release.`,proofHash:hash(packet),createdBy:input.ownerId});
  return {...details,auditEventId:Number(a[0].insertId),ledgerId:Number(l[0].insertId)};
 });
}
