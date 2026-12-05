import type { PrincipalMappingProvider } from "./_core/principalContext";
import { deterministicPrincipalId } from "./_core/principalContext";
import type { MatterStoreAdapter } from "../shared/matter_schema";

export class PostgresPrincipalMappingProvider implements PrincipalMappingProvider {
  constructor(private readonly adapter: MatterStoreAdapter) {}
  async resolve(userId: number): Promise<string | null> {
    const expected = deterministicPrincipalId(userId);
    return this.adapter.transaction(async tx => {
      await tx.setLocalPrincipal(expected);
      const rows = await tx.execute<{ id: string }>("SELECT id FROM principals WHERE user_id=$1 AND id=app_current_principal_id()", [userId]);
      return rows[0]?.id.toLowerCase() === expected ? expected : null;
    });
  }
}
