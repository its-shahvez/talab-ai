# Talab AI implementation record

Started in an empty Windows workspace. System tools include Node 22.16, npm 10.9, Java 22 and Maven 3.9.15. Docker and PostgreSQL were absent. The local stack uses Corretto 21, PostgreSQL 17.12, Mailpit, Spring Boot, and Vite.

## Implemented

- Public site, isolated two-hour Nakhla Kitchen sessions, local Arabic/English parser and human review
- Registration, sign-in, employee roles, email recovery, settings, audit history and retention
- Menu editing, categories, photo support, CSV and image import review
- Voice capture and upload, Gemini adapter, constrained order parsing, translations and usage limits
- Orders, revisions, kitchen events, five ticket languages, receipts, PDF, WhatsApp sharing and analytics
- Windows scripts, container definitions and CI workflow

## Portfolio verification

All inputs were synthetic. The final React build was packaged under BOOT-INF/classes/static in the Java 21 JAR. Chromium ran against that JAR on the same loopback origin, with a local HTTP development profile for Mailpit. A separate prod-profile run used HTTPS and an isolated PostgreSQL server with certificate verification.

| Check | Result |
| --- | --- |
| Maven verify | 20 passed, zero failures, errors or skips. 16 domain, media, adapter and configuration tests plus 4 HTTP integration tests |
| PostgreSQL 17 | Fresh TLS database applied V1 through V3. Existing development database upgraded to V3 |
| Concurrent limits | Two demos raced for the last demo slot. One provider failure recovered locally and the other used quota fallback. Both stayed in budget. A registered restaurant consumed the final global slot |
| TypeScript, Vite, JAR | Production assets built and packaged. Main JS about 179 kB gzip. Vite reports a large chunk and a dependency annotation warning |
| Vitest | 8 passed, including safe read retry and no automatic mutation replay |
| Playwright Chromium | 9 passed in 1.5 minutes with one worker. No browser test was skipped |
| Production profile | Local HTTPS, validated TLS database, UP health, direct links, Secure + HttpOnly + SameSite=Lax, CSRF rejection 403, unauthenticated 401, missing API 404, disabled OpenAPI 404 and logout passed |
| Docker | Standalone Compose configuration passed. No Docker Engine available for image execution or Testcontainers |
| Source control | Local changes only. No publication, external accounts, public deployment or billing change |

## Functional evidence

- The Arabic sample produced three shawarmas without garlic and two Pepsis for SAR 42.00 locally. Changing to two wraps and removing Pepsi produced SAR 24.00.
- A separate confirmed order survived refresh and demo re-entry. Recent orders displayed SAR 42.00. Cancellation changed sales to zero and preserved the cancelled row.
- A second tab saw the new kitchen ticket over SSE. The suite checked English, Arabic, Urdu, Hindi and Bengali, moved through preparation to completion, downloaded an Arabic PDF and inspected the WhatsApp destination, amount and instruction. No WhatsApp message was sent.
- Chromium exercised registration, owner and chef permissions, sign-in, session exit, Mailpit recovery, item editing, CSV review, availability and all major routes. API tests additionally verified expired sessions, tenant isolation and rejected cross-restaurant reads.
- The public demo supports four original samples. Custom messages and edits with existing lines stayed local. The backend validated provider data and matched it to the session menu. The demo test used a provider double. A typed source label alone did not credit a Gemini order.
- Browser media checks used a synthetic microphone, audio playback and a generated PNG. Simulated transcription and extraction responses fed the real import, local Arabic parser and quote endpoints. Two dates at SAR 7 each produced SAR 14.00.
- The earlier [live Gemini run](AI_INTEGRATION.md#observed-live-results) covered real text parsing, synthetic Arabic speech, a two-row menu and translations into English, Hindi, Urdu and Bengali. This launch regression made no new live model requests. Resend was checked with an HTTP fixture. The reset workflow used real local Mailpit delivery.
- A generated JPEG saved to a demo product returned HTTP 200. Reading the menu back from PostgreSQL returned the same photo. Both local entry points offered four demo samples, an unchecked consent box and a two-request allowance. Opening the demo did not call the provider.
- See the [screenshots](SCREENSHOTS.md) and [checks still pending](LAUNCH_CHECKLIST.md). Hosted email, real proxy behavior, free-tier capacity, Docker, hosted CI, other browsers and physical printers remain unverified.