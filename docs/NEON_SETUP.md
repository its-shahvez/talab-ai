# Neon PostgreSQL for Talab AI

Use this guide only when you decide to host the portfolio. Keep the existing local database separate.

1. Open the [Neon Console](https://console.neon.tech). Sign in or create an account. Choose **Free**. Stop if the service asks for paid capacity or billing.
2. Click **New Project**. Name it `talab-portfolio`, select PostgreSQL 17 if offered, choose a region close to your intended Render region and click **Create project**. Use a dedicated project containing only synthetic examples.
3. Open the project dashboard and choose **Connect**. Select the new branch, database and its owner role. Turn **Connection pooling** off. The hostname must be the direct endpoint, without `-pooler`. A direct connection works with Flyway and the app's small connection pool.
4. Keep the connection details private. Put the role in `DB_USER` and its password in `DB_PASSWORD` in the Render dashboard. Use the password as displayed in the password field. Do not copy a URL-encoded password from a URI.
5. Build `DB_URL` from the direct host and database name. Replace both placeholders in the following template. Leave the query exactly as shown. Use a database name with letters, digits, underscores or hyphens.

```text
jdbc:postgresql://<direct-host>/<database>?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory
```

The production startup check accepts this template, including an optional port after the hostname. The JDBC driver uses Java's trusted certificate authorities and verifies the host. Keep credentials in separate fields. Never disable certificate validation to work around a connection error.

6. Follow [Render deployment](RENDER_DEPLOYMENT.md). On first startup Flyway creates the tables. The selected role needs schema creation and migration privileges. Do not load a local development dump.
7. In **SQL Editor** select the same branch and database. Check migration success without viewing application data.

```sql
select version, description, success from flyway_schema_history order by installed_rank;
```

Expect V1 through V3 to succeed on a fresh database. On a failure compare the host, role, database, SSL options and role permissions. Use the Neon console to rotate credentials and update Render together. Before any non-demo use, verify the current plan's storage and restore options and test a backup in isolation.

## Photo persistence

Saved product photos and logos are bounded JPEG data URLs in PostgreSQL (`menu_items.photo` and `restaurant_settings.logo`). The app recompresses them in the browser and validates the format, decoded dimensions and encoded length on the server. The 14 sample WebP files ship with the app. Original scans and audio are temporary inputs. No persistent disk or separate upload credential is required. Monitor database storage and transfer. For large menus, move photos to private object storage with tenant-scoped access before increasing upload limits.

See [Neon projects](https://neon.com/docs/manage/projects), [connecting applications](https://neon.com/docs/connect/connect-from-any-app), [connection choices](https://neon.com/docs/connect/choose-connection), [Java](https://neon.com/docs/guides/java) and [pgJDBC certificate validation](https://jdbc.postgresql.org/documentation/ssl/).
