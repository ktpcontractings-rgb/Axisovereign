import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { and, desc, eq } from "drizzle-orm";
import { getDb, getOwnedSession, getOwnedVaultDocument, getRecoveredAgents } from "../server/db";
import { storagePut } from "../server/storage";
import { vaultDocuments, agentCollaborationHandoffs, forensicEvents, truthLedgerEntries, boardroomMessages, researchSprints } from "../drizzle/schema";
const OWNER=1,SESSION=300001,SOURCE=2730001;
const sha=(s:Buffer|string)=>createHash("sha256").update(s).digest("hex");
async function main(){
 const db=await getDb(),session=await getOwnedSession(SESSION,OWNER),source=await getOwnedVaultDocument(SOURCE,OWNER);
 const agents=await getRecoveredAgents();
 if(!db||!session?.isActive||!source||source.classification!=="internal")throw Error("Source/session scope not eligible for internal derived review");
 if(!agents.some(a=>a.slug==="lattice-engineer"&&a.status==="active")||!agents.some(a=>a.slug==="research-retrieval-agent"&&a.status==="active"))throw Error("Current engineer or Rocky absent");
 const reportPath="docs/vault-2730001-geometry-identification.md";
 const report=await readFile(reportPath),data=JSON.parse(await readFile("docs/vault-2730001-geometry-identification.json","utf8"));
 const g=data.content.geometry;
 if(data.documentId!==SOURCE||data.computedSha256!==source.sha256Hash||g.parseStatus!=="success"||!data.reproducibility.identicalDerivedGeometry)throw Error("Review/source integrity linkage failed");
 const reportSha256=sha(report),resultSha256=sha(await readFile("docs/vault-2730001-geometry-identification.json"));
 const sourceRef=`geometry-review:vault:${SOURCE}:report:${reportSha256}`;
 const existing=(await db.select({id:vaultDocuments.id}).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy,OWNER),eq(vaultDocuments.sourceRef,sourceRef))).limit(1))[0];
 if(existing){console.log("Already registered exact report",existing.id);return;}
 const before=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,OWNER))).limit(1))[0];
 const key=`${OWNER}-internal-reviews/vault-${SOURCE}/${reportSha256}/vault-2730001-geometry-identification.md`;
 const stored=await storagePut(key,report,"text/markdown");
 const receipt=await db.transaction(async tx=>{
  const v=await tx.insert(vaultDocuments).values({fileName:"vault-2730001-geometry-identification.md",fileType:"text/markdown",fileSizeBytes:report.length,sha256Hash:reportSha256,storageKey:stored.key,storageUrl:stored.url,objectAvailability:"managed",classification:"internal",status:"pending",sourceRef,uploadedBy:OWNER,
   metadata:{isPublic:false,derivedFromVaultId:SOURCE,sourceSha256:data.computedSha256,resultSha256,parserVersion:g.parserVersion,reviewScope:"bounded-geometry-identification-only",sprintId:240001,retrievalAuditIds:data.retrievalAuditRefs.map((a:any)=>a.id),screenshotHashes:data.viewerScreenshots.map((s:any)=>({filename:s.filename,sha256:s.sha256})),engineeringGate:"revise",physicalValidation:false,units:"unknown",designMapping:"unestablished"}});
  const reportVaultId=Number(v[0].insertId);
  const packet=JSON.stringify({sprintId:240001,originalHandoffId:2010001,sourceVaultId:SOURCE,sourceSha256:data.computedSha256,reportVaultId,reportSha256,resultSha256,parserVersion:g.parserVersion,
   geometry:g,screenshotCorroboration:{triangleCount:6480,boundsMm:[10.43,10.5,10.5],viewerOpenEdgeLoops:474,viewerNonManifold:"pass-algorithm-unknown",byteIdentityNotShown:true},
   historicalLead:{sessionId:60089,ownerRequestMessageId:640830,generationStatementMessageId:640834,potentialCompanionZip:540002},
   unitsStatus:"historically-claimed-mm-and-viewer-mm-selection; authoritative-unit-record-unverified",mapping:"AMIL/QRLS/IPDL unestablished",
   request:"Interpret new measured geometry; preserve old response. Resolve controlling design/units/revision before FEA. No repair or release requested.",boundary:"Executed tool inspection; proposed agent handoff only, not an acknowledgment, certification, geometry repair or sprint completion"});
  const h=await tx.insert(agentCollaborationHandoffs).values({ownerId:OWNER,sessionId:SESSION,fromAgentSlug:"research-retrieval-agent",toAgentSlug:"lattice-engineer",collaborationType:"handoff",objective:`Review completed bounded geometry identification for Vault ${SOURCE}; link to Handoff 2010001`,packet,status:"proposed",handoffHash:sha(packet),sourceRef});
  const handoffId=Number(h[0].insertId);
  const ledger=await tx.insert(truthLedgerEntries).values({eventType:"custom",description:`Internal bounded geometry identification for Vault ${SOURCE}; private report Vault ${reportVaultId}; ${g.triangleCount} triangles; open boundaries; units and AMIL/QRLS mapping unresolved; handoff ${handoffId} proposed only. No sprint completion or release.`,proofHash:reportSha256,relatedDocumentId:reportVaultId,createdBy:OWNER});
  const ledgerId=Number(ledger[0].insertId);
  const note=`[Internal tool execution — not agent speech] Bounded geometry-identification review of Vault ${SOURCE} completed. Actual bytes SHA-256 match ${data.computedSha256}. Binary STL: ${g.triangleCount} triangles, ${g.exactUniqueVertexCount} exact unique vertices; raw bounds ${g.rawCoordinateBounds.extent.join(" × ")}; ${g.boundaryEdgeCount} boundary edges; ${g.edgeConnectedComponentCount} edge-connected surface components; ${g.nonManifoldVertexCount} vertex-link failures, ${g.nonManifoldEdgeCount} over-incidence edges. Not watertight. Viewer screenshots corroborate count/bounds and warn of 474 open edge loops (different metric). Units and AMIL/QRLS/IPDL mapping remain unresolved; historical mm/Ti-6Al-4V generation discussion recovered (session 60089, messages 640830/640834), not discarded. Full private report: Vault ${reportVaultId}; proposed Rocky → lattice-engineer handoff ${handoffId}; Ledger ${ledgerId}. No actual agent acknowledgment, repair, FEA, fabrication, performance claim or sprint completion recorded. Next candidate design-companion ZIP: Vault 540002, not opened in this review.`;
  const m=await tx.insert(boardroomMessages).values({sessionId:SESSION,userId:OWNER,agentId:null,role:"system",content:note,sourceRef});
  const messageId=Number(m[0].insertId);
  const prior=(await tx.select({hash:forensicEvents.hash}).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
  const details={ownerId:OWNER,sessionId:SESSION,sourceVaultId:SOURCE,sourceSha256:data.computedSha256,reportVaultId,reportSha256,resultSha256,handoffId,handoffStatus:"proposed",ledgerId,messageId,retrievalAuditIds:data.retrievalAuditRefs.map((a:any)=>a.id),parserVersion:g.parserVersion,sprintBefore:before,sprintStatusChanged:false,geometryRepair:false,externalAction:false};
  const audit=await tx.insert(forensicEvents).values({action:"bounded_stl_geometry_identification",entityType:"vault_document",entityId:reportVaultId,hash:sha(JSON.stringify({previousHash:prior??null,details})),previousHash:prior,performedBy:OWNER,details});
  return {...details,auditEventId:Number(audit[0].insertId),registeredAtUtc:new Date().toISOString()};
 });
 const after=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,OWNER))).limit(1))[0];
 if(after?.state!==before?.state)console.warn("Sprint changed concurrently; this script never updates it");
 const final={...receipt,sprintAfter:after};
 await writeFile("docs/vault-2730001-geometry-registration.json",JSON.stringify(final,null,2)+"\n");
 console.log("REGISTERED",JSON.stringify(final));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
