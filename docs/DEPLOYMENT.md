# Deployment guide

## Local deployment with Docker Compose

Use a Linux container engine with Compose. The stack publishes only loopback ports. Stop any existing local Talab processes first. A Docker CLI alone cannot start containers.

```powershell
.\scripts\compose.ps1
```

The helper creates a random DB_PASSWORD if .env does not exist. With a configured .env, run `docker compose up --build`. PostgreSQL uses a persistent named volume. Mailpit captures reset mail at [localhost:8025](http://localhost:8025). Check `docker compose ps` and the backend health endpoint. Use `docker compose down` to stop the stack and preserve data. Changing DB_PASSWORD in a file does not rotate the password of an existing PostgreSQL volume.

## Production

Follow [Render](RENDER_DEPLOYMENT.md), [Neon](NEON_SETUP.md) and [environment](PRODUCTION_ENV.md) instructions. The root Dockerfile is the single-origin artifact. The local Compose stack uses a private non-TLS database and Mailpit. Production startup explicitly requires a verified TLS JDBC connection, HTTPS origin and delivery provider.

## Restarting this Windows workspace

The native stack uses PostgreSQL on 127.0.0.1:55432. It is independent of Compose. Use `powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1` from the project directory. Stop the script with Ctrl+C. To stop the native PostgreSQL process after closing the application, run `.\scripts\stop-db.ps1`. Retain .local/data and .local/pgpw together. The script starts a private demo database for development. It does not install services globally.
