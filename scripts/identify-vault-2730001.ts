import { createHash, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, getOwnedSession, getOwnedVaultDocument } from "../server/db";
import { reviewOwnedVaultArtifact } from "../server/rockyArtifactReview";
import { searchRockyDatabaseEvidence } from "../server/rockyEvidenceSearch";
import { consumeLedgerRateLimit } from "../server/ledgerCapabilities";
import { ledgerAccessAudit, researchSprints } from "../drizzle/schema";
const ownerId=1,sessionId=300001,documentId=2730001,agentSlug="research-retrieval-agent";
async function main(){
 const db=await getDb(),session=await getOwnedSession(sessionId,ownerId),document=await getOwnedVaultDocument(documentId,ownerId);
 if(!db||!session?.isActive||!document||document.classification==="restricted")throw Error("Active owner session and nonrestricted source required");
 let first;
 try { first=JSON.parse(await readFile("docs/vault-2730001-geometry-identification.json","utf8")); }
 catch(error) {
  if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;
  first={performedAtUtc:new Date().toISOString(),performedBy:"Rocky audited service with deterministic local STL parser",...await reviewOwnedVaultArtifact({ownerId,sessionId,documentId,agentSlug})};
 }
 const repeated=await reviewOwnedVaultArtifact({ownerId,sessionId,documentId,agentSlug});
 const c=repeated.content;
 if(!("geometry" in c)||!c.geometry||c.geometry.parseStatus!=="success")throw Error("No successful live geometry parse");
 if(JSON.stringify(first.content.geometry)!==JSON.stringify(c.geometry)||first.computedSha256!==repeated.computedSha256)throw Error("Repeat retrieval/parse not identical");
 console.log("Second independent retrieval and deterministic parse matched first result.");
 const searches=[];
 for(const query of ["lattice_gyroid_2mm_1785903150830",repeated.computedSha256,"1785903150830"]){
  if(!consumeLedgerRateLimit(ownerId,agentSlug))throw Error("Rocky query quota exceeded");
  const requestId=randomUUID(),started=Date.now();
  let result;
  try{result=await searchRockyDatabaseEvidence(ownerId,query,5);}
  catch(e){await db.insert(ledgerAccessAudit).values({requestId,userId:ownerId,conversationId:sessionId,agentSlug,operation:"research.database.search",decision:"error",reasonCode:"geometry_companion_search_failed",retrievedCount:0,latencyMs:Date.now()-started});throw e;}
  const a=await db.insert(ledgerAccessAudit).values({requestId,userId:ownerId,conversationId:sessionId,agentSlug,operation:"research.database.search",decision:"allowed",reasonCode:"geometry_companion_owner_scoped_search",retrievedCount:result.records.length,latencyMs:Date.now()-started});
  const safeResult=JSON.parse(JSON.stringify(result).replace(/https?:\/\/[^\s"\\)\]]+/g,"[HISTORICAL STORAGE URL WITHHELD]"));
  searches.push({query,auditId:Number(a[0].insertId),result:safeResult});
  console.log(`Companion query ${searches.length}/3: ${result.records.length} bounded leads, audit ${Number(a[0].insertId)}`);
 }
 const audits=await db.select({id:ledgerAccessAudit.id,createdAt:ledgerAccessAudit.createdAt,requestId:ledgerAccessAudit.requestId,decision:ledgerAccessAudit.decision,reasonCode:ledgerAccessAudit.reasonCode})
  .from(ledgerAccessAudit).where(and(eq(ledgerAccessAudit.userId,ownerId),eq(ledgerAccessAudit.conversationId,sessionId),eq(ledgerAccessAudit.agentSlug,agentSlug),eq(ledgerAccessAudit.targetArtifactId,documentId),eq(ledgerAccessAudit.operation,"research.artifact.bytes.read"),gte(ledgerAccessAudit.createdAt,new Date(new Date(first.performedAtUtc).getTime()-10000)))).orderBy(desc(ledgerAccessAudit.id)).limit(4);
 const s=(await db.select({id:researchSprints.id,state:researchSprints.reviewState}).from(researchSprints).where(and(eq(researchSprints.id,240001),eq(researchSprints.createdBy,ownerId))).limit(1))[0];
 const output={...first,reproducibility:{repeatedAtUtc:new Date().toISOString(),secondRetrievalHash:repeated.computedSha256,identicalDerivedGeometry:true},retrievalAuditRefs:audits,
  sourceMetadata:{sourceRef:document.sourceRef,metadata:document.metadata},companionSearches:searches,sprintObserved:s,
  mappingDisposition:"No mapping conclusion yet: bounded hits are leads, not an authoritative unit/revision/design companion verification."};
 const json=JSON.stringify(output,null,2)+"\n";
 await writeFile("docs/vault-2730001-geometry-identification.json",json);
 console.log("RESULT",JSON.stringify({path:"/home/ubuntu/hive-cc-recovery/docs/vault-2730001-geometry-identification.json",sha256:createHash("sha256").update(json).digest("hex"),sprint:s,retrievalAudits:audits.map(a=>a.id)}));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
