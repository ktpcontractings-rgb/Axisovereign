import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";

const adminContext: TrpcContext = {
  user: { id: 1, openId: "axi-owner", name: "Axi Sovereign Owner", email: null, loginMethod: "validation", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: () => undefined } as TrpcContext["res"],
};

try {
  const caller = appRouter.createCaller(adminContext);
  const session = await caller.boardroom.getOrCreateSession();
  const result = await caller.boardroom.sendMessage({ sessionId: session.id, targetAgentSlug: "sigma", content: "Return exactly one short status acknowledgement: boardroom persistence probe." });
  const messages = await caller.boardroom.messages({ sessionId: session.id });
  const last = messages.at(-1);
  console.log(JSON.stringify({ status: "success", sessionId: session.id, responseType: typeof result.content, responseLength: result.content.length, persistedAssistantMessage: last?.role === "assistant", generatedContentPresent: result.content.length > 0 }));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.log(JSON.stringify({ status: "failure", error: message.slice(0, 240) }));
  process.exitCode = 0;
}
