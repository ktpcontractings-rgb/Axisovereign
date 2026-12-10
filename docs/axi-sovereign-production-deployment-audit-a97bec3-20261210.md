# Axi-Sovereign production deployment audit and system state snapshot

**Version:** `a97bec3b81bb2d2ed7e3c32574a26e75fa345bb6`
**Short commit:** `a97bec3`
**Project:** `hive-cc-recovery`
**Resource:** `wdp_7c9bdc745c5530fdd7ca618e`
**Snapshot captured:** December 10, 2026 at approximately 21:42 UTC
**Production URL:** [https://axisovereign.com](https://axisovereign.com)

## Deployment audit log

| Time or state | Evidence |
|---|---|
| 2026-12-10 21:31:29 UTC | Commit `a97bec3` created on canonical `main`. |
| 2026-12-10 21:31:29 UTC | Commit author and committer: Manus `<dev-agent@manus.ai>`. |
| 2026-12-10 21:31:29 UTC | Changed file: `server/db.ts`. The change added 19 lines and removed 1 line. |
| 2026-12-10 21:38:19 UTC | Explicit publication accepted for version `a97bec3`; operation `wdo_2f041eb867eae601d1776078`; deployment `72147871`. |
| 2026-12-10 21:40:56 UTC | Background publication completed with status `published`. |
| 2026-12-10 21:40:56 UTC | Published URL confirmed as `https://axisovereign.com`; visibility confirmed as `public`. |
| 2026-12-10 21:42:24 UTC | Webdev infrastructure reported `deployStatus: success` and `deployRevision: a97bec3b81bb2d2ed7e3c32574a26e75fa345bb6`. |
| 2026-12-10 21:42:43 UTC | Read-only production endpoint verification completed. |

## Release content and boundary

The deployed commit hardens concurrent duplicate handling for Evidence Core receipt registration. If two requests attempt to insert the same owner, register-version, and source-key combination, the duplicate-key path rereads the existing owner-scoped record and returns an idempotent result.

The release did not include a database migration, schema change, production data movement, secret-value change, DNS change, or external communication. The existing Master Evidence Register unique owner/version/source-key index remains the persistence boundary.

Pre-publication validation for the Evidence Core release train passed as follows:

| Validation | Result |
|---|---:|
| Focused Evidence Core and restart-recovery tests | 14/14 passed |
| TypeScript check | Passed |
| Application build | Passed |
| `git diff --check` | Passed |
| Working tree before publication | Clean |

## Production endpoint evidence

| Endpoint or property | Observed state |
|---|---|
| `https://axisovereign.com/` | HTTP 200 |
| `https://axisovereign.com/api/boardroom/ping` | HTTP 200; body `{"ok":true}` |
| Response `Last-Modified` | `Thu, 10 Dec 2026 21:39:52 GMT` |
| `Strict-Transport-Security` | Present; one-year max age with preload and subdomains |
| `X-Content-Type-Options` | `nosniff` |
| Production server response | `X-Powered-By: Express` |
| Runtime log | `Server running on http://localhost:3000/` observed at 21:40:36Z and 21:41:01Z |

The deployed `Last-Modified` timestamp is later than the commit timestamp and is consistent with the confirmed publication event. This is deployment evidence, not a database migration receipt.

## Bound project configuration

The active Webdev resource reported the following redacted state:

| Configuration area | State |
|---|---|
| Server feature | Declared and effective |
| Database feature | Declared and effective |
| Hosting mode | On-demand; declared and effective state match |
| Runtime port | 3000 |
| Declared development command | `pnpm run dev` |
| Analytics | Enabled in project configuration |
| Manus badge | Hidden |
| Automatic publication | Enabled |
| Published route table | No separately declared routes; effective route state reported as null |
| Deployment revision | `a97bec3b81bb2d2ed7e3c32574a26e75fa345bb6` |

## Domains and DNS state

Both custom domains were reported active:

- `axisovereign.com`
- `www.axisovereign.com`

The Webdev domain inspection reported the following routing state:

- CNAME target: `cname.manus.space`
- A records: `104.18.26.246` and `104.18.27.246`

No DNS change was made during this release.

## Secret metadata

Secret values were not read or included in this export. The project reported these configured secret names and environments:

| Secret name | Configured environment metadata |
|---|---|
| `ELEVENLABS_API_KEY` | `all` |
| `PHASE4_TEST_MYSQL_URL` | `all` |
| `PHASE4_TEST_DATABASE_URL` | `all` |

The two `PHASE4_TEST_*` entries are test-environment connection-string names. Their values and current runtime use were not inspected in this snapshot. No secret mutation occurred.

## Security findings state

The Webdev security findings endpoint reported:

- Status: `none`
- Findings in file: `0`

This export records the current findings state returned by the platform. A new security scan was not started as part of this snapshot, so the result is not presented as a newly executed scan.

## Production database boundary

The application has the Webdev database feature enabled. This release did not run a migration or write production data. The deployed code changes are compatible with the existing Master Evidence Register schema and rely on the existing owner/version/source-key uniqueness boundary.

No live database duplicate-race test was run during this export. The concurrent retry branch is covered by source-level tests and build validation. Live transaction behavior remains a separate operational verification gate.

## Snapshot classification

**Deployment state:** Published and publicly visible.

**Runtime state:** Healthy for the tested unauthenticated root and Boardroom ping endpoints.

**Release scope:** Evidence Core duplicate-retry hardening only.

**Credentials:** Redacted; no secret values exported.

**Database migration:** Not performed.

**Production data movement:** Not performed.

**Remaining operational gap:** The publication and basic health endpoints are confirmed. Authenticated Evidence Core behavior and live database transaction behavior were not exercised by this snapshot.
