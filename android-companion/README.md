# Rocky Phone Companion (Android test build)

**Purpose:** Find accessible files on an Android phone by name without selecting them one by one. The app is a separate, owner-paired companion for the Axi-Sovereign website. It does **not** import the phone's index into the company database.

## Before installation

- This is a **debug-signed sideload APK**, not a Play Store release or independently audited security product. Install only if you trust the APK linked in the accompanying Manus message. Keep the SHA-256 digest for comparison.
- Android 11+ is required. The app requests Android's broad **Allow access to manage all files** permission. Its code only reads accessible shared storage; the OS permission itself grants more than read access. Android still does not expose other apps' private `/Android/data` folders, secure app databases, cloud-only documents, or passwords.
- The app does not run a background service. **Leave it open and online** for Rocky to search; closing it makes the phone show as offline after about 20 seconds.

## Pair and search

1. Install the APK on the phone. Android may require you to allow APK installation from the browser or Files app. Open **Rocky File Finder**.
2. Tap **Grant all-files access in Android Settings**, enable **Allow access to manage all files**, then return to the app.
3. Tap **Build or refresh LOCAL file index**. The index resides in the app's private SQLite database on that phone. File **names, paths, sizes, and modification dates** are indexed; full file contents and hashes are **not** indexed or uploaded. Indexing stops at 100,000 files for bounded execution.
4. Open the **current Axi-Sovereign project preview**, sign in as the owner, and visit **Phone Files** in the sidebar. Tap **Create one-time pairing code**. In the Android app, use the **exact server address shown on that page** and enter the one-time code; the code expires after five minutes. The token is stored with Android Keystore encryption; it can be revoked on the website.
5. Keep the app open. Search from **Phone Files**, or ask Rocky in the Boardroom to use the `search_phone_files` tool with a specific filename keyword. Online-only results include at most 20 matching metadata rows per phone. No file bytes are sent. A filename hit is **not evidence of content validity or engineering validation**.
   Other active agents can call `request_rocky_file_search` with a keyword, source, and reason. The system records their request to Rocky and Rocky's bounded response back to that agent as two owner-scoped handoffs. They receive **locations only**, not elevated database/phone permissions or verified file contents.
6. To stop access, tap **Unpair** beside the phone on the website. For local cleanup, tap **Forget pairing on this phone** in the app. Uninstalling removes the on-device index; unpair the server token separately.

## Security and data path

- Pairing is created by an authenticated owner-only website route. The site stores a digest of the 128-bit single-use code for five minutes and a digest of a 256-bit device token. The raw code and token are never persisted by the site.
- Each active app polls the corresponding Axi-Sovereign HTTPS preview or stable host. The site holds one 35-second filename query and at most 20 matching metadata rows per device, and deletes them after answering the owner/agent. No full index, file content, cloud credentials, or Dynamic Root substance is transferred.
- Data is fetched only while Android grants the storage permission and the app is foregrounded. Android may further restrict access based on device policy. The actual owner's phone permission grant and live pairing **have not been tested from the sandbox**.
- The stable `manus.space` site may still run an older deployment. Use the **exact live preview server address displayed beside the pairing code**. Pairing to a site without `/api/phone/poll` will not work. No phone should be considered searchable until an on-device query completes.

## Rebuild from source

From this directory: `bash setup-sdk.sh` (Android SDK 35), then `bash build-apk.sh` (Gradle 8.9, JDK 17, AGP 8.7.3). Build output is `app/build/outputs/apk/debug/app-debug.apk`. Android's all-files permission may be restricted for Play Store distribution; this test APK is for private, direct installation only. No publishing or Play Store submission was attempted.
