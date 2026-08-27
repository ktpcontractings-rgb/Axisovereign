# Axi Sovereign, LLC — Recovery Intake Protocol

## Purpose

This protocol preserves the user-supplied recovery collection while separating **evidence**, **safe implementation inputs**, and **materials requiring review**. Files are never executed merely because they are present in an archive or upload.

## Recommended upload batches

| Batch | Preferred container | Priority contents | Intake handling |
|---|---|---|---|
| 1. Application source | ZIP preserving folders | TypeScript, React, server code, schemas, migrations, package manifests, documentation | Static review first; copy only reviewed source into the clean project. |
| 2. Site content and design | ZIP preserving folders | HTML/MHT, markdown, copy, logos, images, icons, style references | Extract text and media; rebuild within the Axi Sovereign design system. |
| 3. Engineering and research assets | ZIP by project or discipline | STL/STEP files, drawings, technical documents, reference tables | Inventory and calculate metadata; mark all performance claims as unverified until independently reviewed. |
| 4. Data exports | CSV, JSON, SQL dump, or ZIP | Tables, export reports, application records | Profile schema and sensitivity before any fresh-database import. |
| 5. Operations and integrations | ZIP preserving folders | Deployment notes, API integration documentation, infrastructure configuration | Extract instructions only; rotate credentials and rebuild integrations from new secrets. |

> **Do not include passwords, private keys, recovery codes, API tokens, customer medical information, or other credentials in chat.** If an archive may contain them, label it as potentially sensitive; it will be treated as evidence only until redacted and reviewed.

## Intake decision states

| State | Meaning | Action |
|---|---|---|
| Received | Original file is preserved and checksum-recorded. | No execution or deployment use. |
| Inventory complete | File type, origin, size, checksum, and high-level contents are known. | Await classification. |
| Reference only | Useful historical context but not safe for live use. | Summarize with explicit boundaries. |
| Safe to integrate | Reviewed content, code, or asset may be rebuilt or imported into the clean project. | Integrate in a traceable change set with tests. |
| Requires owner review | Contains sensitive data, unknown executable content, legal/financial/engineering claims, or unclear provenance. | Pause and request user direction. |
| Excluded | Unsafe, redundant, corrupted, secret-bearing, or otherwise unsuitable for the clean build. | Preserve manifest record only. |

## Batch process

Each batch receives an inventory manifest, SHA-256 checksums, file-type classification, recovery decision, and a short rationale. Changes to the live recovery project occur only after the relevant files reach **Safe to integrate** status. Every integration batch is then type-checked, tested, visually reviewed where applicable, and checkpointed.

## Next upload

Please send the next batch as a ZIP that preserves folders, preferably grouped by one of the categories above. Start with **application source** or **site content and design** if the objective is to make Axi Sovereign broadly functional again. The current MHT snapshot, gyroid STL, and APP.TEXT document are already in the intake register.
