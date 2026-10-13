import {createHash,randomUUID} from "node:crypto";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {and,eq} from "drizzle-orm";
import {getDb,getOwnedSession} from "../server/db";
import {storagePut} from "../server/storage";
import {reviewOwnedVaultArtifact} from "../server/rockyArtifactReview";
import {vaultDocuments,ledgerAccessAudit} from "../drizzle/schema";
const hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
async function main(){
 const input=JSON.parse(await readFile(process.argv[2],"utf8"));const db=await getDb(),session=await getOwnedSession(300001,1);if(!db||!session?.isActive||input.ownerId!==1)throw Error("Active owner consultation required");
 const output="/home/ubuntu/exports/lattice-source-recovery-2026-10-13";await mkdir(output,{recursive:true,mode:0o700});const results=[];
 for(const source of input.records){
  const uri=new URL(source.url);if(uri.protocol!=="https:"||uri.hostname!=="d2xsxph8kpxj0f.cloudfront.net"||!uri.pathname.includes("/agent-documents/1/")||uri.search||uri.hash)throw Error("Unapproved original source location");
  const requestId=randomUUID(),started=Date.now();
  console.log(`Recovering original owner document ${source.originalDocumentId}; no source execution.`);
  let response:Response;
  try{response=await fetch(uri,{redirect:"error",signal:AbortSignal.timeout(20000)});}catch{
   await db.insert(ledgerAccessAudit).values({requestId,userId:1,conversationId:300001,agentSlug:"research-retrieval-agent",operation:"research.source.original.bytes",decision:"error",reasonCode:"original_specification_fetch_failed",retrievedCount:0,latencyMs:Date.now()-started});
   results.push({originalDocumentId:source.originalDocumentId,status:"original-object-unavailable",fallbackMemoryId:source.memoryId});continue;
  }
  if(!response.ok||!response.body){
   await db.insert(ledgerAccessAudit).values({requestId,userId:1,conversationId:300001,agentSlug:"research-retrieval-agent",operation:"research.source.original.bytes",decision:"error",reasonCode:`original_specification_http_${response.status}`,retrievedCount:0,latencyMs:Date.now()-started});
   results.push({originalDocumentId:source.originalDocumentId,status:"original-object-unavailable",httpStatus:response.status,fallbackMemoryId:source.memoryId});continue;
  }
  const reader=response.body.getReader(),chunks:Buffer[]=[];let size=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>5*1024*1024)throw Error("Original object exceeds 5MB");chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  const bytes=Buffer.concat(chunks,size),computedSha256=hash(bytes);
  const matchesOriginalDatabaseText=computedSha256===source.expectedDatabaseTextSha256;
  const a=await db.insert(ledgerAccessAudit).values({requestId,userId:1,conversationId:300001,agentSlug:"research-retrieval-agent",operation:"research.source.original.bytes",decision:matchesOriginalDatabaseText?"allowed":"error",reasonCode:matchesOriginalDatabaseText?"original_spec_bytes_match_neon_text":"original_spec_bytes_differ_from_neon_text",retrievedCount:1,latencyMs:Date.now()-started});
  if(!matchesOriginalDatabaseText){results.push({originalDocumentId:source.originalDocumentId,status:"original-object-text-mismatch-no-import",computedSha256,expectedDatabaseTextSha256:source.expectedDatabaseTextSha256,auditId:Number(a[0].insertId)});continue;}
  const ref=`original-source-recovery:${input.projectId}:agent_documents:${source.originalDocumentId}:${computedSha256}`;
  let document=(await db.select({id:vaultDocuments.id}).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy,1),eq(vaultDocuments.sourceRef,ref))).limit(1))[0];
  if(!document){
   const stored=await storagePut(`1-internal-source-recovery/${computedSha256}/${source.fileName}`,bytes,"text/markdown");
   const r=await db.insert(vaultDocuments).values({fileName:source.fileName,fileType:"text/markdown",fileSizeBytes:bytes.length,sha256Hash:computedSha256,storageKey:stored.key,storageUrl:stored.url,classification:"internal",status:"pending",objectAvailability:"managed",sourceRef:ref,uploadedBy:1,metadata:{isPublic:false,sprintId:240001,sourceProject:input.projectId,sourceBranch:input.branchId,originalAgentDocumentId:source.originalDocumentId,sourceCreatedAtUtc:source.sourceCreatedAtUtc,memoryLeadId:source.memoryId,recoveredAtUtc:new Date().toISOString(),originalObjectRetrieved:true,matchesCurrentOriginalDatabaseUtf8Text:true,originalSourceDatabaseTextSha256:source.expectedDatabaseTextSha256,sourceLocatorHash:hash(uri.href),retrievalAuditId:Number(a[0].insertId),classificationBasis:"Historical owner specification; internal-only, not engineering qualification",technicalValidation:false,controllingRevisionEstablished:false}});
   document={id:Number(r[0].insertId)};
  }
  await writeFile(`${output}/${source.fileName}`,bytes,{mode:0o600});
  const rocky=await reviewOwnedVaultArtifact({ownerId:1,sessionId:300001,agentSlug:"research-retrieval-agent",documentId:document.id});
  if(rocky.computedSha256!==computedSha256)throw Error("Managed recovery digest changed");
  results.push({originalDocumentId:source.originalDocumentId,status:"original-bytes-recovered-and-rocky-reverified",memoryLeadId:source.memoryId,sourceCreatedAtUtc:source.sourceCreatedAtUtc,recoveredAtUtc:new Date().toISOString(),fileName:source.fileName,vaultId:document.id,byteSize:bytes.length,computedSha256,sourceDatabaseTextSha256:source.expectedDatabaseTextSha256,matchesOriginalDatabaseText,auditId:Number(a[0].insertId),rockyReview:rocky,localPath:`${output}/${source.fileName}`});
  console.log(`Original document ${source.originalDocumentId}: ${bytes.length} actual bytes, source-text digest match; private Vault ${document.id}, Rocky verified.`);
 }
 await writeFile("docs/original-gyroid-specification-recovery.json",JSON.stringify({sourceProject:input.projectId,sourceBranch:input.branchId,recoveredAtUtc:new Date().toISOString(),records:results,boundaries:["Original owner-owned source URLs resolved from live Neon rows, bounded byte fetch only","No source code execution, secret disclosure or synthetic replacement document","Digest match compares fetched bytes to current original database text, not historical signed engineering approval","Source originals and STL unchanged; no external release or sprint completion"]},null,2)+"\n");
 console.log("RECOVERY_RECEIPT /home/ubuntu/hive-cc-recovery/docs/original-gyroid-specification-recovery.json");
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
