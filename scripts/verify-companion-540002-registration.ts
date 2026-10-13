import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { getDb, getOwnedVaultDocument } from "../server/db";
import { agentCollaborationHandoffs, researchSprints, truthLedgerEntries, forensicEvents, boardroomMessages, ledgerAccessAudit } from "../drizzle/schema";
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
async function main(){
 const r=JSON.parse(await readFile("docs/companion-540002-registration.json","utf8")),db=await getDb();if(!db)throw Error("Database unavailable");
 const report=await getOwnedVaultDocument(r.reportVaultId,1),evidence=await getOwnedVaultDocument(r.evidenceVaultId,1),zip=await getOwnedVaultDocument(540002,1),stl=await getOwnedVaultDocument(2730001,1);
 const mdHash=sha(await readFile("docs/companion-540002-evidence-matrix.md")),jsonHash=sha(await readFile("docs/companion-540002-evidence.json"));
 if(!report||!evidence||report.sha256Hash!==r.reportHash||evidence.sha256Hash!==r.evidenceHash||mdHash!==r.reportHash||jsonHash!==r.evidenceHash)throw Error("Report/evidence digest mismatch");
 for(const d of [report,evidence])if(d.classification!=="internal"||d.objectAvailability!=="managed"||(d.metadata as any)?.isPublic!==false)throw Error("Private evidence scope failed");
 if(zip?.sha256Hash!==r.companionSha256||stl?.sha256Hash!==r.sourceSha256)throw Error("Source metadata changed");
 for(const ref of r.handoffs){
  const h=(await db.select().from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId,1),eq(agentCollaborationHandoffs.id,ref.handoffId))).limit(1))[0];
  if(!h||h.toAgentSlug!==ref.toAgentSlug||h.status!=="proposed"||h.fromAgentSlug!=="research-retrieval-agent"||sha(h.packet)!==h.handoffHash||h.handoffHash!==ref.handoffHash)throw Error("Handoff state/hash mismatch");
  const p=JSON.parse(h.packet);if(p.reportVaultId!==r.reportVaultId||p.evidenceVaultId!==r.evidenceVaultId||p.companionSha256!==r.companionSha256||p.sourceSha256!==r.sourceSha256)throw Error("Packet source linkage mismatch");
 }
 for(const id of r.retrievalAuditIds){const a=(await db.select().from(ledgerAccessAudit).where(eq(ledgerAccessAudit.id,id)).limit(1))[0];if(a?.decision!=="allowed"||a.userId!==1||a.conversationId!==300001)throw Error("Retrieval audit missing");}
 const l=(await db.select().from(truthLedgerEntries).where(eq(truthLedgerEntries.id,r.ledgerId)).limit(1))[0];
 const f=(await db.select().from(forensicEvents).where(eq(forensicEvents.id,r.auditEventId)).limit(1))[0];
 const m=(await db.select().from(boardroomMessages).where(eq(boardroomMessages.id,r.messageId)).limit(1))[0];
 const s=(await db.select().from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,1))).limit(1))[0];
 if(l?.proofHash!==r.reportHash||l.relatedDocumentId!==r.reportVaultId||!f||m?.role!=="system"||m.agentId!==null||s?.reviewState!=="active")throw Error("Ledger/audit/notice/sprint link failed");
 console.log(JSON.stringify({verified:true,reportVaultId:report.id,evidenceVaultId:evidence.id,handoffs:r.handoffs.map((h:any)=>({id:h.handoffId,target:h.toAgentSlug,status:h.status})),ledgerId:l.id,auditEventId:f.id,systemMessageId:m.id,sprintState:s.reviewState}));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
