import { z } from "zod";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME } from "../shared/const";
import { activateIntakeSchedule } from "./clientIntakeSchedule";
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
import {
  getIntakeAutomationStatus,
  setIntakeAutomationEnabled,
} from "./clientIntakeAutomation";

export const clientIntakeRouter = router({
  automation: protectedProcedure.query(({ ctx }) =>
    getIntakeAutomationStatus(ctx.user.id),
  ),
  setAutomation: protectedProcedure
    .input(z.object({ enabled: z.boolean() }).strict())
    .mutation(({ ctx, input }) =>
      setIntakeAutomationEnabled(ctx.user.id, input.enabled),
    ),
  activateAutomation: protectedProcedure.mutation(({ ctx }) =>
    activateIntakeSchedule(
      ctx.user.id,
      parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? "",
      `${ctx.req.protocol}://${ctx.req.headers.host ?? ""}`,
    ),
  ),
  metrics: protectedProcedure.query(({ ctx }) =>
    getOwnedIntakeMetrics(ctx.user.id),
  ),
  submit: protectedProcedure
    .input(intakeSubmitSchema)
    .mutation(async ({ ctx, input }) => {
      const receipt = await submitClientIntake(ctx.user.id, input);
      // Work already lives in the database; scheduler setup never invalidates an accepted upload.
      const host = ctx.req.headers.host ?? "";
      let scheduler = "awaiting-publication-or-activation";
      if (
        /^(?:[a-zA-Z0-9-]+\.manus\.space|(?:www\.)?axisovereign\.com)$/.test(
          host,
        )
      ) {
        try {
          const state = await getIntakeAutomationStatus(ctx.user.id);
          if (!state.enabled) scheduler = "paused";
          else if (state.scheduleRegistered) scheduler = "registered";
          else {
            await activateIntakeSchedule(
              ctx.user.id,
              parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? "",
              `https://${host}`,
            );
            scheduler = "registered";
          }
        } catch {
          scheduler = "activation-pending";
        }
      }
      return { ...receipt, automaticReview: { queued: true, scheduler } };
    }),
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
