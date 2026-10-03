import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ENV } from "./_core/env";
import { adminProcedure, router } from "./_core/trpc";
import { createPhonePairing, listOwnerPhones, revokePhone, searchOnlinePhones } from "./phoneRelay";

const owner = adminProcedure.use(({ ctx, next }) => {
  if (!ENV.ownerOpenId || ctx.user.openId !== ENV.ownerOpenId) throw new TRPCError({ code: "FORBIDDEN" });
  return next({ ctx });
});

const ALLOWED_PAIRING_URLS = [
  "https://hiveccrecov-kx7skx3g.manus.space",
  "https://3000-ii0q4g0zox95bgakbor55-e9810cb5.us1.manus.computer",
] as const;

export const phoneRouter = router({
  createPairing: owner.input(z.object({ serverUrl: z.enum(ALLOWED_PAIRING_URLS) }))
    .mutation(({ ctx, input }) => createPhonePairing(ctx.user.id, input.serverUrl)),
  devices: owner.query(({ ctx }) => listOwnerPhones(ctx.user.id)),
  revoke: owner.input(z.object({ deviceId: z.number().int().positive() }))
    .mutation(({ ctx, input }) => revokePhone(ctx.user.id, input.deviceId)),
  search: owner.input(z.object({ keyword: z.string().trim().min(2).max(160), deviceId: z.number().int().positive().optional() }))
    .mutation(({ ctx, input }) => searchOnlinePhones(ctx.user.id, input.keyword, input.deviceId)),
});
