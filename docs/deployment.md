# Production deployment

The local development workflow in the root and backend READMEs remains unchanged. This
Compose deployment is separate and keeps PostgreSQL, the API, and uploaded files on
private container networking/storage. Only Caddy publishes a host port (`8080:80`).
This iteration serves plain HTTP without TLS. Restrict host port 8080 with the host
firewall to a trusted LAN or an already trusted Tailnet; do not expose it to the public
internet. This deployment does not configure Tailscale, TLS, or a CDN.

## Required configuration

Supply these variables through the deployment environment or an untracked root `.env`
file. Do not commit credentials or secrets. Compose deliberately has no credential
defaults:

```dotenv
POSTGRES_DB=athlyzer
POSTGRES_USER=athlyzer
POSTGRES_PASSWORD=<strong database password>
DATABASE_URL=postgresql://athlyzer:<URL-encoded-password>@db:5432/athlyzer
JWT_SECRET=<long random secret>
JWT_EXPIRES_IN=8h
```

`DATABASE_URL` must use `db` as the hostname and match the database/user/password
configured for the PostgreSQL service. URL-encode special characters in its password.
The API requires `JWT_SECRET` in production.

## First deployment

1. Start the database and explicitly apply the checked-in Prisma migrations:

   ```sh
   docker compose --profile deploy run --rm --build migrate
   ```

   This is a one-shot deployment step, not API startup behavior. It uses
   `backend/prisma/migrations/`, which is included in the backend image.
2. Provide the initial account values from the deployment secret store (or environment)
   and run the one-shot administrator bootstrap:

   ```sh
   BOOTSTRAP_ADMIN_NAME="Initial Administrator" \
   BOOTSTRAP_ADMIN_EMAIL="admin@example.org" \
   BOOTSTRAP_ADMIN_PASSWORD="<at least 12 characters from a secret store>" \
   docker compose --profile deploy run --rm --build bootstrap-admin
   ```

   PowerShell users can set the same three environment variables before running the
   Compose command. The command refuses to run outside production, requires every
   value, hashes the password with bcrypt, and creates a user only when no admin exists
   and the email is unused. It never updates or resets an existing account. Do not save
   the password in the Compose file, source control, or deployment logs.
3. Build and start the application:

   ```sh
   docker compose up -d --build
   ```

Subsequent releases should repeat the explicit migration step before replacing the API.
The bootstrap step is only for the initial administrator; it intentionally fails if an
admin already exists.

## Network and persistence

- PostgreSQL has no published host port and stores database files in `postgres-data`.
- The API listens internally on `api:3000`; Compose publishes no API port.
- Caddy and API share `web-api`; API and PostgreSQL share the separate internal
  `api-db` network. The web service has no membership in `api-db` and cannot reach
  PostgreSQL.
- Caddy has the fixed internal address `172.30.0.2`. The API trusts forwarded client
  addresses only from that exact proxy address; this value must stay aligned with
  `backend/src/common/trust-proxy.ts` and Compose. No hop-count or broad-subnet trust
  is configured. The existing global request rate limit remains unchanged.
- Caddy is the only host-published service and publishes `8080:80`.
- Player photos remain under `/uploads/` and are stored in the `uploads-data` volume.
  Back up this volume alongside PostgreSQL data.
- The frontend-owned Caddy configuration proxies both `/api` and `/uploads` to
  `api:3000` without stripping either path. The `web` build uses frontend-owned Docker
  deployment assets; this backend deployment change does not modify them.

PostgreSQL and uploads volumes are persistent, but persistence is not a backup policy.
Set up and test independent backups before production use.
