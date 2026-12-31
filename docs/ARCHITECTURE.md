# Architecture

Talab AI is a modular monolith. One Java process handles browser sessions, catalog writes, quotes, order transitions and AI requests. One PostgreSQL database stores all tenants. The browser communicates with the API on the same origin. The portfolio JAR serves the Vite build directly. Development uses the Vite or Nginx proxy.

## Source map

| Area | Responsibility |
| --- | --- |
| auth | Session restoration, BCrypt, staff, retention, reset links, settings |
| common | Authenticated tenant and actor, exception mapping, audit helper |
| menu | Catalog assembly, normalized variants, modifiers, image checks and the demo fixture |
| orders | Deterministic interpretation, money, transactions, revisions, SSE and analytics |
| ai | Provider boundary, JSON schemas, consent, usage reservations, uploads, cache |
| frontend/src | Public and account routes, restaurant screens, language resources, print and recording utilities |

Spring Data JPA handles the user aggregate. Parameterized Spring JDBC queries handle projections, aggregates and PostgreSQL concurrency features. These share the Spring transaction manager. Flyway owns the schema. Hibernate uses validation only.

## Confirmation

1. An authenticated operator submits an intent or manually builds a cart. Parsing produces a proposal. The browser cannot create an order by parsing alone.
2. The quote endpoint loads available items in the caller's restaurant. Required sizes, allowed add-ons, quantities and discount are checked. PostgreSQL numeric values map to BigDecimal. The client displays the server response.
3. On confirmation the server locks the restaurant counter, checks the request UUID, locks current menu records for reading, requotes and compares the total. The transaction writes the number, snapshot, item projections, history and audit event.
4. After commit the server wakes subscribed screens for that restaurant. The event is just a refresh hint. Each screen reads the new state through its own authenticated request.
5. Simultaneous status changes use a version condition in SQL. A stale write fails. An edit preserves the previous snapshot. Closed tickets remain readable until deletion or expiry.

## Operational boundaries

Sessions, event subscribers and rate counters live in one JVM. Restarting invalidates sessions. The browser reconnects to the event stream and polls every ten seconds. A larger deployment needs shared session storage and cross-process notifications or sticky routing with a shared event source. Monitor connection counts before expanding. Move photo payloads out of catalog reads if real menus become large.

The kitchen glossary is local. Custom translations require opt-in. The browser converts recordings to mono PCM and composes PDF receipts from a rendered DOM element. It stores language preferences in local storage and keeps authentication in the session cookie.
