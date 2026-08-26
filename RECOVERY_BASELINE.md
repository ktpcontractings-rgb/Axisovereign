# Axi Sovereign, LLC — Recovery Baseline

This project is a clean recovery rebuild of the Axi-Sovereign / Sovereign Boardroom Vault application. The only approved import source is the verified sanitized archive named `axi-sovereign-sanitized-source-2026-08-25.tar.gz` from the account Library recovery set.

The raw public repository is evidence only and must not be copied into this project or deployed unchanged. The prior live database records, uploaded objects, historical secrets, diagnostic utilities, standalone password flows, and self-hosting stack artifacts are explicitly out of scope for import. This recovery uses a fresh empty database and new credentials.

The existing `axisovereign.com` and `www.axisovereign.com` configuration must remain unchanged until the rebuilt application has passed local checks and temporary-deployment verification.

The approved archive retrieval was initiated from the authenticated Library. Before its contents are used, the recovered file must be verified against the recorded SHA-256 value in the recovery package and inspected without executing any archive-provided scripts.

The clean Drizzle schema recreates the full recovered 28-table data-model surface, plus the clean recovery-specific forensic event and evidence-ledger tables. All tables start empty: schema compatibility preserves future capability without representing missing historical data as restored.
