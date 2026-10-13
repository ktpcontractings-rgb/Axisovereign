import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, getOwnedSession, getOwnedVaultDocument } from "../server/db";
import { reviewOwnedVaultArtifact } from "../server/rockyArtifactReview";
import { ledgerAccessAudit, researchSprints } from "../drizzle/schema";
const path="docs/companion-540002-evidence.json";
async function main(){
 const db=await getDb(),session=await getOwnedSession(300001,1),companion=await getOwnedVaultDocument(540002,1);
 if(!db||!session?.isActive||companion?.objectAvailability!=="managed"||companion.status==="rejected"||companion.classification==="restricted")throw Error("Active owner session and inspectable managed companion required");
 const started=new Date();
 const zip=await reviewOwnedVaultArtifact({ownerId:1,sessionId:300001,agentSlug:"research-retrieval-agent",documentId:540002});
 const source=await reviewOwnedVaultArtifact({ownerId:1,sessionId:300001,agentSlug:"research-retrieval-agent",documentId:2730001});
 const archive=(zip.content as any).archive,geometry=(source.content as any).geometry;
 if(!archive||zip.content.extractionStatus!=="zip-bounded-member-review"||geometry?.parseStatus!=="success")throw Error("ZIP/source extraction failed");
 const comparison=archive.members.filter((m:any)=>m.content?.geometry).map((m:any)=>({memberName:m.name,memberSha256:m.computedSha256,memberByteSize:m.byteSize,sourceVaultId:2730001,sourceSha256:source.computedSha256,
  identicalBytesBySha256:m.computedSha256===source.computedSha256,identicalDerivedGeometry:JSON.stringify(m.content.geometry)===JSON.stringify(geometry),geometry:m.content.geometry}));
 const audits=await db.select({id:ledgerAccessAudit.id,artifactId:ledgerAccessAudit.targetArtifactId,requestId:ledgerAccessAudit.requestId,decision:ledgerAccessAudit.decision,reasonCode:ledgerAccessAudit.reasonCode,createdAt:ledgerAccessAudit.createdAt}).from(ledgerAccessAudit)
  .where(and(eq(ledgerAccessAudit.userId,1),eq(ledgerAccessAudit.conversationId,300001),eq(ledgerAccessAudit.agentSlug,"research-retrieval-agent"),eq(ledgerAccessAudit.operation,"research.artifact.bytes.read"),gte(ledgerAccessAudit.createdAt,new Date(started.getTime()-1000)))).orderBy(desc(ledgerAccessAudit.id)).limit(4);
 const sprint=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,1))).limit(1))[0];
 const prior=JSON.parse(await readFile("docs/vault-2730001-geometry-registration.json","utf8"));
 const result={reviewedAtUtc:new Date().toISOString(),companionIdentifier:{vaultId:540002,fileName:companion.fileName,availability:companion.objectAvailability,classification:companion.classification,intakeStatus:companion.status},zip,source,comparison,retrievalAudits:audits,priorGeometryReport:prior,sprintObserved:sprint,
  boundary:"Executed owner-scoped local byte/ZIP/mesh inspection only. No repairs, machine execution, independent engineering adoption, performance validation, sprint closure or external release."};
 const json=JSON.stringify(result,null,2)+"\n";
 await writeFile(path,json);
 console.log(JSON.stringify({path:"/home/ubuntu/hive-cc-recovery/"+path,sha256:createHash("sha256").update(json).digest("hex"),zipSha256:zip.computedSha256,archive,comparison,retrievalAudits:audits,sprint}));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
