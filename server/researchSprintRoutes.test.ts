import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import * as schema from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

function anonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Human-governed research sprints", () => {
  it("uses a dedicated persistent research sprint table", () => {
    expect(schema).toHaveProperty("researchSprints");
  });

  it("rejects anonymous attempts to create a research sprint", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.researchSprints.create({
      title: "Bounded research question",
      hypothesis: "A source-backed hypothesis that requires review.",
      objective: "Determine which evidence is required before any conclusion.",
      constraints: "No autonomous execution, no fabricated findings, and no external action.",
      completionStatement: "Close only after a human reviewer records the evidence disposition.",
      evidenceManifest: [],
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("does not expose an autonomous execution or generated finding field", () => {
    const columns = Object.keys(schema.researchSprints);
    expect(columns).not.toContain("autonomousExecution");
    expect(columns).not.toContain("generatedFindings");
    expect(columns).toContain("completionStatement");
    expect(columns).toContain("evidenceManifest");
  });
});
