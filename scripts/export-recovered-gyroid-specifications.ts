import {createHash} from "node:crypto";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {and,eq} from "drizzle-orm";
import {getDb,getOwnedSession} from "../server/db";
import {storagePut} from "../server/storage";
import {reviewOwnedVaultArtifact} from "../server/rockyArtifactReview";
import {historicalAgentMemory,vaultDocuments} from "../drizzle/schema";
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
async function main(){
 const db=await getDb(),session=await getOwnedSession(300001,1);if(!db||!session?.isActive)throw Error("Active owner consultation required");
 const input=JSON.parse(await readFile(process.argv[2],"utf8"));if(input.ownerId!==1)throw Error("Owner mismatch");
 const output="/home/ubuntu/exports/lattice-source-recovery-2026-10-13";await mkdir(output,{recursive:true,mode:0o700});const results=[];
 for(const source of input.records){
  const memory=(await db.select().from(historicalAgentMemory).where(and(eq(historicalAgentMemory.id,source.memoryId),eq(historicalAgentMemory.ownerId,1),eq(historicalAgentMemory.isActive,true))).limit(1))[0];
  if(!memory?.content||memory.sourceRef!==`original-neon:agent_documents/${source.originalDocumentId}`)throw Error("Exact historical source linkage missing");
  const bytes=Buffer.from(memory.content,"utf8"),digest=sha(bytes);if(digest!==source.expectedDatabaseTextSha256)throw Error("Restored text differs from current original Neon text");
  const fileName=`database-text-original-agent-document-${source.originalDocumentId}.md`;
  const ref=`database-text-recovery:original-neon:agent_documents:${source.originalDocumentId}:${digest}`;
  let document=(await db.select({id:vaultDocuments.id}).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy,1),eq(vaultDocuments.sourceRef,ref))).limit(1))[0];
  if(!document){const stored=await storagePut(`1-internal-source-recovery/${digest}/${fileName}`,bytes,"text/markdown");
   const inserted=await db.insert(vaultDocuments).values({fileName,fileType:"text/markdown",fileSizeBytes:bytes.length,sha256Hash:digest,storageKey:stored.key,storageUrl:stored.url,classification:"internal",status:"pending",objectAvailability:"managed",sourceRef:ref,uploadedBy:1,metadata:{isPublic:false,sprintId:240001,sourceProject:input.projectId,sourceBranch:input.branchId,originalAgentDocumentId:source.originalDocumentId,memoryId:memory.id,sourceCreatedAtUtc:source.sourceCreatedAtUtc,recoveredAtUtc:new Date().toISOString(),recoveryKind:"exact-current-original-database-text",originalStoredObjectRetrieved:false,originalObjectHttpStatus:403,originalDatabaseUtf8TextSha256:source.expectedDatabaseTextSha256,matchesCurrentOriginalDatabaseText:true,storedImportMemoryHashNotRecomputed:memory.memoryHash,technicalValidation:false,controllingRevisionEstablished:false}});
   document={id:Number(inserted[0].insertId)};}
  await writeFile(`${output}/${fileName}`,bytes,{mode:0o600});
  const review=await reviewOwnedVaultArtifact({ownerId:1,sessionId:300001,agentSlug:"research-retrieval-agent",documentId:document.id});
  if(review.computedSha256!==digest)throw Error("Managed text export hash mismatch");
  results.push({originalAgentDocumentId:source.originalDocumentId,restoredMemoryId:memory.id,originalSourceRef:memory.sourceRef,title:memory.title,fileName,sourceCreatedAtUtc:source.sourceCreatedAtUtc,vaultId:document.id,byteSize:bytes.length,contentCharacters:memory.content.length,computedExportSha256:digest,originalCurrentDatabaseTextSha256:source.expectedDatabaseTextSha256,matchesOriginalCurrentDatabaseText:true,originalObjectRetrieved:false,originalObjectHttpStatus:403,localPath:`${output}/${fileName}`,rockyByteIntegrity:review.byteIntegrity,rockyExtractionStatus:review.content.extractionStatus,excerptCoverage:"Rocky bounded excerpt; full exact UTF-8 database text preserved in owner export",storedImportHashNotRecomputed:memory.memoryHash});
  console.log(`Original database text ${source.originalDocumentId}: exact current source-text digest match, ${bytes.length} UTF-8 bytes; private Vault ${document.id}, Rocky reverified; original object remains 403.`);
 }
 await writeFile("docs/recovered-gyroid-database-text-manifest.json",JSON.stringify({ownerId:1,sourceProject:input.projectId,sourceBranch:input.branchId,recoveredAtUtc:new Date().toISOString(),sources:results,sprintStatusChanged:false,originalObjectBytesRetrieved:false,sourceGeometryChanged:false,externalRelease:false},null,2)+"\n");
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
