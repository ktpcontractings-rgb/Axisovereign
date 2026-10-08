# Rocky Phone Companion (Android test build)

**Purpose:** Find accessible files on an Android phone by name, then retrieve one specifically requested indexed file for internal byte-integrity review. The app is a separate, owner-paired companion for the Axi-Sovereign website. It does **not** import the phone's index into the company database.

## Before installation

- This is a **debug-signed sideload APK**, not a Play Store release or independently audited security product. Install only if you trust the APK linked in the accompanying Manus message. Keep the SHA-256 digest for comparison.
- Android 11+ is required. The app requests Android's broad **Allow access to manage all files** permission. Its code only reads accessible shared storage; the OS permission itself grants more than read access. Android still does not expose other apps' private `/Android/data` folders, secure app databases, cloud-only documents, or passwords.
- The app does not run a background service. **Leave it visible and online** for Rocky to search; closing it makes the phone show as offline after about 20 seconds. On one phone, use Android split-screen with Rocky visibly below Chrome so both can stay open. Version 0.2.0 polls while visible even if Chrome has focus; a stored pairing token by itself does not mean the server currently sees the phone online. The status line says **Connected to website · Last successful poll** when the live heartbeat works.

## Pair and search

1. Install the APK on the phone. Android may require you to allow APK installation from the browser or Files app. Open **Rocky File Finder**.
2. Tap **Grant all-files access in Android Settings**, enable **Allow access to manage all files**, then return to the app.
3. Tap **Build or refresh LOCAL file index**. The index resides in the app's private SQLite database on that phone. File **names, paths, sizes, and modification dates** are indexed; full file contents and hashes are **not** indexed or uploaded. Indexing stops at 100,000 files for bounded execution.
4. Open the **current Axi-Sovereign project preview**, sign in as the owner, and visit **Phone Files** in the sidebar. Tap **Create one-time pairing code**. In the Android app, use the **exact server address shown on that page** and enter the one-time code; the code expires after five minutes. The token is stored with Android Keystore encryption; it can be revoked on the website.
5. Keep the app open. Search from **Phone Files**, or ask Rocky in the Boardroom to use the `search_phone_files` tool. Search itself returns only at most 20 filenames per phone. To retrieve the bytes, use **Import this file into private Vault** beside a search hit or ask Rocky to use `request_rocky_phone_artifact` with the device ID and exact path from the hit. The updated companion reads **one indexed file at a time, up to 5 MB**, and sends it to the owner's private Vault; it never uploads the full phone index. The older metadata-only APK cannot answer this request and must be replaced with the updated APK.
   Other active agents can call `request_rocky_file_search` and then `request_rocky_phone_artifact` (or for an existing managed Vault file, `request_rocky_artifact_review`). Both request and bounded response are recorded as owner-scoped internal handoffs. The asking agent receives a byte hash, a bounded text excerpt where allowed, and provenance—not storage credentials, raw bytes or extra database permissions.
   If Phone Files shows **offline** despite a local pairing token, wait for the app's *Last successful poll* timestamp and check its safe error code. Use the exact server address shown on the website. An HTTP 401 means the pairing token is no longer accepted; 404 suggests the website host is missing the companion route. Re-pair only after checking the server address; do not share the pairing code or token in a screenshot.
6. To stop access, tap **Unpair** beside the phone on the website. For local cleanup, tap **Forget pairing on this phone** in the app. Uninstalling removes the on-device index; unpair the server token separately.

## Security and data path

- Pairing is created by an authenticated owner-only website route. The site stores a digest of the 128-bit single-use code for five minutes and a digest of a 256-bit device token. The raw code and token are never persisted by the site.
- Each active app polls the corresponding Axi-Sovereign HTTPS preview or stable host. Filename queries and their bounded results expire; one-file import requests also expire and can be answered only once by the correct paired device. Only an explicitly requested indexed file up to 5 MB is sent to the private managed Vault for SHA-256 and source review. A phone-supplied file's origin remains a device claim, not an independent authenticity proof. No full index, cloud credentials, or Dynamic Root substance is deliberately transferred. Restricted file names/source types yield hash-only review.
- Data is fetched only while Android grants the storage permission and the app is foregrounded. Android may further restrict access based on device policy. The actual owner's phone permission grant and live pairing **have not been tested from the sandbox**.
- The stable `manus.space` site may still run an older deployment. Use the **exact live preview server address displayed beside the pairing code**. Pairing to a site without `/api/phone/poll` will not work. No phone should be considered searchable until an on-device query completes.

## Rebuild from source

From this directory: `bash setup-sdk.sh` (Android SDK 35), then `bash build-apk.sh` (Gradle 8.9, JDK 17, AGP 8.7.3). Build output is `app/build/outputs/apk/debug/app-debug.apk`. Android's all-files permission may be restricted for Play Store distribution; this test APK is for private, direct installation only. No publishing or Play Store submission was attempted.
