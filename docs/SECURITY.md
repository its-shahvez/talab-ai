# Security design and operating checklist

## Session and authorization

Spring Security enforces authentication and CSRF checks on mutations. A session stores a server-created member principal. Login and demo creation replace the session. The request filter checks current membership, role, password epoch or demo expiration against PostgreSQL. Password reset increments the epoch and invalidates the user's other reset links. The reset token is a URL fragment sent in a JSON body. Only its digest is persisted and it expires after 20 minutes. Passwords are BCrypt hashes with cost 11. Use HTTPS and the prod profile for secure cookies.

| Role | Capabilities |
| --- | --- |
| Owner | Restaurant settings, team, audit, history deletion and all operational functions |
| Manager | Catalog, orders, kitchen and analytics |
| Cashier | Catalog reads, order processing, receipts and kitchen |
| Chef | Active kitchen tickets and forward preparation actions |

Authenticated roles can view their profile and AI status. Owners create employees directly. Supply the initial password privately and ask the employee to reset it. Active tickets contain order information and amounts. Do not include sensitive personal details in notes. Owner and employee email addresses are globally unique.

Tenant IDs come from the session. Reads and writes include tenant conditions or operate on records selected inside a tenant-scoped transaction. Spring method checks restrict privileged routes. Public demos use a generated principal and an expiring tenant with no employee creation. The only external demo option is one consented preset with the frozen synthetic menu. [AI controls](AI_INTEGRATION.md) cover isolation and limits.

## Defense in depth

- Allow one browser origin via APP_URL. Configure the proxy to overwrite untrusted forwarded headers. Expose only the frontend publicly.
- The application uses per-minute request counters per source address and a tighter limit per authentication operation. Limit requests and payloads at the edge as well. Verify real client addressing when another proxy is added.
- Keep debug logging off. Protect application, database and SMTP logs, which can include operational metadata. Do not enable request-body logging.
- Validate uploaded byte content, dimensions and size. Use short-lived temporary files on restricted storage for servlet multipart parsing. Do not back up temporary uploads.
- Secure credentials through environment injection. Never place keys in VITE_ variables or git. Rotate credentials in the provider console if exposed.
- The system keeps a staff action trail and previous order snapshots. Closed order deletion is permanent for the live database. Apply the same retention policy to backups and external services.
- Use nonpersonal demo content. Obtain appropriate permission before sending material to Gemini. Verify any allergy instruction directly with the kitchen and customer.

## Before onboarding customers

Review password recovery delivery, restaurant access, backups, rate thresholds, invoice requirements, provider terms, consent and data retention. Use managed database roles with minimal privileges. Deploy behind TLS and monitor failed sign-ins and provider volume. The application does not assert ZATCA, privacy-law or security certification.
