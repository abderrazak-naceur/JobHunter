# JobHunter — Oracle Cloud Always Free deployment

This folder prepares a self-managed deployment for the JobHunter repository. It does not provision cloud resources, change Render, or move production traffic.

## Target architecture

- Cloudflare Pages: React/Vite frontend built from `src/frontend`.
- Oracle Cloud Infrastructure (OCI): one Ubuntu ARM64 VM using `VM.Standard.A1.Flex`.
- Docker Compose on the VM: ASP.NET Core 10 API, PostgreSQL, and Caddy reverse proxy.
- PostgreSQL is private to the Docker network; only Caddy publishes ports 80/443.
- GitHub Actions can build/test the application. A deployment workflow should be enabled only after the VM, SSH access, and secrets are configured.

## Always Free limits and region selection

The current OCI Always Free allowance for Ampere A1 is a total of 2 OCPUs and 12 GB RAM, plus 200 GB total Block Volume storage in the tenancy's home region. Create only resources explicitly marked **Always Free Eligible** in the OCI Console.

Compute must be provisioned in the tenancy's **Home Region**. This cannot be inferred from the user's physical location and should be checked in the OCI Console before creating anything. During account creation, the home region is selected; after account creation, verify it in the Console's region selector/account details.

Region procedure:
1. Sign in to OCI Console.
2. Read the selected Home Region from the region selector/account details.
3. Do not create a VM in another region expecting it to qualify for Always Free.
4. In that Home Region, open Compute > Instances > Create instance.
5. Select an Ubuntu ARM64 image and shape `VM.Standard.A1.Flex`.
6. Set 2 OCPUs and 12 GB memory only if the console shows the **Always Free Eligible** label and the quota is available.
7. Review the estimate and resource labels before clicking Create. If any line shows a paid resource or charge, stop.
8. If the console reports insufficient host capacity, do not upgrade to Pay As You Go just to get capacity. Retry later or use another availability domain in the same Home Region if offered.

Oracle may reclaim Always Free compute instances that meet its documented inactivity criteria over a 7-day period. Always Free has no production SLA. It is therefore not a contractual uptime guarantee.

## Repository compatibility notes

- The API targets .NET 10 and uses Npgsql / EF Core.
- The existing root Dockerfile builds the API from the repository root. Docker's multi-platform .NET base images support ARM64, but the ARM64 image build and runtime must be tested before production use.
- The API runs EF Core migrations on startup by default. Keep a single API replica during initial deployment and migration.
- The API exposes `/health` and `/health/ready`; the latter checks database readiness.
- The frontend build command is `npm ci && npm run build`, with output in `src/frontend/dist`.

## Initial VM preparation

Install Docker Engine and the Docker Compose plugin from the official Ubuntu Docker repository. Configure the OCI network security list / NSG and Ubuntu firewall to allow:
- TCP 22 only from the administrator's trusted IP range (or use OCI Bastion).
- TCP 80 and 443 from the internet.
Do not open TCP 5432 or 10000 to the public internet.

Copy this directory to the VM, then:
1. Copy `.env.example` to `.env`.
2. Fill every value with unique secrets. Do not commit `.env`.
3. Set `POSTGRES_MAJOR_VERSION` to the exact major version used by the source database for the migration.
4. Set `FRONTEND_DOMAIN` to the actual Cloudflare Pages hostname.
5. Set `API_DOMAIN` to a DNS name pointing to the VM public IP. For initial Caddy certificate issuance, use a DNS-only record (not proxied) until HTTPS is confirmed.
6. Build and start with `docker compose up -d --build`.
7. Check `docker compose ps`, `docker compose logs --tail=200 api`, and `https://API_DOMAIN/health/ready`.

## Database migration — copy only, no cutover

The source database has not yet been identified. The Render workspace checked for this project currently has no PostgreSQL instance, so do not assume Render is the source. Identify the actual provider and PostgreSQL major version first.

Safe migration sequence:
1. Identify the source provider, database name, PostgreSQL major version, approximate size, extensions, and permitted connection method. Never paste credentials into GitHub or chat.
2. Take a provider-side backup or a `pg_dump -Fc` backup from the source. Keep the source database online and unchanged.
3. Restore into the new PostgreSQL instance using a temporary restore target or a separate database name. Do not overwrite an existing target database.
4. Validate schema, row counts, sequences, extensions, indexes, and application read/write tests.
5. Keep the original source as the rollback copy. Do not change production connection strings until the user explicitly approves cutover.
6. For final cutover, schedule a short write freeze, take a final dump, restore the delta/final dump, verify, then update the API connection string. Keep the original source intact until the new deployment is proven stable.

Use matching PostgreSQL major versions for the initial migration unless a tested upgrade procedure is deliberately chosen. Do not assume a dump/restore is safe until the source version and extensions are known.

## Frontend deployment on Cloudflare Pages

Create a Pages project connected to this repository:
- Production branch: `main` after the infrastructure branch is reviewed and merged.
- Root directory: `src/frontend`.
- Build command: `npm ci && npm run build`.
- Build output directory: `dist`.
- Set the frontend API base URL using the environment variable name already consumed by the frontend code. Verify that name in the source before configuring Pages.
- Configure SPA fallback/rewrite to `/index.html` if the framework configuration does not already provide it.

## Rollback and safety boundaries

- This preparation does not create or modify OCI resources.
- Do not approve or apply the existing Render Blueprint for this migration.
- Do not modify, suspend, or delete any JSO Render service.
- Do not delete or overwrite the source database.
- Do not add a paid OCI resource, paid IP/load balancer, NAT gateway, or upgrade the tenancy to Pay As You Go without explicit user approval.
- Before any provisioning action, inspect the OCI Console estimate and confirm every resource is Always Free Eligible.
