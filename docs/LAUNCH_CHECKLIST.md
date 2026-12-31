# Talab AI launch checklist

## Local review

- [x] Single-origin frontend and Java builds. Compare the current Vite asset filename with the packaged JAR.
- [x] Confirm Flyway migrations and HTTP flows with isolated PostgreSQL data.
- [x] Check consent, preset restrictions, concurrency, global and per-session budgets, parser attribution, fallback, role and restaurant boundaries.
- [x] Review Chromium desktop, tablet, mobile and Arabic RTL. Exercise order changes, kitchen updates, sales, cancellation, PDF download and manual WhatsApp link.
- [x] Verify HTTPS session cookies, CSRF, deep links, disabled production API documentation, verified PostgreSQL TLS and health in a local production-profile run.
- [x] Keep secrets, local tools, database data, uploads, build outputs and traces out of Git.
- [ ] Build the root image on a machine with Docker Engine. Run `docker build -t talab-portfolio .` from the repository root. Test it with a private environment file and a separate TLS database.

## Before publishing

- [ ] Review the intended Git files and screenshot gallery. Confirm that no real orders, keys, account details or test traces are included. Verify rights to the project and assets.
- [ ] Get approval to publish the repository and deploy the service. Use the Free tier only. Check usage quotas before continuing.
- [ ] Set up [Neon](NEON_SETUP.md), a verified sender and [Render](RENDER_DEPLOYMENT.md). Set [environment variables](PRODUCTION_ENV.md) through the dashboard.
- [ ] Verify health, all migrations, HTTPS, cookie attributes, a reset link to an authorized inbox, direct route refresh and isolation in separate browser contexts.
- [ ] Confirm the hosted demo with AI off first. Check two-tab kitchen delivery, RTL receipts, restart behavior and photo persistence. Confirm that the dashboard reflects modifications and excludes cancelled sales.
- [ ] Check CPU, heap, requests, proxy address handling, rate limits, free-tier cold starts, SSE reconnection and database storage. Avoid artificial keep-alive traffic.
- [ ] If enabling Gemini, confirm free quota, project restrictions, consent text and hard app limits. Use one synthetic preset only with consent. Verify the returned mode and check counter increments.
- [ ] Review backup and restore, incident response, account creation controls, privacy, regional data handling and receipt obligations before introducing real customer information.

See [test results](PROJECT_STATUS.md) for local evidence. Hosted checks remain open until an actual deployment.
