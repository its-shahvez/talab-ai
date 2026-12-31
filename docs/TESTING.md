# Verification

The test suite uses synthetic data. Run browser tests only against a development stack. They register users and exercise real writes. Demo restaurants expire automatically. Registered QA accounts persist in the local database.

## Backend

Run `./mvnw -B -ntp verify` from backend, or `.\mvnw.cmd -B -ntp verify` on Windows. With Docker available, the HTTP test starts PostgreSQL through Testcontainers. Without Docker set TEST_DB_URL to a dedicated PostgreSQL database and supply DB_USER and DB_PASSWORD. The test creates a random qa_ schema and leaves it for inspection. Never use a production DB.

- DomainTest covers Arabic digits, the supplied order, mixed language, corrections, missing sizes, unavailable products, quantities, allergy flags, modifiers, VAT, discounts, status rules and schema validation.
- FlowTest boots the application on a random port. Independent cookie jars exercise CSRF, staff login, role checks, menu writes, logout, isolation, idempotency, edits and kitchen version checks.
- MediaTest supplies a generated PNG and PCM buffer to the real media checks with a mock provider.
- GeminiTest uses a loopback HTTP server for provider JSON and timeout handling.

JUnit Jupiter 5.13.4 is pinned. The integration suite starts the Boot application directly, avoiding the Spring test extension's JUnit 6 dependency.

ProductionTest checks required settings. ResetDeliveryTest checks Resend request formatting and provider failures against a loopback fixture. FlowTest also exercises consent, provider payload isolation, server attribution, session expiry and concurrent usage reservations.

## Frontend

For a packaged local run, set BASE_URL to the loopback origin and MAILPIT_URL to the local Mailpit address. The provider browser tests intercept external processing requests with synthetic replies. The confirmation, pricing and menu APIs use real PostgreSQL. From frontend after installing dependencies, run the following with a running development stack for Playwright.

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
$env:MAILPIT_URL='http://127.0.0.1:8025'
npm.cmd run e2e
```

Vitest and Testing Library test form validation, error messages, parser preview, menu editing, kitchen empty states, translations and RTL. Playwright checks the real Vite or Compose frontend at localhost:5173 and writes screenshots to docs/screens. The reset test requires Mailpit. The media test uses synthetic Chromium microphone input. Keep trace archives private.

The kitchen test opens a second page before confirmation. Its first update must arrive before the normal polling interval. Print media is emulated in Chromium. Test physical output on the intended printer with 80 mm paper, margins disabled and browser headers and footers off.

## Release gates

Check the [latest local record](PROJECT_STATUS.md) for executed results. Validate the actual Compose stack, user-device audio, live Gemini model and provider limits, external SMTP, production TLS, backups, real printer and supported browsers in staging.
