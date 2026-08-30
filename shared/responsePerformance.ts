export const RESPONSE_PERFORMANCE_POLICY = {
  routingBeforeModelInvocation: true,
  boundedContextRetrieval: true,
  parallelizeOnlyIndependentWork: true,
  cacheImmutableSourceMetadata: true,
  explicitTimeouts: true,
  continuityFallbackIsLabeled: true,
  latencyClaimsRequireObservedRuns: true,
  safetyAndEvidenceChecksCannotBeSkipped: true,
} as const;

export type ResponseLatencyObservation = {
  routeMs: number;
  retrievalMs: number;
  timeToFirstResponseMs: number | null;
  totalLatencyMs: number | null;
  providerReference: string;
  environmentReference: string;
  observedAt: string;
};

export function validateLatencyObservation(observation: ResponseLatencyObservation): string[] {
  const errors: string[] = [];
  const measurements: Array<[string, number | null]> = [["routeMs", observation.routeMs], ["retrievalMs", observation.retrievalMs], ["timeToFirstResponseMs", observation.timeToFirstResponseMs], ["totalLatencyMs", observation.totalLatencyMs]];
  for (const [key, value] of measurements) {
    if (value !== null && (!Number.isInteger(value) || value < 0)) errors.push(`${key} must be a non-negative integer or null`);
  }
  if (!observation.providerReference.trim()) errors.push("providerReference is required");
  if (!observation.environmentReference.trim()) errors.push("environmentReference is required");
  if (!observation.observedAt.trim()) errors.push("observedAt is required");
  return errors;
}
