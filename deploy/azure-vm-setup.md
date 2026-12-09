# Azure VM + Blob Storage Deployment Guide (Zero Vendor Lock-in)

1. Provision an Ubuntu LTS Azure VM (B2s or similar) with Docker & Docker Compose installed.
2. Copy `.env.example` to `.env` and configure:
   - `DATABASE_URL` pointing to the PostgreSQL container (or Azure Database for PostgreSQL).
   - `AZURE_STORAGE_CONNECTION_STRING` pointing to your Azure Blob Storage account (or keep Azurite container for self-hosted zero-cost storage).
   - `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` set to your VM's domain/IP.
3. Run the full containerized stack:
   ```bash
   docker compose --profile full up -d --build
   docker compose exec web npx tsx src/db/migrate.ts
   docker compose exec web npx tsx src/db/seed.ts
   ```
4. Configure Nginx/Caddy as reverse proxy on port 80/443 forwarding to `127.0.0.1:3005`.
5. GitHub Actions CI/CD (`.github/workflows/ci.yml`) automatically runs TypeScript checks, unit tests, Next.js production build, and Docker image verification on every push.
