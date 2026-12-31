# Production environment

Use Render's server environment settings, outside Git and Docker build inputs. The root .env.example is for local development. The production image defaults to the prod profile. The JAR alone defaults to dev, so set the profile explicitly when running it outside the image.

## Required on Render

| Variable | Setting |
| --- | --- |
| SPRING_PROFILES_ACTIVE | `prod` |
| APP_URL | Actual public HTTPS origin with no path or trailing slash. Used for CORS and reset links |
| DB_URL | [Direct JDBC template with verified TLS](NEON_SETUP.md) |
| DB_USER | Dedicated PostgreSQL role |
| DB_PASSWORD | Role password, secret |
| MAIL_PROVIDER | `resend` for Render Free |
| RESEND_API_KEY | Sending key for that provider, secret |
| SMTP_FROM | Verified sender email address, used for both delivery methods |

Production checks required settings before opening a database connection. The app validates presence and format at startup. A successful start does not prove email or Gemini delivery. Never provide keys as VITE_ variables, Docker build arguments or command line flags. Do not enable request, HTTP header or SQL parameter logging.

## Runtime defaults and optional features

| Variable | Default | Meaning |
| --- | --- | --- |
| PORT | Set by Render, otherwise 8080 | Listen port |
| BIND_ADDRESS | 0.0.0.0 in prod | Listen interface. Local development uses loopback |
| SESSION_TIMEOUT | 45m | Idle timeout. Demo also expires two hours after creation |
| AI_ENABLED | false | Enables the server adapter for registered restaurants |
| GEMINI_API_KEY | unset | Required when AI_ENABLED is true. Keep secret |
| GEMINI_MODEL | gemini-3.5-flash-lite | Confirm availability on the selected project before enabling |
| AI_DAILY_LIMIT | 25 | Attempts per registered restaurant per Riyadh calendar day |
| AI_GLOBAL_DAILY_LIMIT | 50 | Attempts across the entire database per Riyadh day, including demo and retries |
| DEMO_AI_ENABLED | false | Requires AI_ENABLED and a valid key. Enables consented sample text only |
| DEMO_AI_SESSION_LIMIT | 2 | Attempts per demo over its full lifetime |
| DEMO_AI_DAILY_LIMIT | 10 | Shared daily demo allowance within the global limit |
| AI_REQUEST_TIMEOUT | 25 | Seconds per provider attempt |
| UPLOAD_MB | 6 | Per-file MiB, keep at or below the 10 MiB servlet cap |
| AUDIO_SECONDS | 120 | Maximum decoded voice duration |

For a conservative public trial start with AI disabled. If free model access is confirmed, consider a global limit of 5, demo daily limit of 3 and session limit of 1. Each attempt reserves capacity before calling the provider. A failed request counts. Setting a limit to zero closes that allowance. App counters do not enforce a monetary spending limit. Leave billing disabled.

## Other hosts

For an SMTP host supporting authenticated STARTTLS, set `MAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_AUTH=true`, `SMTP_TLS=true` and `SMTP_FROM`. The password is secret. Local Mailpit is for development only. [Render Free restricts common outbound SMTP ports](https://render.com/docs/free), so use the [Resend HTTPS API](https://resend.com/docs/api-reference/emails/send-email) there. No separate storage service is required for the current photo sizes.
