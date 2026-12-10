# Boardroom socket load-test report

**Date:** 2026-12-10
**Scope:** Disposable in-process benchmark only
**Repository commit under test:** `974bfa1` plus the benchmark harness

## Objective

Measure the effect of the authenticated Boardroom socket path and 150 ms client-side event-refresh coalescing under simulated high concurrent socket traffic. The comparison is between:

- **Baseline:** one durable history refresh for every received event frame.
- **Coalesced:** one durable history refresh per simulated Boardroom client per 150 ms burst window.

Both modes use the same in-process WebSocket server, owner/session authorization seam, event fan-out, client count, event count, and deterministic history workload.

## Test configuration

| Parameter | Value |
|---|---:|
| Concurrent socket clients | 96 |
| Published events per scenario | 200 |
| Expected event frames per scenario | 19,200 |
| Durable history rows scanned per refresh | 500 |
| Coalescing window | 150 ms |
| Repeated runs | 3 |

Every run delivered all 19,200 expected event frames in both modes. Each client was authorized to the same synthetic owner/session pair through injected test dependencies. No production server, database, secret, DNS, external service, or public endpoint was used.

## Results

| Metric | Baseline median | Coalesced median | Reduction |
|---|---:|---:|---:|
| History-query boundary calls | 19,200 | 384 | **98.0%** |
| Equivalent query reduction | 1× | **50× fewer** | — |
| Process CPU time | 28,655 ms | 1,303 ms | **95.4%** |
| Wall-clock completion time | 28,537 ms | 1,284 ms | **95.4%** |
| Event frames delivered | 19,200 | 19,200 | 0% loss |

Observed reduction ranges across the three runs were:

- History-query boundary calls: **98.0–98.5%**.
- Process CPU time: **95.37–96.07%**.
- Wall-clock completion time: **95.39–96.10%**.
- Delivery completeness: **100% in all six scenario executions**.

The raw JSONL measurements are preserved in [boardroom-socket-load-test-runs-20261210.jsonl](./boardroom-socket-load-test-runs-20261210.jsonl).

## Interpretation

The new transport path materially reduces avoidable event-history work under burst traffic. The socket fan-out delivered the same event stream while the client refresh workload fell from one history read per event to approximately four refreshes per client for this burst shape. This is consistent with the Boardroom performance change: the authenticated socket is the live path, polling is retained only as an offline fallback, and event refreshes are coalesced.

## Gate classification

**Disposable socket/query-coalescing gate: PASS.**

The measured increment satisfies the bounded engineering objective: high-concurrency event delivery remains complete while history-query work and process CPU time fall substantially.

**Production capacity gate: UNVERIFIED.**

This benchmark does not establish production CPU capacity, MySQL/TiDB query latency, connection-pool limits, browser rendering cost, public-site isolation, multi-process scaling, TLS/proxy behavior, or background-worker impact. Those require a separately authorized non-production environment with representative infrastructure and observability. No production database migration or deployment change is authorized by this report.

## Reproduction

From the project root:

```bash
pnpm test:boardroom:load
```

Optional bounded parameters:

```bash
BOARDROOM_LOAD_CLIENTS=96 \
BOARDROOM_LOAD_EVENTS=200 \
BOARDROOM_LOAD_HISTORY_ROWS=500 \
pnpm test:boardroom:load
```

The harness is [run-boardroom-socket-load-test.ts](../scripts/run-boardroom-socket-load-test.ts). It uses deterministic synthetic records and injected history providers; it does not connect to the configured application database.
