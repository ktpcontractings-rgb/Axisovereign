import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { and, desc, eq } from "drizzle-orm";
import { getDb, getOwnedSession, getOwnedVaultDocument, getRecoveredAgents } from "../server/db";
import { storagePut } from "../server/storage";
import { agentCollaborationHandoffs, vaultDocuments, truthLedgerEntries, forensicEvents, boardroomMessages, researchSprints } from "../drizzle/schema";
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
async function main(){
 const db=await getDb(),session=await getOwnedSession(300001,1),companion=await getOwnedVaultDocument(540002,1),source=await getOwnedVaultDocument(2730001,1);
 if(!db||!session?.isActive||companion?.classification!=="internal"||source?.classification!=="internal")throw Error("Active owner consultation and internal sources required");
 const active=await getRecoveredAgents();
 for(const slug of ["research-retrieval-agent","lattice-engineer","archimedes"])if(!active.some(a=>a.slug===slug&&a.status==="active"))throw Error(`Active target unavailable: ${slug}`);
 const md=await readFile("docs/companion-540002-evidence-matrix.md"),json=await readFile("docs/companion-540002-evidence.json"),result=JSON.parse(json.toString());
 if(result.zip.computedSha256!==companion.sha256Hash||result.source.computedSha256!==source.sha256Hash||result.zip.content.archive.entryCount!==1||result.comparison.length!==1||!result.comparison[0].identicalBytesBySha256||!result.comparison[0].identicalDerivedGeometry)throw Error("Inspected evidence does not match current source metadata");
 const reportHash=sha(md),evidenceHash=sha(json),ref=`companion-review:vault:540002:report:${reportHash}`;
 const existing=(await db.select({id:vaultDocuments.id}).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy,1),eq(vaultDocuments.sourceRef,ref))).limit(1))[0];
 if(existing){console.log("Exact report already registered",existing.id);return;}
 const before=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,1))).limit(1))[0];
 const reportStored=await storagePut(`1-internal-reviews/companion-540002/${reportHash}/companion-540002-evidence-matrix.md`,md,"text/markdown");
 const evidenceStored=await storagePut(`1-internal-reviews/companion-540002/${evidenceHash}/companion-540002-evidence.json`,json,"application/json");
 const receipt=await db.transaction(async tx=>{
  const metadata={isPublic:false,sprintId:240001,companionVaultId:540002,companionSha256:result.zip.computedSha256,sourceVaultId:2730001,sourceSha256:result.source.computedSha256,reportHash,evidenceHash,reviewedAtUtc:result.reviewedAtUtc,retrievalAuditIds:result.retrievalAudits.map((a:any)=>a.id),releaseStatus:"internal-only",independentAcceptance:false,geometryRepaired:false};
  const r=await tx.insert(vaultDocuments).values({fileName:"companion-540002-evidence-matrix.md",fileType:"text/markdown",fileSizeBytes:md.length,sha256Hash:reportHash,storageKey:reportStored.key,storageUrl:reportStored.url,classification:"internal",status:"pending",objectAvailability:"managed",sourceRef:ref,uploadedBy:1,metadata});
  const reportVaultId=Number(r[0].insertId);
  const e=await tx.insert(vaultDocuments).values({fileName:"companion-540002-evidence.json",fileType:"application/json",fileSizeBytes:json.length,sha256Hash:evidenceHash,storageKey:evidenceStored.key,storageUrl:evidenceStored.url,classification:"internal",status:"pending",objectAvailability:"managed",sourceRef:`${ref}:evidence`,uploadedBy:1,metadata:{...metadata,reportVaultId}});
  const evidenceVaultId=Number(e[0].insertId);
  const common={sprintId:240001,ownerId:1,sessionId:300001,originalHandoffId:2010001,priorGeometryReportVaultId:3060001,priorGeometryHandoffId:2340001,companionVaultId:540002,companionName:companion.fileName,companionByteSize:result.zip.byteSize,companionSha256:result.zip.computedSha256,
   sourceVaultId:2730001,sourceSha256:result.source.computedSha256,reportVaultId,reportHash,evidenceVaultId,evidenceHash,retrievalAuditIds:result.retrievalAudits.map((a:any)=>a.id),
   archive:result.zip.content.archive,comparison:result.comparison,classification:"internal",commercialDisposition:"No pricing, licensing, fabrication or external release; geometry/process data package not qualified",boundary:"Executed tool results. Proposed review request only, not actual recipient acknowledgment or independent acceptance. Sources unchanged; sprint not completed."};
  const handoffs=[];
  for(const target of ["lattice-engineer","archimedes"]){
   const packet=JSON.stringify({...common,reviewerSlug:target,requestedReview:target==="lattice-engineer"
    ? "Interpret duplicate geometry, exact-coordinate boundary/vertex-link findings, unknown units/topology/revision and intended repair/re-export acceptance. Locate controlling design/source specification outside this one-STL ZIP. No repair, FEA, machine execution or performance claims requested. Record your actual response separately."
    : "Reconcile distinct ZIP hash with expanded member/source hash, fresh audits, prior review/handoff and historical generation context. Preserve historical dates and original records. Identify controlling revision/authorship evidence gaps; duplicate packaging is not specification or independent engineering proof. Record actual response and hash separately."});
   const h=await tx.insert(agentCollaborationHandoffs).values({ownerId:1,sessionId:300001,fromAgentSlug:"research-retrieval-agent",toAgentSlug:target,collaborationType:"handoff",objective:`Companion Vault 540002: ${target==="lattice-engineer"?"geometry interpretation":"provenance reconciliation"} against Vault 2730001`,packet,status:"proposed",handoffHash:sha(packet),sourceRef:ref});
   handoffs.push({handoffId:Number(h[0].insertId),toAgentSlug:target,status:"proposed",handoffHash:sha(packet)});
  }
  const l=await tx.insert(truthLedgerEntries).values({eventType:"custom",description:`Executed internal companion review: Vault 540002 ZIP contains one STL matching fresh Vault 2730001 bytes/mesh; no specification/process/revision member. Report Vault ${reportVaultId}, evidence Vault ${evidenceVaultId}. Proposed geometry/provenance handoffs ${handoffs.map(h=>h.handoffId).join(", ")}. No acknowledgment, repair, commercialization or sprint completion.`,proofHash:reportHash,relatedDocumentId:reportVaultId,createdBy:1});
  const ledgerId=Number(l[0].insertId);
  const content=`[Internal tool execution — not agent speech] Companion Vault 540002 (${companion.fileName}) retrieved: ${result.zip.byteSize} bytes, SHA-256 match ${result.zip.computedSha256}. Complete ZIP has one 324084-byte STL; member digest ${result.source.computedSha256} matches freshly retrieved Vault 2730001 and all parsed mesh results. This is duplicate packaging, not repaired geometry or a separate units/material/process/design specification. Current mesh remains open; units/topology/revision and AMIL/QRLS mapping unresolved. Evidence matrix: private Vault ${reportVaultId}; detailed evidence Vault ${evidenceVaultId}; Ledger ${ledgerId}. Rocky → @lattice-engineer handoff ${handoffs[0].handoffId} and Rocky → @archimedes handoff ${handoffs[1].handoffId}, both proposed—not acknowledged. Sprint 240001 remains unclosed. No pricing, licensing, manufacturing, repairs or external release occurred.`;
  const m=await tx.insert(boardroomMessages).values({sessionId:300001,userId:1,agentId:null,role:"system",content,sourceRef:ref});
  const messageId=Number(m[0].insertId);
  const prior=(await tx.select({hash:forensicEvents.hash}).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
  const details={ownerId:1,sessionId:300001,reportVaultId,reportHash,evidenceVaultId,evidenceHash,companionVaultId:540002,companionSha256:result.zip.computedSha256,sourceVaultId:2730001,sourceSha256:result.source.computedSha256,handoffs,ledgerId,messageId,retrievalAuditIds:result.retrievalAudits.map((a:any)=>a.id),sprintBefore:before,sprintStatusChanged:false,sourceBytesChanged:false,externalRelease:false,geometryRepair:false};
  const a=await tx.insert(forensicEvents).values({action:"companion_artifact_byte_geometry_comparison",entityType:"vault_document",entityId:reportVaultId,hash:sha(JSON.stringify({previousHash:prior??null,details})),previousHash:prior,performedBy:1,details});
  return {...details,auditEventId:Number(a[0].insertId),registeredAtUtc:new Date().toISOString()};
 });
 const after=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,1))).limit(1))[0];
 const out={...receipt,sprintAfter:after};
 await writeFile("docs/companion-540002-registration.json",JSON.stringify(out,null,2)+"\n");console.log(JSON.stringify(out));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
