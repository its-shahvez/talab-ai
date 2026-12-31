# Browser API

Local base URL is [http://localhost:8080/api/v1](http://localhost:8080/api/v1). The Vite proxy exposes the same path on port 5173. Explore the [Swagger UI](http://localhost:8080/swagger-ui/index.html) or [OpenAPI JSON](http://localhost:8080/v3/api-docs) in development. Production disables both.

Start with GET /auth/csrf. Preserve the HttpOnly session cookie and return the token in X-CSRF-TOKEN for every mutation. Obtain a fresh token after switching sessions. The frontend handles this in core.tsx. No request accepts a tenant selector.

| Method | Relative path | Meaning |
| --- | --- | --- |
| POST | /auth/register, /auth/login, /auth/demo, /auth/logout | Establish or end the browser session |
| POST | /auth/forgot, /auth/reset | Email a short-lived link, then supply token and password |
| GET, POST | /me | Profile and display name |
| POST | /settings | Owner VAT, retention, logo and timing |
| GET, POST | /team | Owner lists or creates staff |
| DELETE | /team/{id}, /history | Revoke staff or permanently purge closed tickets and translations |
| GET | /audit?page=0 | Latest 50 actions per page |
| GET, POST | /menu | List or upsert a menu item. Omit id to insert |
| POST | /menu/import | Atomic batch of up to 100 new items |
| DELETE | /menu/{id} | Archive |
| GET | /ai | Enabled status, limits and daily usage |
| POST | /ai/parse, /ai/translate | Interpret or translate structured input |
| POST | /ai/audio, /ai/scan | Multipart file and consent fields |
| POST | /quote | Validate cart and calculate bill |
| GET, POST | /orders | History with page and optional status, or confirm |
| GET, PUT | /orders/{id} | Current snapshot or versioned change |
| GET | /orders/{id}/revisions | Prior bills |
| POST | /orders/{id}/status | Advance with status and version |
| GET | /kitchen, /events | Active orders and SSE refresh hints |
| GET | /analytics?from=2026-01-01&to=2026-01-31 | Riyadh summary |

## Demo request

An active demo resumes on POST /auth/demo. GET /ai returns samples, textEnabled, available, used and limit. The separate enabled flag controls restaurant media and translation features. Send the same draft UUID in request for parsing and confirmation to link AI-assisted analytics. The optional source string alone has no effect. The response mode is local, gemini, recovered (provider failure) or quota (local due to limits).

After POST /auth/demo send the following body to /ai/parse.

```json
{"message":"ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي","previous":[],"consent":false}
```

Pass the returned lines to /quote together with discount 0, notes as an empty string, priority false and the allergy flag. Review the quote. POST /orders with the same cart, a new UUID in request, version 0, expected equal to the quoted total and source equal to the parser mode. Reuse the UUID on network retries. For edits, send the current order version. The browser prints the GET response or builds a PDF locally.

Expected failures return a short error code such as changed, unavailable, invalid or priceChanged. HTTP 400 indicates invalid input or a stale action. HTTP 401 requires login. HTTP 403 indicates a permission or CSRF failure. HTTP 404 indicates an absent record. HTTP 409 indicates a conflicting record. HTTP 429 indicates a rate limit.
