import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import { intakeSubmitSchema } from "../shared/clientIntake";
import {
  downloadOwnedIntake,
  getOwnedIntake,
  listIntakeReviewQueue,
  listOwnedIntakes,
  projectIntakeDetail,
  submitClientIntake,
} from "./clientIntakeService";
import {
  evaluateOwnedIntake,
  listOwnedIntakeEvaluations,
} from "./clientIntakeEvaluation";
import { getOwnedIntakeMetrics } from "./clientIntakeMetrics";

export const clientIntakeRouter = router({
  metrics: protectedProcedure.query(({ ctx }) =>
    getOwnedIntakeMetrics(ctx.user.id),
  ),
  submit: protectedProcedure
    .input(intakeSubmitSchema)
    .mutation(({ ctx, input }) => submitClientIntake(ctx.user.id, input)),
  list: protectedProcedure
    .input(
      z
        .object({
          limit: z.number().int().min(1).max(50).default(25),
          offset: z.number().int().min(0).max(10000).default(0),
        })
        .strict(),
    )
    .query(({ ctx, input }) =>
      listOwnedIntakes(ctx.user.id, input.limit, input.offset),
    ),
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }).strict())
    .query(async ({ ctx, input }) =>
      projectIntakeDetail(await getOwnedIntake(ctx.user.id, input.id)),
    ),
  reviewQueue: protectedProcedure
    .input(z.object({ id: z.string().uuid() }).strict())
    .query(({ ctx, input }) => listIntakeReviewQueue(ctx.user.id, input.id)),
  evaluate: protectedProcedure
    .input(
      z
        .object({
          id: z.string().uuid(),
          sessionId: z.number().int().positive(),
          reviewerSlug: z.string().min(1).max(64),
        })
        .strict(),
    )
    .mutation(({ ctx, input }) =>
      evaluateOwnedIntake({ ...input, ownerId: ctx.user.id }),
    ),
  evaluations: protectedProcedure
    .input(z.object({ id: z.string().uuid() }).strict())
    .query(({ ctx, input }) =>
      listOwnedIntakeEvaluations(ctx.user.id, input.id),
    ),
  download: protectedProcedure
    .input(
      z
        .object({
          id: z.string().uuid(),
          kind: z.enum(["artifact", "manifest"]),
        })
        .strict(),
    )
    .mutation(({ ctx, input }) =>
      downloadOwnedIntake(ctx.user.id, input.id, input.kind),
    ),
});
