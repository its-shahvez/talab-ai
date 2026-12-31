# Talking through Talab AI

## A short product walkthrough

A cashier receives a mixed Arabic order. The parser creates proposed lines and keeps the original note. The cashier resolves missing sizes, checks the bill and confirms. A second browser sees the ticket in Hindi while the Arabic instruction remains visible. Complete it, show the bilingual receipt and explain why the sales chart changed.

## Technology choices

| Choice | Reason |
| --- | --- |
| Java 21 and Spring Boot | Transactional application boundaries, records for contracts, virtual threads for blocking I/O and straightforward deployment |
| Spring Security and Jakarta Validation | Session and CSRF middleware plus input constraints and method authorization |
| JPA and Spring JDBC | Simple account lifecycle and explicit SQL for aggregate reports and concurrent writes |
| PostgreSQL and Flyway | Unique constraints, transactions, exact decimals, JSONB snapshots and repeatable schema evolution |
| Maven Wrapper and springdoc | Consistent builds and discoverable API contracts |
| Gemini REST and Java HTTP client | One optional adapter for structured intent, voice, images and translation with explicit timeouts |
| React, TypeScript, Vite and React Router | Typed, responsive screens, nested navigation and route-level lazy loading |
| TanStack Query | Caching, mutation feedback and revalidation after a notification |
| React Hook Form and Zod | Client feedback on authentication inputs while the server remains authoritative |
| Bootstrap, Lucide, custom CSS, i18next and Recharts | Accessible controls, recognizable actions, responsive bilingual layout and real database charts |
| Papa Parse, html2canvas and jsPDF | Browser CSV review and receipt export with rendered Arabic glyphs |
| JUnit 5, Mockito, HTTP fixtures and Testcontainers | Fast domain checks plus real HTTP and database behavior |
| Vitest, Testing Library and Playwright | Component behavior and end-to-end workflows in Chromium |
| Compose, Nginx, Mailpit and Actions | A single browser origin, disposable test mail and repeatable build checks |

## Common questions

### Why allow a model to read an order?

Speech and informal corrections are difficult to cover with a small grammar. The model can propose structured lines. The server checks shape, quantity bounds, IDs and menu evidence. Parsing cannot write orders. The local parser covers common messages without a key and provides a recovery path.

### Can the model invent a pizza or change a price?

A proposed ID must belong to the available tenant catalog. New items require matching text evidence. Unrecognized or ambiguous requests need review. The provider contract excludes price fields. The cashier sees the draft and original text. These checks reduce errors but cannot establish the customer's exact intent.

### Why calculate on the backend?

Menu prices and tax settings can change after a draft. The server loads the latest values, applies variant price and extra fees, multiplies by quantity and computes discounted VAT. A mismatched expected total prevents confirmation. The accepted bill is stored with snapshots so later edits do not reprice history.

### How do restaurants stay separate?

The session carries the restaurant and member IDs. The filter checks the active membership each request. Queries select rows within that restaurant. Method checks protect management actions. Event subscribers are keyed by tenant. HTTP tests create distinct sessions and verify independent menus and orders.

### What if two staff members click at once?

A unique request UUID per restaurant identifies retries. The restaurant counter lock serializes number assignment. Versioned status and edit writes update only the state the caller saw. A conflicting action gets a refresh error. Lock contention is a trade-off worth monitoring at higher volume.

### What happens if the kitchen loses its connection?

The server sends a refresh event only after the transaction commits. A reconnect or ten-second poll reloads active tickets. The database supplies the current state, so the UI can recover after missed notifications.

### How would you scale the application?

Measure quote latency, menu bytes, event connections, database lock waits and queueing. Start with indexed queries, separate media storage, pagination and bounded provider concurrency. For multiple replicas use shared sessions and fan-out through a durable event mechanism. Split services only when ownership or workload justifies independent deployment.

### How would you evaluate real AI performance?

Create a consented, anonymized evaluation set with dialects, quantities, negative instructions, allergy language, ambiguity and corrections. Compare item accuracy, clarification quality, missed restrictions and cost. Require staff review, record unknown inputs only with permission and track the effect of each prompt or model change. The current synthetic tests do not measure real-world accuracy.
