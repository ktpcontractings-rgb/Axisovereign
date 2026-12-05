# ATDAI CI database secret and external-adapter test setup

This repository's ATDAI isolation gate is intentionally fail-closed. A CI run must receive `DATABASE_URL`; otherwise the workflow exits instead of reporting skipped isolation tests as green.

## 1. Provision a dedicated test database

Use a disposable database or branch that contains no customer or legal-matter data. Create a database principal dedicated to CI, with access only to the test database. Do not reuse a production URL, administrator credential, or developer personal credential.

For MySQL-compatible infrastructure, the database administrator should create a dedicated account and restrict it to the test database. The exact host and TLS clauses depend on the provider; a representative form is:

```sql
CREATE USER 'atdai_ci'@'%' IDENTIFIED BY '<random-unique-password>' REQUIRE SSL;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX ON atdai_isolation_test.* TO 'atdai_ci'@'%';
FLUSH PRIVILEGES;
```

The fixture creates only `atdai_test_isolation_*` tables and deletes rows for its unique run ID during teardown. Do not grant this account access to a production schema. If the provider supports database branches, create a fresh branch for every CI environment or periodically destroy and recreate the branch.

The URL must use TLS and encode reserved characters in the password. Example shape only:

```text
mysql://atdai_ci:<url-encoded-password>@db.example.test:3306/atdai_isolation_test?ssl-mode=REQUIRED
```

Never commit this value, put it in `.env`, print it in CI logs, or paste it into an issue or chat.

## 2. Store the URL in GitHub Actions

The workflow expects the secret name `ATDAI_TEST_DATABASE_URL` and maps it to the process variable `DATABASE_URL`. Prefer a protected GitHub Environment named `atdai-ci` with required reviewers and branch restrictions.

With GitHub CLI, authenticate with the minimum repository administration scope and provide the secret through standard input. This avoids placing the value in the command arguments or shell history:

```bash
# Run locally from a protected shell. The file is temporary and must not be committed.
umask 077
secret_file="$(mktemp)"
trap 'rm -f "$secret_file"' EXIT
printf '%s' 'mysql://atdai_ci:URL_ENCODED_PASSWORD@db.example.test:3306/atdai_isolation_test?ssl-mode=REQUIRED' > "$secret_file"

# Replace OWNER/REPO and use the protected environment configured for CI.
gh secret set ATDAI_TEST_DATABASE_URL --repo OWNER/REPO --env atdai-ci < "$secret_file"
```

If an environment is not yet configured, use the repository-level secret instead:

```bash
gh secret set ATDAI_TEST_DATABASE_URL --repo OWNER/REPO < "$secret_file"
```

The CI workflow does not echo the URL. GitHub masks secret values, but masking is not a substitute for avoiding deliberate logging.

## 3. Verify without revealing the secret

Check only metadata, not the value:

```bash
gh secret list --repo OWNER/REPO --env atdai-ci
```

A pull request that changes `drizzle/**`, `server/**`, `shared/**`, dependency lockfiles, or the isolation workflow invokes `.github/workflows/atdai-isolation.yml`. The job stops immediately if `ATDAI_TEST_DATABASE_URL` is missing, runs `pnpm check`, and runs the live MySQL-backed suite.

For a local verification, load the URL into the current process without writing it to disk:

```bash
read -r -s -p 'ATDAI test DATABASE_URL: ' DATABASE_URL; echo
export DATABASE_URL
pnpm ci:atdai-isolation
unset DATABASE_URL
```

## 4. Rotation and incident response

Rotate the database password and GitHub secret whenever a maintainer, CI runner, database branch, or URL may have been exposed. Update the database account first, replace the GitHub secret through the same standard-input command, then run the isolation gate. Revoke the old account or password after successful verification. If legal or customer data ever enters the test database, stop using it, preserve the incident record, and follow the applicable privacy response procedure.

## 5. External adapter coverage

`server/atdaiExternalAdapters.ts` defines the required scope-enforcing boundary for external vector and object-storage implementations:

- every request carries an exact `tenantKey` and `matterKey`;
- vector limits are bounded to 1–100;
- returned vector and object records are rejected if their tenant or matter differs;
- object keys must begin with `<tenantKey>/<matterKey>/`;
- foreign records fail closed rather than being filtered after retrieval.

The repository now contains a read-only Pinecone data-plane adapter in `server/atdaiExternalAdapters.ts`. It sends the exact namespace `atdai_<tenant>_<matter>`, applies matching `tenant_key` and `matter_key` metadata filters, requires HTTPS, bounds `topK`, and rejects malformed or foreign matches. The repository also wraps its existing managed S3-backed storage primitive with the same object-key and returned-record checks.

The normal isolation workflow remains vendor-free. Live provider tests are deliberately opt-in through `workflow_dispatch` and require the following protected, non-production secrets or variables: `ATDAI_PINECONE_API_KEY`, `ATDAI_PINECONE_INDEX_HOST`, `BUILT_IN_FORGE_API_URL`, and `BUILT_IN_FORGE_API_KEY`. The optional `ATDAI_PINECONE_TEST_EMBEDDING`, `ATDAI_PINECONE_API_VERSION`, and `ATDAI_LIVE_OBJECT_KEY_PREFIX` values are non-secret configuration. The live Pinecone namespace must contain only synthetic records for `ATDAI_LIVE_TENANT` and `ATDAI_LIVE_MATTER`; the storage test writes a synthetic canary under that same scope. Do not point these tests at customer or legal-matter data. Synthetic contract tests must never be described as live vendor verification.
