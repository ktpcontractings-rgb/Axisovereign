/** Explicit lookup only; never interpret phone names, arbitrary prose or numeric filenames as a Vault ID. */
export function parseExplicitVaultId(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(?:vault(?:\s+(?:id|document))?\s*[:#]?\s*)?([1-9]\d{0,9})$/i);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}
