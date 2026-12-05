import { storageGet, storagePut } from "./storage";

export type ExternalScope = {
  tenantKey: string;
  matterKey: string;
};

export type ExternalVectorRecord = {
  id: string;
  tenantKey: string;
  matterKey: string;
  score: number;
  metadata?: Record<string, unknown>;
};

export type ExternalObjectRecord = {
  key: string;
  tenantKey: string;
  matterKey: string;
  contentType?: string;
  sizeBytes?: number;
  url?: string;
};

export interface ExternalVectorAdapter {
  query(input: {
    scope: ExternalScope;
    embedding: readonly number[];
    limit: number;
  }): Promise<ExternalVectorRecord[]>;
}

export interface ExternalObjectStorageAdapter {
  put(input: {
    scope: ExternalScope;
    key: string;
    body: Uint8Array;
    contentType: string;
  }): Promise<ExternalObjectRecord>;
  get(input: {
    scope: ExternalScope;
    key: string;
  }): Promise<ExternalObjectRecord | undefined>;
  delete(input: { scope: ExternalScope; key: string }): Promise<void>;
}

function assertScope(
  scope: ExternalScope,
  record: { tenantKey: string; matterKey: string },
  kind: string,
) {
  if (
    record.tenantKey !== scope.tenantKey ||
    record.matterKey !== scope.matterKey
  ) {
    throw new Error(
      `${kind} adapter returned a record outside the requested tenant/matter scope`,
    );
  }
}

function assertLimit(limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new Error(
      "External vector limit must be an integer between 1 and 100",
    );
}

export function scopedNamespace(scope: ExternalScope) {
  return `atdai_${scope.tenantKey}_${scope.matterKey}`;
}

/** Pinecone data-plane adapter. It performs read-only vector queries only. */
export function createPineconeVectorAdapter(options: {
  apiKey: string;
  indexHost: string;
  apiVersion?: string;
  fetchImpl?: typeof fetch;
}): ExternalVectorAdapter {
  const fetchImpl = options.fetchImpl ?? fetch;
  const indexHost = options.indexHost.replace(/\/+$/, "");
  if (!options.apiKey) throw new Error("Pinecone API key is required");
  if (!/^https:\/\//i.test(indexHost))
    throw new Error("Pinecone index host must use HTTPS");

  return {
    async query({ scope, embedding, limit }) {
      assertLimit(limit);
      if (
        !embedding.length ||
        embedding.some((value) => !Number.isFinite(value))
      )
        throw new Error("Pinecone query embedding must contain finite values");
      const response = await fetchImpl(`${indexHost}/query`, {
        method: "POST",
        headers: {
          "Api-Key": options.apiKey,
          "Content-Type": "application/json",
          "X-Pinecone-Api-Version": options.apiVersion ?? "2026-04",
        },
        body: JSON.stringify({
          namespace: scopedNamespace(scope),
          vector: embedding,
          topK: limit,
          includeValues: false,
          includeMetadata: true,
          filter: {
            tenant_key: { $eq: scope.tenantKey },
            matter_key: { $eq: scope.matterKey },
          },
        }),
      });
      if (!response.ok)
        throw new Error(`Pinecone query failed with HTTP ${response.status}`);
      const payload = (await response.json()) as {
        matches?: Array<{
          id?: unknown;
          score?: unknown;
          metadata?: Record<string, unknown>;
        }>;
      };
      if (!Array.isArray(payload.matches))
        throw new Error("Pinecone query response did not contain matches");
      return payload.matches.map((match) => {
        const metadata = match.metadata ?? {};
        if (
          typeof match.id !== "string" ||
          typeof match.score !== "number" ||
          !Number.isFinite(match.score)
        )
          throw new Error("Pinecone returned a malformed match");
        if (
          metadata.tenant_key !== scope.tenantKey ||
          metadata.matter_key !== scope.matterKey
        )
          throw new Error(
            "Pinecone returned a match with invalid scope metadata",
          );
        return {
          id: match.id,
          score: match.score,
          tenantKey: scope.tenantKey,
          matterKey: scope.matterKey,
          metadata,
        };
      });
    },
  };
}

/** The only vector boundary ATDAI callers should use. */
export function createScopedVectorAdapter(adapter: ExternalVectorAdapter) {
  return {
    async query(
      scope: ExternalScope,
      embedding: readonly number[],
      limit = 10,
    ) {
      assertLimit(limit);
      const records = await adapter.query({ scope, embedding, limit });
      records.forEach((record) => assertScope(scope, record, "Vector"));
      return records;
    },
  };
}

/** Adapter over the repository's managed S3-backed storage primitive. */
export function createManagedObjectStorageAdapter(): ExternalObjectStorageAdapter {
  return {
    async put({ scope, key, body, contentType }) {
      const result = await storagePut(key, body, contentType);
      return {
        key: result.key,
        url: result.url,
        tenantKey: scope.tenantKey,
        matterKey: scope.matterKey,
        contentType,
        sizeBytes: body.byteLength,
      };
    },
    async get({ scope, key }) {
      const result = await storageGet(key);
      return {
        key: result.key,
        url: result.url,
        tenantKey: scope.tenantKey,
        matterKey: scope.matterKey,
      };
    },
    async delete() {
      throw new Error(
        "Managed storage adapter does not expose deletion; use the authoritative application deletion workflow",
      );
    },
  };
}

/** The only object-storage boundary ATDAI callers should use. */
export function createScopedObjectStorageAdapter(
  adapter: ExternalObjectStorageAdapter,
) {
  function scopedKey(scope: ExternalScope, key: string) {
    const normalized = key.replace(/^\/+/, "");
    const prefix = `${scope.tenantKey}/${scope.matterKey}/`;
    if (!normalized.startsWith(prefix))
      throw new Error(
        "Object key is outside the requested tenant/matter prefix",
      );
    return normalized;
  }

  return {
    async put(
      scope: ExternalScope,
      key: string,
      body: Uint8Array,
      contentType: string,
    ) {
      const record = await adapter.put({
        scope,
        key: scopedKey(scope, key),
        body,
        contentType,
      });
      assertScope(scope, record, "Object storage");
      return record;
    },
    async get(scope: ExternalScope, key: string) {
      const record = await adapter.get({ scope, key: scopedKey(scope, key) });
      if (record) assertScope(scope, record, "Object storage");
      return record;
    },
    async delete(scope: ExternalScope, key: string) {
      await adapter.delete({ scope, key: scopedKey(scope, key) });
    },
  };
}
