import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import { createChiefMission, listChiefMissions, retryChiefMission } from "./autonomyChief";
import { getHiveWorkerJobByOwner } from "./db";

// This recovery database's actual Chairman is owner #1. Another admin does not
// inherit permission to create missions that use that owner's agent context.
const chairman = adminProcedure.use(({ ctx, next }) => {
  if (ctx.user.id !== 1) throw new TRPCError({ code: "FORBIDDEN" });
  return next({ ctx });
});

export const autonomyChiefRouter = router({
  list: chairman.query(({ ctx }) => listChiefMissions(ctx.user.id)),
  queue: chairman.input(z.object({
    objective: z.string().trim().min(20).max(2500),
    constraints: z.string().trim().max(1500).default("Internal research and evidence review only; no external actions or protected-source disclosure."),
  })).mutation(async ({ ctx, input }) => {
    const worker = await getHiveWorkerJobByOwner(ctx.user.id);
    if (!worker || worker.status !== "active" || !worker.scheduleCronTaskUid) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The existing four-hour Hive schedule must be active before a Chief mission can run." });
    const missionId = await createChiefMission({ ownerId: ctx.user.id, workerId: worker.id, createdBy: ctx.user.id, objective: input.objective,
      constraints: input.constraints, dedupeKey: `chairman:${ctx.user.id}:${randomUUID()}` });
    return { missionId, status: "queued" as const, schedule: worker.cronExpression, executed: false as const, externalActionPerformed: false as const };
  }),
  resume: chairman.input(z.object({ missionId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const resumed = await retryChiefMission(ctx.user.id, input.missionId);
    if (!resumed) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Mission is not a blocked or review-gated work order owned by this account." });
    return { missionId: input.missionId, status: "queued" as const, executed: false as const };
  }),
});
