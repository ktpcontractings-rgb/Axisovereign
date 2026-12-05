import { describe, expect, it } from "vitest";
import { deterministicPrincipalId, requireMatterScope, resolvePrincipalContext, validateMatterId } from "./_core/principalContext";

const user = { id: 42 };
const matterId = "22222222-2222-4222-8222-222222222222";

describe("ATDAI principal context", () => {
  it("maps the existing positive integer identity deterministically to a UUID principal", () => {
    const first = deterministicPrincipalId(user.id);
    expect(first).toBe(deterministicPrincipalId(user.id));
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("carries SQL-aligned principal and optional matter fields", async () => {
    const context = await resolvePrincipalContext(user, matterId);
    expect(context.userId).toBe(42);
    expect(context.principal_id).toBe(context.principalId);
    expect(context.matter_id).toBe(matterId);
    expect(context.matterId).toBe(matterId);
    expect(await resolvePrincipalContext(user, undefined)).toMatchObject({ matterId: null, matter_id: null });
  });

  it("rejects malformed matter scope and missing required scope", () => {
    expect(() => validateMatterId("not-a-uuid")).toThrow("valid UUID");
    expect(() => requireMatterScope(null)).toThrow("Authenticated principal context");
    expect(() => requireMatterScope({ userId: 42, principalId: deterministicPrincipalId(42), principal_id: deterministicPrincipalId(42), matterId: null, matter_id: null })).toThrow("required");
  });
});
