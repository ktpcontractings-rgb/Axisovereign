import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import type { TrpcContext } from "../server/_core/context";
import { ENV } from "../server/_core/env";
import { getOrCreateBoardroomSession, getUserByOpenId } from "../server/db";
import { appRouter } from "../server/routers";

const owner = await getUserByOpenId(ENV.ownerOpenId);
if (!owner) throw new Error("The project owner account is not present in the database");

const session = await getOrCreateBoardroomSession(owner.id);
const ctx: TrpcContext = {
  user: owner,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
};

const objective = [
  "Build the internal LPBF Physical Validation Staging framework for Ti-6Al-4V lattice coupons.",
  "Treat the 15,000 PSI threshold as an owner-supplied project assertion and test target, not a verified result.",
  "Define the parameter-development matrix, physical-test architecture, evidence gaps, and next bounded R&D actions.",
  "Use metadata-only placeholders for classified Dynamic Root geometry and historical FEA artifacts; do not reproduce or infer protected substance.",
  "Do not communicate with Siemens or any external recipient and do not claim print readiness, physical validation, patent scope, customer demand, or revenue.",
].join(" ");

const startedAt = new Date();
const result = await appRouter.createCaller(ctx).boardroom.autonomousCycle({ sessionId: session.id, objective });
const completedAt = new Date();
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const record = {
  validationType: "owner_scoped_live_boardroom_hive_cycle",
  startedAt: startedAt.toISOString(),
  completedAt: completedAt.toISOString(),
  sessionId: session.id,
  sprintId: result.sprintId,
  runHash: result.runHash,
  routedAgents: result.routedAgents,
  responses: result.responses.map(response => ({ agentSlug: response.agent.slug, generated: response.generated, characterCount: response.content.length, sha256: sha256(response.content) })),
  synthesis: { agentSlug: result.synthesis.agent?.slug ?? null, generated: result.synthesis.generated, characterCount: result.synthesis.content.length, sha256: sha256(result.synthesis.content) },
  opportunity: result.opportunity,
  externalBusinessCommunication: false,
  dynamicRootSubstanceStoredInValidationRecord: false,
};

await mkdir("docs/validation", { recursive: true });
await writeFile("docs/validation/live-boardroom-hive-cycle-2026-09-01.json", JSON.stringify(record, null, 2));
console.log(JSON.stringify(record, null, 2));
