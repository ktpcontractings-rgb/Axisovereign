import { ENV } from "./_core/env";

function normalizeKey(value: string) {
  return value.replace(/^\/+/, "");
}

function storageUrl(path: string, key: string) {
  const base = ENV.forgeApiUrl.endsWith("/") ? ENV.forgeApiUrl : `${ENV.forgeApiUrl}/`;
  const url = new URL(path, base);
  url.searchParams.set("path", normalizeKey(key));
  return url;
}

function uploadBody(key: string, data: Buffer | Uint8Array | string, contentType: string) {
  const bytes = typeof data === "string" ? data : new Uint8Array(data);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: contentType }), normalizeKey(key).split("/").pop() || "file");
  return form;
}

export async function storagePut(key: string, data: Buffer | Uint8Array | string, contentType = "application/octet-stream"): Promise<{ key: string; url: string }> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed storage service is not configured");
  const normalizedKey = normalizeKey(key);
  const response = await fetch(storageUrl("v1/storage/upload", normalizedKey), {
    method: "POST",
    headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    body: uploadBody(normalizedKey, data, contentType),
  });
  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(`Managed storage upload failed (${response.status} ${response.statusText}): ${message}`);
  }
  const result = await response.json() as { url?: string };
  if (!result.url) throw new Error("Managed storage response did not include a URL");
  return { key: normalizedKey, url: result.url };
}

/** Resolve a managed-storage key to a temporary URL that server-side providers can fetch. */
export async function storageGet(key: string): Promise<{ key: string; url: string }> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed storage service is not configured");
  const normalizedKey = normalizeKey(key);
  const response = await fetch(storageUrl("v1/storage/downloadUrl", normalizedKey), {
    method: "GET",
    headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
  });
  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(`Managed storage download URL failed (${response.status} ${response.statusText}): ${message}`);
  }
  const result = await response.json() as { url?: string };
  if (!result.url || !/^https?:\/\//i.test(result.url)) throw new Error("Managed storage response did not include a fetchable download URL");
  return { key: normalizedKey, url: result.url };
}
