# Contributing

Run the local stack and read [architecture](docs/ARCHITECTURE.md) and [testing](docs/TESTING.md). Keep changes small and feature-focused. Use a new Flyway migration for database changes. Include Arabic and English labels, keyboard navigation and screenshots for visual changes.

Add a failing regression test before fixing an order, tenant, price or workflow issue. Run Maven verify, Vitest, the production build and relevant Playwright tests. Use synthetic data only. Keep .env and local database files out of Git. Report security issues privately.
