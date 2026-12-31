# Render deployment guide

These are future steps. This repository does not create resources or deploy automatically. Use Free tiers only. Stop if a step requires billing, a domain purchase or a paid plan.

## Before creating a service

1. Prepare a PostgreSQL database with [Neon setup](NEON_SETUP.md).
2. For password reset delivery, use a Resend account with an existing domain that you control. Under **Domains** add the domain, apply the listed DNS records and verify it. Under **API Keys** create a sending-only key for that domain. Choose a sender under the verified domain. Keep the key private. If you cannot verify a sender on a free plan, keep the app local until email is available. See [domains](https://resend.com/docs/dashboard/domains/introduction) and [email API](https://resend.com/docs/api-reference/emails/send-email).
3. After source review and only when authorized, put the reviewed code on GitHub. Exclude local files, runtime data, traces and credentials. This guide assumes GitHub as the source.
4. Sign in to [Render](https://dashboard.render.com). Choose **New → Web Service**, connect GitHub and select the repository and reviewed branch.

## Service settings

| Field | Choice |
| --- | --- |
| Name | An available name such as `talab-portfolio` |
| Region | Close to the Neon database |
| Language or runtime | Docker |
| Root directory | Leave empty for repository root |
| Dockerfile path | `./Dockerfile` |
| Docker build context | Repository root `.` |
| Docker command | Leave empty to use the image entrypoint |
| Instance type | Free, one instance |
| Health check path | `/actuator/health` |
| Auto-deploy | Off during review |

Use the **root Dockerfile**. The other Dockerfiles belong to the local Compose stack. The root image runs npm ci and Vite, packages the assets with Maven, and runs one Java 21 process as a non-root user. The heap is capped at 240 MiB, direct memory at 32 MiB and Hikari at four database connections. Actual peak memory needs monitoring, especially during concurrent photo processing.

5. Open **Environment** and add every required setting from [Production environment](PRODUCTION_ENV.md). Use the assigned HTTPS origin as APP_URL. If the final hostname is shown only after creation, use your expected service URL initially, then correct it and redeploy before testing. Leave PORT to Render. Keep AI_ENABLED and DEMO_AI_ENABLED false for the first startup.
6. Confirm the Free instance and check current quotas and spending controls. Only when ready to publish, choose **Create Web Service** or **Deploy Web Service**. Render builds the image. Check startup for successful Flyway migrations and a healthy web service. Do not paste credentials into logs or support requests.
7. Open the HTTPS origin and `/actuator/health`. Expect HTTP 200 and UP. Refresh `/demo` and `/app/new`. Run the [launch checks](LAUNCH_CHECKLIST.md). Check password reset delivery to an authorized test inbox. If using a custom domain later, update APP_URL first.

## Operating limits

Render Free can sleep after 15 minutes without incoming traffic. The host handles the initial cold page load. Once loaded, the UI shows startup guidance and retries only reads on 502, 503 or 504. Recheck order history before repeating a failed confirmation. In-memory sessions and event streams end on restart. Sign in again or start a fresh demo. The kitchen reconnects via EventSource and polls every ten seconds. Keep SSE buffering off and idle timeouts above 60 seconds if adding a proxy. Never rely on local disk for durable data. A free service is suitable for portfolio evaluation, with no uptime commitment.

Check rate limits under the actual Render proxy before advertising the URL. The app uses the direct peer address, which may be shared. For rollback, retain the previous deploy and a tested database backup. Only revert the application if the schema is compatible. Otherwise restore into an isolated database before switching over.

Official references include [web services and PORT](https://render.com/docs/web-services), [Docker](https://render.com/docs/docker), [environment settings](https://render.com/docs/configure-environment-variables), [health checks](https://render.com/docs/health-checks) and [Free limits](https://render.com/docs/free).
