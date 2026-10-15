import { getDb } from '../server/db';
import { sql } from 'drizzle-orm';
import { historicalAgentMemory, historicalTruthTaxLedger, vaultDocuments, forensicEvents, users, agents } from '../drizzle/schema';
const db = await getDb();
if (!db) throw new Error('Database unavailable');
for (const [name, table] of Object.entries({users,agents,historicalAgentMemory,historicalTruthTaxLedger,vaultDocuments,forensicEvents})) {
  const rows = await db.select({count: sql`count(*)`}).from(table as any);
  console.log(name, String((rows as any)[0]?.count ?? 0));
}
