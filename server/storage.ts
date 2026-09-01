import { ENV } from "./_core/env";
export async function storagePut(key: string, data: Buffer, contentType = "application/octet-stream"): Promise<{ key: string; url: string }> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed storage service is not configured");
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/storage/put`, { method: "POST", headers: { authorization: `Bearer ${ENV.forgeApiKey}`, "content-type": "application/json" }, body: JSON.stringify({ key, contentType, data: data.toString("base64") }) });
  if (!response.ok) throw new Error(`Managed storage upload failed (${response.status})`);
  const result = await response.json() as { key?: string; url?: string };
  if (!result.url) throw new Error("Managed storage response did not include a URL");
  return { key: result.key ?? key, url: result.url };
}
