import { describe, expect, it } from "vitest";
import { COMPANY_NAME } from "../shared/recovery";

describe("managed project identity", () => {
  it("matches the configured deployment-facing title", () => {
    expect(COMPANY_NAME).toBe("Axi Sovereign, LLC");
    expect(process.env.VITE_APP_TITLE).toBe(COMPANY_NAME);
  });
});
