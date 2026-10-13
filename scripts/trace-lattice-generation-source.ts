import {createHash,randomUUID} from "node:crypto";
import {writeFile} from "node:fs/promises";
import {and,asc,eq,gte,lte,ne,or,like} from "drizzle-orm";
import {getDb,getOwnedSession,getOwnedBoardroomMessage} from "../server/db";
import {boardroomMessages,boardroomSessions,vaultDocuments,historicalAgentMemory,ledgerAccessAudit,externalToolReceipts} from "../drizzle/schema";
const OWNER=1,ACTIVE=300001,HISTORY=60089;
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
const safe=(s:string)=>s.replace(/https?:\/\/[^\s"<>\)\]]+/g,"[HISTORICAL URL WITHHELD]").replace(/\b(?:sk|pk)_[A-Za-z0-9_-]{16,}/g,"[CREDENTIAL WITHHELD]");
async function main(){
 const db=await getDb(),active=await getOwnedSession(ACTIVE,OWNER),history=await getOwnedSession(HISTORY,OWNER);
 if(!db||!active?.isActive||!history)throw Error("Active owner consultation and owned historical session required");
 for(const id of [640830,640834]){const m=await getOwnedBoardroomMessage(id,OWNER);if(!m||m.sessionId!==HISTORY)throw Error("Owned historical starting record unresolved");}
 const started=Date.now();
 const rows=await db.select({id:boardroomMessages.id,sessionId:boardroomMessages.sessionId,role:boardroomMessages.role,agentId:boardroomMessages.agentId,content:boardroomMessages.content,attachmentFileId:boardroomMessages.attachmentFileId,attachmentFileName:boardroomMessages.attachmentFileName,sourceRef:boardroomMessages.sourceRef,createdAt:boardroomMessages.createdAt})
 .from(boardroomMessages).innerJoin(boardroomSessions,eq(boardroomMessages.sessionId,boardroomSessions.id))
 .where(and(eq(boardroomSessions.userId,OWNER),eq(boardroomMessages.sessionId,HISTORY),gte(boardroomMessages.id,640810),lte(boardroomMessages.id,640860))).orderBy(asc(boardroomMessages.id)).limit(51);
 const selected=rows.map(r=>({...r,content:safe(r.content).slice(0,16000),contentTruncated:r.content.length>16000,exactDatabaseTextSha256:sha(r.content),hashBoundary:"Digest of current restored database UTF-8 text; not contemporaneous artifact/generation attestation"}));
 const docs=await db.select({id:vaultDocuments.id,fileName:vaultDocuments.fileName,fileType:vaultDocuments.fileType,byteSize:vaultDocuments.fileSizeBytes,hash:vaultDocuments.sha256Hash,availability:vaultDocuments.objectAvailability,classification:vaultDocuments.classification,status:vaultDocuments.status,sourceRef:vaultDocuments.sourceRef,metadata:vaultDocuments.metadata,createdAt:vaultDocuments.createdAt})
 .from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy,OWNER),ne(vaultDocuments.status,"rejected"),or(like(vaultDocuments.fileName,"%gyroid%"),like(vaultDocuments.fileName,"%1785903150830%"),like(vaultDocuments.fileName,"%15000%"),like(vaultDocuments.fileName,"%15,000%"),like(vaultDocuments.fileName,"%Ti-6Al-4V%")))).orderBy(asc(vaultDocuments.id)).limit(80);
 const memories=await db.select({id:historicalAgentMemory.id,title:historicalAgentMemory.title,content:historicalAgentMemory.content,summary:historicalAgentMemory.summary,sourceRef:historicalAgentMemory.sourceRef,citationRef:historicalAgentMemory.citationRef,sourceName:historicalAgentMemory.sourceName,memoryHash:historicalAgentMemory.memoryHash})
 .from(historicalAgentMemory).where(and(eq(historicalAgentMemory.ownerId,OWNER),eq(historicalAgentMemory.isActive,true),or(like(historicalAgentMemory.title,"%gyroid%"),like(historicalAgentMemory.content,"%1785903150830%")))).orderBy(asc(historicalAgentMemory.id)).limit(20);
 const audit=await db.insert(ledgerAccessAudit).values({requestId:randomUUID(),userId:OWNER,conversationId:ACTIVE,agentSlug:"research-retrieval-agent",operation:"research.source.thread.trace",decision:"allowed",reasonCode:"owner_scoped_historical_generation_trace",retrievedCount:rows.length+docs.length+memories.length,latencyMs:Date.now()-started});
 const report={ownerId:OWNER,activeSessionId:ACTIVE,historicalSessionId:HISTORY,readAtUtc:new Date().toISOString(),auditId:Number(audit[0].insertId),scope:{messageIdWindow:[640810,640860],messageLimit:51,vaultMetadataLimit:80,memoryLimit:20},historicalSession:{id:history.id,title:history.title,sourceRef:history.sourceRef},messages:selected,vaultCandidates:JSON.parse(safe(JSON.stringify(docs))),memoryLeads:memories.map(m=>({...m,content:m.content?safe(m.content).slice(0,8000):null,summary:m.summary?safe(m.summary).slice(0,3000):null})),boundaries:["Owner-scoped restored records only","Source statements and future promises are not executed tool receipts","No historical URL fetched; no mesh reread or source code executed","No geometry changes, release or sprint closure"]};
 const json=JSON.stringify(report,null,2)+"\n";await writeFile("docs/lattice-generation-source-trace.json",json);
 console.log(JSON.stringify({path:"/home/ubuntu/hive-cc-recovery/docs/lattice-generation-source-trace.json",sha256:sha(json),auditId:report.auditId,messageCount:rows.length,vaultCandidates:docs.map(d=>({id:d.id,name:d.fileName,availability:d.availability})),memoryCount:memories.length}));
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)});
