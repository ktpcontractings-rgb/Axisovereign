# Historical Credential Rotation and Access Review Checklist

This checklist records remediation status without storing credentials. It is intended for the owner and qualified system administrators. It does not contain secret values.

| Category | Required owner action | Evidence to retain | Status |
|---|---|---|---|
| AI or model-service credentials | Revoke exposed keys, create least-privilege replacements, and restrict allowed origins or IPs where supported. | Provider audit timestamp and new key-creation confirmation. | Pending owner action |
| Database credentials | Rotate the database user password or connection credentials, review roles, remove unused users, and require encrypted transport. | Rotation date, user/role review, and database audit entry. | Pending owner action |
| OAuth and application identity | Rotate client secrets if exposed, review redirect URIs, and remove unused applications or callbacks. | Application configuration review date. | Pending owner action |
| Storage and worker credentials | Rotate access keys or service identities, reduce scopes, and review object access logs. | Key/identity review and policy snapshot. | Pending owner action |
| Messaging, voice, and other integrations | Revoke exposed integration credentials, reauthorize only required connections, and remove stale webhooks. | Integration audit date and scope review. | Pending owner action |
| Historical screenshots and repositories | Ensure no screenshot, secret, `.env` file, or configuration dump is public or carried into deployable code. | Search/review log and removal confirmation. | In progress |

> Replacement credentials must be added through the platform’s secret-management controls or the future owner-controlled secret manager. Do not paste secret values into chat, source files, documents, or project notes.
