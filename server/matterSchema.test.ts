import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MATTER_TABLES, RLS_POSTURE } from "../shared/matter_schema";
const sql = readFileSync(new URL("../sql/atdai_matter_substrate.sql", import.meta.url), "utf8");
describe("ATDAI canonical matter substrate", () => {
  it("declares UUID identity and owner/participant relationships", () => {
    expect(sql).toContain("owner_principal_id uuid NOT NULL REFERENCES principals(id)");
    expect(sql).toContain("matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE");
    expect(sql).toContain("PRIMARY KEY (matter_id, principal_id)");
  });
  it("matches the exact table inventory and forces RLS on every table", () => {
    for (const table of MATTER_TABLES) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      expect(sql).toContain(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY`);
    }
    expect((sql.match(/CREATE TABLE IF NOT EXISTS/g) ?? []).length).toBe(MATTER_TABLES.length);
  });
  it("contains nonrecursive helper-role policies and least-privilege DML grants", () => {
    expect(sql).toContain("current_setting('app.current_principal_id', true)");
    expect(sql).toContain("FOR SELECT TO app_policy_owner USING (true)");
    expect(sql).not.toContain("FOR ALL TO app_runtime");
    expect(sql).toContain("GRANT UPDATE(payload) ON public.matter_records TO app_runtime");
    expect(RLS_POSTURE.disposableValidationStatus).toBe("PASS");
    expect(RLS_POSTURE.liveDeploymentStatus).toBe("UNVERIFIED");
  });
});
