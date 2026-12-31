# Database

PostgreSQL 17 is the tested target. See [the baseline migration](../backend/src/main/resources/db/migration/V1__restaurant.sql). Add a new numbered SQL migration for each change. Never edit a migration already applied to a shared environment.

```mermaid
erDiagram
  restaurants ||--|| restaurant_settings : configures
  restaurants ||--o| demo_sessions : expires
  restaurants ||--o{ restaurant_memberships : authorizes
  users ||--o| restaurant_memberships : joins
  users ||--o{ invitations : recovers
  restaurants ||--o{ menu_categories : groups
  menu_categories ||--o{ menu_items : contains
  menu_items ||--o{ menu_item_aliases : matches
  menu_items ||--o{ menu_variants : sizes
  menu_items ||--o{ modifiers : offers
  restaurants ||--o{ orders : receives
  orders ||--|{ order_items : contains
  order_items ||--o{ order_item_modifiers : adds
  orders ||--|{ order_status_history : records
  orders ||--o{ order_revisions : preserves
  restaurants ||--o{ ai_usage : meters
  restaurants ||--o{ translations : caches
  restaurants ||--o{ audit_logs : audits
```

Memberships currently allow one restaurant per user. Demo principals have no password or persistent user record. The invitations table stores reset token digests. Employees are created directly by the owner.

Order numbers and confirmation request UUIDs are unique per restaurant. A JSONB snapshot contains customer instructions, English and Arabic item labels, chosen options, unit prices, tax mode, restaurant name and totals. The receipt loads the current restaurant logo. Relational item rows enable reporting without parsing JSON. Archive removes products from active reads while existing tickets keep their snapshots.

A size price replaces the base price. Each distinct add-on adds to the unit amount. Multiply by quantity, sum lines and subtract a flat SAR discount. With exclusive VAT, tax equals the discounted amount times the rate divided by 100. With inclusive VAT, divide the same numerator by 100 plus the rate. Round tax once using HALF_UP to two decimal places. Tax settings are operator configuration.

Only non-cancelled orders contribute sales. The hourly chart groups confirmed orders by creation time. Average preparation measures creation to READY. Stored timestamps use timestamptz. Date ranges are inclusive Riyadh calendar days, implemented as a half-open timestamp range.

[Migration V3](../backend/src/main/resources/db/migration/V3__provider_budgets.sql) adds calls to demo_sessions. A provider_budget row per Riyadh day holds global and demo counters independently of tenant cleanup. The assisted_drafts table temporarily records the tenant, actor and draft identifier after a successful model parse. Order confirmation consumes that record. No input or output text is stored in these counters.

The scheduled sweep runs every five minutes. It removes expired demos, expired recovery links and older closed orders and audit rows. Owner deletion changes historical analytics. Daily usage counters and cached labels have separate lifetimes. The owner can clear translations with closed history. Account closure and backup lifecycle are operator responsibilities.
