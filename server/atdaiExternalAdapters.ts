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

/**
 * The only vector boundary ATDAI callers should use. The vendor adapter never
 * receives an unbound request, and foreign records fail closed rather than being
 * filtered after the fact.
 */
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

/**
 * The only object-storage boundary ATDAI callers should use. A storage key is
 * additionally bound to the requested matter prefix to prevent confused-deputy
 * access through a vendor object store.
 */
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
