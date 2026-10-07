import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import { createPhonePairing, listOwnerPhones, revokePhone, searchOnlinePhones } from "./phoneRelay";
import { importPhoneArtifact } from "./phoneArtifactRelay";

// The restored project's owner is database user #1 (verified against the
// configured owner identity and the authenticated stable-domain session).
// Keep this exact binding plus the admin middleware: another admin is not
// implicitly allowed to pair or search the owner's phone. A future restore
// with a different owner ID must update this binding deliberately.
const RECOVERY_OWNER_USER_ID = 1;
const owner = adminProcedure.use(({ ctx, next }) => {
  if (ctx.user.id !== RECOVERY_OWNER_USER_ID) throw new TRPCError({ code: "FORBIDDEN" });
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
  importArtifact: owner.input(z.object({ deviceId: z.number().int().positive(), relativePath: z.string().min(1).max(512) }))
    .mutation(({ ctx, input }) => importPhoneArtifact(ctx.user.id, input.deviceId, input.relativePath)),
});
