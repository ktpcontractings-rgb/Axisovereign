import { getOrCreateBoardroomSession } from "../server/db";
import { executeApprovedTool } from "../server/agentTools";

const ownerId = 1;
const rocky = "research-retrieval-agent";
const queries = ["LiDAR bridge inspection", "RTK weld inspection", "digital twin Truth Tax"];

async function main() {
  const session = await getOrCreateBoardroomSession(ownerId);
  const searches = [];
  const managedIds = new Set<number>();
  for (const keyword of queries) {
    const result = await executeApprovedTool(rocky, ownerId, {
      function: { name: "search_company_database", arguments: JSON.stringify({ keyword, limitPerSource: 5 }) },
    }, session.id);
    searches.push({ keyword, result });
    const records = (result as any)?.result?.records ?? (result as any)?.records ?? [];
    for (const record of records) {
      if (record?.source === "vault_document" && record?.availability === "managed") {
        const match = String(record.ref ?? "").match(/(?:vault:)?(\d+)/i);
        if (match) managedIds.add(Number(match[1]));
      }
    }
  }
  const selectedDocumentIds = [...managedIds].slice(0, 3);
  const reviews = [];
  for (const documentId of selectedDocumentIds) {
    reviews.push({ documentId, result: await executeApprovedTool(rocky, ownerId, {
      function: { name: "retrieve_vault_artifact", arguments: JSON.stringify({ documentId }) },
    }, session.id) });
  }
  console.log(JSON.stringify({ ownerId, sessionId: session.id, searches, selectedDocumentIds, reviews }, null, 2));
  process.exit(0);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
