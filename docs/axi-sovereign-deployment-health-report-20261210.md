# Axi Sovereign deployment health report

**Report time:** 2026-12-10 20:06 UTC
**Project:** Axi Sovereign, LLC
**Bound Webdev resource:** `wdp_7c9bdc745c5530fdd7ca618e`
**Published version:** `58d9d98725c5b94d64d30711262947ae814ce4dd`
**Source commit:** `58d9d98 test(boardroom): measure socket load reduction`

## Current health judgment

The public Axi Sovereign deployment is operational. The platform reports a successful deployment for the published version. The custom domains are active. The public site returns HTTPS 200. The Boardroom ping endpoint returns `{"ok":true}`. The unauthenticated socket boundary returns HTTP 401.

## Evidence table

| Area | Status | Evidence |
|---|---|---|
| Publication | PASS | Published version `58d9d98725c5b94d64d30711262947ae814ce4dd`; visibility is public. |
| Managed runtime | PASS | `deployStatus: success`; `deployRevision` matches the published version. |
| Server capability | PASS | Declared and effective in the bound project. |
| Database capability | PASS | Declared and effective in the bound project. No migration or connection-string change was made for this release. |
| Hosting | PASS | Declared and effective mode is `on_demand`. |
| Primary domain | PASS | `axisovereign.com` is active. |
| WWW domain | PASS | `www.axisovereign.com` is active. |
| HTTPS root | PASS | `https://axisovereign.com` returned HTTP 200 with HSTS and `X-Content-Type-Options: nosniff`. |
| Boardroom health endpoint | PASS | `https://axisovereign.com/api/boardroom/ping` returned HTTP 200 and `{"ok":true}`. |
| Socket authorization boundary | PASS | An unauthenticated WebSocket upgrade request returned HTTP 401. |
| Runtime startup | PASS | Managed logs show successful server startup at 20:03:59 UTC and 20:04:08 UTC. No error entries appeared in the returned log window. |
| Repository state | PASS | Local `main` and `origin/main` are at `58d9d98`; the working tree is clean. |
| TypeScript validation | PASS | `pnpm check` completed successfully. |
| Whitespace validation | PASS | `git diff --check` completed successfully. |

## Bound project configuration

The bound project has server and database features enabled. Its runtime port is 3000, and the managed development command is `pnpm run dev`. Auto-publication remains enabled. The configured secret names were present in project metadata; secret values were not read or printed.

The active custom-domain DNS metadata reports the Manus target `cname.manus.space` and active A records `104.18.26.246` and `104.18.27.246`.

## Boardroom release state

The published release includes the authenticated WebSocket transport, owner/session authorization, bounded replay, duplicate-event handling, reconnect behavior, and socket-authoritative event-history refresh. The load-test gate for the socket increment passed before publication. That disposable benchmark delivered 19,200 of 19,200 expected event frames in each scenario and measured a median 98.0% reduction in history-query boundary calls and a median 95.4% reduction in process CPU time.

## Items outside this health check

An authenticated browser session was not used for this report. Voice playback, authenticated multi-user socket isolation at the public edge, browser rendering cost, production MySQL/TiDB latency, connection-pool saturation, multi-process scaling, and background-worker interaction were not measured here.

Production remains on the existing MySQL/TiDB path. No database migration, secret mutation, DNS mutation, or external communication was performed as part of this health check.

## Source evidence

- Published site: [https://axisovereign.com](https://axisovereign.com)
- Public Boardroom ping: [https://axisovereign.com/api/boardroom/ping](https://axisovereign.com/api/boardroom/ping)
- Socket load-test report: [boardroom-socket-load-test-report-20261210.md](./boardroom-socket-load-test-report-20261210.md)
- Published checkpoint commit: `58d9d98`
