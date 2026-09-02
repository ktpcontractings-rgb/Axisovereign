import fs from "node:fs";
import { eq } from "drizzle-orm";
import { agents } from "../drizzle/schema";
import { getDb } from "../server/db";

const sourcePath = process.env.ORIGINAL_NEON_AGENTS_COPY_PATH ?? "/home/ubuntu/axi-original-neon-preservation/agents-copy.sql";
const expectedSourceSha256 = "154718865832602628ba17928ae7e5b3ca417c6cc47f00807f403fe08473fd60";
const sourceRefPrefix = "neon://weathered-snow-97238238/br-soft-sky-aip9iiob/neondb/public.agents";

const columns = ["id", "slug", "name", "title", "division", "specialty", "systemPrompt", "cryptoHash", "status", "avatarColor", "sortOrder", "createdAt", "updatedAt"] as const;

function decodeCopyField(value: string): string | null {
  if (value === "\\N") return null;
  let decoded = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (character !== "\\") {
      decoded += character;
      continue;
    }
    const next = value[++index];
    if (next === undefined) break;
    const escapes: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\" };
    if (escapes[next] !== undefined) {
      decoded += escapes[next];
      continue;
    }
    if (next === "x") {
      const hex = value.slice(index + 1, index + 3).match(/^[0-9a-fA-F]{1,2}/)?.[0] ?? "";
      if (hex) {
        decoded += String.fromCharCode(Number.parseInt(hex, 16));
        index += hex.length;
      }
      continue;
    }
    if (/[0-7]/.test(next)) {
      const octal = `${next}${value.slice(index + 1, index + 3)}`.match(/^[0-7]{1,3}/)?.[0] ?? next;
      decoded += String.fromCharCode(Number.parseInt(octal, 8));
      index += octal.length - 1;
      continue;
    }
    decoded += next;
  }
  return decoded;
}

function parseAgentsCopy(source: string) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith("COPY public.agents "));
  if (start < 0) throw new Error("Historical agents COPY header not found.");
  const records: Array<Record<(typeof columns)[number], string | null>> = [];
  for (const line of lines.slice(start + 1)) {
    if (line === "\\.") break;
    if (!line) continue;
    const fields = line.split("\t").map(decodeCopyField);
    if (fields.length !== columns.length) throw new Error(`Unexpected agents COPY field count: ${fields.length}`);
    records.push(Object.fromEntries(columns.map((column, index) => [column, fields[index] ?? null])) as Record<(typeof columns)[number], string | null>);
  }
  if (records.length !== 42) throw new Error(`Expected 42 original profiles, found ${records.length}.`);
  return records;
}

async function main() {
  const { createHash } = await import("node:crypto");
  const source = fs.readFileSync(sourcePath, "utf8");
  const sourceSha256 = createHash("sha256").update(source).digest("hex");
  if (sourceSha256 !== expectedSourceSha256) throw new Error("Historical agents COPY checksum mismatch.");
  const records = parseAgentsCopy(source);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");

  for (const record of records) {
    const originalAgentId = Number(record.id);
    const sortOrder = Number(record.sortOrder);
    if (!Number.isInteger(originalAgentId) || !Number.isInteger(sortOrder) || !record.slug || !record.name || !record.title || !record.division || !record.specialty || !record.systemPrompt || !record.status || !record.avatarColor) {
      throw new Error(`Invalid original profile record for ${record.slug ?? "unknown"}.`);
    }
    const values = {
      originalAgentId,
      slug: record.slug,
      name: record.name,
      title: record.title,
      division: record.division as "command" | "legal" | "infrastructure" | "engineering",
      specialty: record.specialty,
      systemPrompt: record.systemPrompt,
      cryptoHash: record.cryptoHash,
      sourceRef: `${sourceRefPrefix}#id=${originalAgentId}`,
      accent: record.avatarColor,
      status: record.status as "active" | "standby" | "offline",
      sortOrder,
      originalCreatedAt: record.createdAt ? new Date(record.createdAt) : null,
      originalUpdatedAt: record.updatedAt ? new Date(record.updatedAt) : null,
    };
    const existing = (await db.select({ id: agents.id }).from(agents).where(eq(agents.slug, record.slug)).limit(1))[0];
    if (existing) await db.update(agents).set(values).where(eq(agents.id, existing.id));
    else await db.insert(agents).values(values);
  }

  const restored = await db.select({ id: agents.id, originalAgentId: agents.originalAgentId, slug: agents.slug, name: agents.name, title: agents.title, status: agents.status, sortOrder: agents.sortOrder, cryptoHash: agents.cryptoHash }).from(agents).orderBy(agents.sortOrder);
  const imported = restored.filter(profile => profile.originalAgentId !== null);
  if (imported.length !== 42 || imported.some(profile => profile.status !== "active")) throw new Error("Historical roster verification failed after import.");
  process.stdout.write(`${JSON.stringify({ sourceSha256, importedCount: imported.length, activeCount: imported.filter(profile => profile.status === "active").length, profiles: imported.map(profile => ({ localId: profile.id, originalAgentId: profile.originalAgentId, slug: profile.slug, name: profile.name, title: profile.title, sortOrder: profile.sortOrder, cryptoHash: profile.cryptoHash })) }, null, 2)}\n`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Original agent import failed.");
  process.exitCode = 1;
});
