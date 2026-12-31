<img src="frontend/public/logo.svg" alt="Talab AI receipt mark" width="64">

# Talab AI · طلب

**From Arabic messages to kitchen-ready orders in seconds.**

A cashier in Riyadh receives “ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي”. The kitchen needs to know how many wraps to make, which ingredient to leave out, and what goes with them. Talab AI matches the message to the restaurant’s menu, shows the cashier a priced draft and sends the confirmed ticket to the kitchen. The cook can read the original note alongside a translation.

![Talab AI landing page and bilingual ticket example](docs/screens/landing-1440.png)

[Screenshot gallery](docs/SCREENSHOTS.md) · [Test evidence](docs/PROJECT_STATUS.md) · [Launch checklist](docs/LAUNCH_CHECKLIST.md) · [Render deployment](docs/RENDER_DEPLOYMENT.md)

## Try the local demo

Open [Talab AI](http://localhost:5173/) after starting the application. Select **Try Live Demo**. The first visit creates a private fictional Nakhla Kitchen (مطبخ نخلة) with 14 sample products. Use synthetic messages only. Returning to the demo resumes an active demo in this browser. Use a separate browser profile if already signed into a restaurant.

1. Click **Parse order** on the prefilled message. Review three chicken shawarmas without garlic and two Pepsis, SAR 42 including the configured sample VAT.
2. Change a quantity or type “Actually make it 2 shawarma and remove Pepsi.” Review the updated quote.
3. Open **Kitchen** in a second tab. Select **Confirm & send to kitchen** in the first.
4. Change the ticket language. Accept the order, start preparing it, mark it ready and complete it.
5. Return to **Orders** for a receipt, Arabic or English PDF and a manual WhatsApp handoff. **Analytics** shows the restaurant’s own recorded orders.

Demo access expires after two hours or after the session is lost. The default idle timeout is 45 minutes. To offer the sample checkbox after a restart, set AI_ENABLED=true and DEMO_AI_ENABLED=true with a valid server-side GEMINI_API_KEY in the ignored local .env. Optional demo Gemini is available only for unchanged preset messages with an empty order. Each request needs its own checkbox confirmation. Custom input stays local. Check the badge in **Review order** for the actual processing method. A server limit or provider failure returns a local draft. The local parser needs no external account. To create a persistent restaurant, sign up and add a menu. Registered restaurants start empty.

## Application

| Cashier review | Kitchen in Hindi |
| --- | --- |
| ![Order review](docs/screens/order.png) | ![Kitchen](docs/screens/kitchen.png) |
| **Menu** | **Arabic interface** |
| ![Menu](docs/screens/menu.png) | ![Right-to-left order assistant](docs/screens/order-ar.png) |

| Dashboard and recent orders | Arabic receipt |
| --- | --- |
| ![Dashboard](docs/screens/dashboard.png) | ![Receipt](docs/screens/receipt.png) |

[Rendered Arabic receipt](docs/screens/receipt.png) · [Mobile preview](docs/screens/landing-390.png) · [Arabic mobile](docs/screens/arabic.png) · [Analytics](docs/screens/analytics.png)

- **Order intake** supports text, manual lines, microphone recording and audio upload. A local parser handles common expressions, Arabic numerals and aliases. Optional Gemini adds structured interpretation, transcription, translation and image extraction.
- **Review** shows missing details, bilingual clarification questions, allergy alerts, variants, modifiers, quantities, discounts and VAT. Staff approve orders and imports.
- **Kitchen** provides event-driven refresh, polling fallback, optional sound, fullscreen, priority and Arabic, English, Hindi, Urdu and Bengali labels.
- **Business tools** include menu editing and photos, CSV exchange, revisions, history, receipts, dashboard filters, preparation metrics, employee roles and audit history.
- **Account controls** include cookie sessions, CSRF protection, password recovery via SMTP or Resend HTTPS and a restaurant-specific retention period.

## Architecture

The diagram shows the planned single-origin hosting setup. Local development runs with PostgreSQL and Mailpit. The application also works with Gemini disabled.

```mermaid
flowchart LR
  UI["Browser · React + TypeScript"] -->|HTTPS · one origin| App["Render · Java 21 · Spring Boot"]
  Vite["Vite production build"] -->|classpath static assets| App
  App --> DB[("Neon PostgreSQL · TLS · Flyway")]
  App --> Mail["Resend HTTPS or local Mailpit"]
  App --> Local["Local interpreter"]
  App -. consent .-> AI["Gemini"]
  App -->|SSE refresh| UI
```

The Java backend uses Spring Web MVC, Security, JPA, JDBC, Jakarta Validation, Flyway, springdoc and the Maven Wrapper. The frontend uses React Router, TanStack Query, Bootstrap 5, custom CSS, React Hook Form, Zod, Lucide, Recharts and i18next. Inter and IBM Plex Sans Arabic are served locally. The SVG logo is original. The fictional menu uses synthetic food photography.

### Order processing

```mermaid
flowchart TD
  A[Message or reviewed transcript] --> B{Consent, eligible input and quota?}
  B -->|Yes| C[Structured Gemini proposal]
  B -->|No| D[Local rules]
  C --> E[Validate shape and evidence]
  E -->|Invalid| D
  D --> F[Match current menu]
  E -->|Valid| F
  F --> G{Complete?}
  G -->|No| H[Clarify or edit]
  H --> A
  G -->|Yes| I[Server quote using BigDecimal]
  I --> J[Staff confirmation]
  J --> K[Requote and save snapshot]
  K --> L[Refresh kitchen]
```

### Database relationships

```mermaid
erDiagram
 restaurants ||--o{ restaurant_memberships : has
 users ||--o| restaurant_memberships : joins
 restaurants ||--o{ menu_categories : owns
 menu_categories ||--o{ menu_items : groups
 restaurants ||--o{ orders : receives
 orders ||--|{ order_items : contains
 orders ||--o{ order_revisions : preserves
 orders ||--|{ order_status_history : tracks
```

The [full schema](docs/DATABASE.md) includes aliases, modifiers, recovery tokens, translations, demo expiry, usage, settings and audit data.

## Installation

### Windows without Docker

Use 64-bit Windows, Node.js 22.16 or compatible newer Node 22, npm, PowerShell, curl and tar. From this repository root run the following command.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1
```

The script prepares a local Corretto 21 JDK, PostgreSQL 17 on port 55432 and Mailpit, builds the backend and launches Vite. Its ignored .local directory contains the native database and generated credentials. Keep it private. Run only one native or Compose stack on these ports.

### Docker Compose

With a working container engine, PowerShell users can run `.\scripts\compose.ps1`. Alternatively copy .env.example to .env, set a unique random DB_PASSWORD and run the following.

```sh
docker compose up --build
```

The database is a named volume. The frontend production build is served by Nginx. The supplied environment defaults to development mode for local HTTP.

### Existing PostgreSQL and Java

Set JAVA_HOME to JDK 21 and provide DB_URL, DB_USER and DB_PASSWORD as process environment variables. Use a dedicated empty PostgreSQL database. Run an SMTP server or Mailpit on port 1025 for password recovery. Start each process from its directory in a separate terminal.

```sh
cd backend
./mvnw spring-boot:run
```

```sh
cd frontend
npm ci
npm run dev
```

### Single-origin portfolio build

Use JDK 21 and Node 22. From the repository root in PowerShell run the steps in order. Start with a running local database and set the backend environment before running the JAR.

```powershell
cd frontend
npm.cmd ci
npm.cmd run build
cd ../backend
.\mvnw.cmd -B -ntp clean -Pportfolio -DskipTests package
$env:APP_URL='http://127.0.0.1:8092'
$env:PORT='8092'
java -jar target/talab-ai-1.0.0.jar
```

Open [the packaged site](http://127.0.0.1:8092/). For local HTTP use the dev profile, DB_URL, DB_USER, DB_PASSWORD and a local mail service. The production [Dockerfile](Dockerfile) runs both builds and starts the prod profile. It needs [server settings](docs/PRODUCTION_ENV.md), a [TLS database](docs/NEON_SETUP.md) and a verified sender. Follow the [deployment guide](docs/RENDER_DEPLOYMENT.md) only when ready to publish.

### Local services

| Service | Address |
| --- | --- |
| Browser | [localhost:5173](http://localhost:5173/) |
| API base | http://localhost:8080/api/v1 |
| Health | [Actuator](http://localhost:8080/actuator/health) |
| API explorer | [Swagger UI](http://localhost:8080/swagger-ui/index.html) |
| Development email | [Mailpit](http://127.0.0.1:8025/) |

### Configuration

See [.env.example](.env.example). Compose and the Windows helper read the root .env. When starting the JAR manually, export the variables into the server environment.

| Setting | Purpose |
| --- | --- |
| DB_URL, DB_USER, DB_PASSWORD | PostgreSQL connection. The native script provides its own local values |
| APP_URL, SESSION_TIMEOUT | Trusted browser origin and idle timeout |
| AI_ENABLED, GEMINI_API_KEY, GEMINI_MODEL | Server-only opt-in. Defaults to disabled |
| AI_REQUEST_TIMEOUT, AI_DAILY_LIMIT | Seconds per attempt and daily reservations per tenant |
| AI_GLOBAL_DAILY_LIMIT | All provider attempts including retries and demo traffic |
| DEMO_AI_ENABLED, DEMO_AI_SESSION_LIMIT, DEMO_AI_DAILY_LIMIT | Optional sample-only demo and its limits |
| MAIL_PROVIDER, RESEND_API_KEY | SMTP or HTTPS delivery |
| PORT, BIND_ADDRESS | Web service port and interface |
| AUDIO_SECONDS, UPLOAD_MB | Recording duration and upload limit |
| SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_AUTH, SMTP_TLS, SMTP_USERNAME, SMTP_PASSWORD | Password reset delivery |
| SPRING_PROFILES_ACTIVE | Use prod behind HTTPS to secure cookies and disable API docs |

### Verification

Run the backend and frontend checks first. The verification script exits when they finish.

```powershell
.\scripts\dev.ps1 -Verify
.\scripts\dev.ps1
```

Keep the development server running. Open another PowerShell window in the repository root for the browser tests.

```powershell
cd frontend
npx.cmd playwright install chromium
$env:MAILPIT_URL='http://127.0.0.1:8025'
npm.cmd run e2e
```

The browser suite needs a running stack. With Docker, backend tests can start Testcontainers. The Windows verification script uses a separate schema in the native database. See [testing](docs/TESTING.md) and [actual results](docs/PROJECT_STATUS.md).

## Local verification

| Check | Observed result |
| --- | --- |
| Java 21 and PostgreSQL | 20 tests passed, including tenant separation, session expiry and simultaneous quota reservations |
| TypeScript, Vite and Vitest | Production build succeeded, 8 tests passed |
| Playwright Chromium | 9 passed on the packaged app, including responsive pages, PDF and kitchen SSE |
| Single-origin deployment | JAR served client routes and APIs. Local HTTPS and verified TLS database smoke checks passed |
| Docker | Compose configuration validated. Docker Engine unavailable |
| Provider coverage | Earlier live Gemini tests used synthetic orders, audio, a menu image and translations. Launch regression checks use fixtures |

See [browser results](docs/PROJECT_STATUS.md) and [remaining checks](docs/LAUNCH_CHECKLIST.md). No public instance has been deployed.

## Security and limitations

The server derives the tenant from the session, checks role permissions, validates catalog options, calculates money, prevents duplicate confirmations and preserves old bills. Production needs HTTPS, protected configuration, backup checks and live service testing. See [security](docs/SECURITY.md) and [deployment steps](docs/DEPLOYMENT.md).

Offline parsing and the kitchen glossary cover common inputs. Check unfamiliar phrasing and all allergy notes. The receipt is a customer summary without ZATCA certification. PDF output is a raster rendering. WhatsApp sharing requires the operator to send the message. One process owns the live event listeners. The current catalog UI filters and paginates an in-memory list. Review storage and payload sizes before expanding to large menus.

## Further reading

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [AI integration](docs/AI_INTEGRATION.md) · [Interview guide](docs/INTERVIEW_GUIDE.md) · [Contributing](CONTRIBUTING.md) · [Rights](LICENSE)

Future priorities include pilot testing with Saudi restaurants, curated translations for custom menus, larger-catalog pagination and shared sessions for multiple replicas.

**Mohd Shahvez** · Riyadh, Saudi Arabia · [GitHub](https://github.com/its-shahvez) · [LinkedIn](https://www.linkedin.com/in/mohdshahvez1/)
