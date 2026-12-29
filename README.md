# Fre Haymanot Sunday School

Backend overview and entry point for the project documentation. The backend is an Express 5 / TypeScript API with Prisma 7 and PostgreSQL. The companion mobile client is an Expo Router / React Native application in `../fre-haymanot`.

> **Implementation status:** Backend features described here are present in the source tree. Several frontend modules still use local demo data and are not connected to these APIs. See [Frontend, screens, and assets](documentation/06-frontend-and-assets.md) and [Known gaps and delivery checklist](documentation/08-known-gaps-and-roadmap.md).

## Documentation

Start with the [documentation index](documentation/README.md). It links to architecture, roles, data model, finance and duty rules, the API reference, frontend screens/assets, setup, and known gaps.

## Backend capabilities

- Authentication, student profiles, department administration, and department-scoped authorization.
- Course and Mezmur classes, course seasons, and student enrollments.
- QR and manual attendance, attendance permissions, reports, and ceremony eligibility.
- Mezmur catalog management, announcements, events, and a PDF library.
- Monthly finance obligations, payments, exemptions, and reports.
- Duty eligibility and assignments using attendance requirements and finance status.

The former 365-day Bible-reading workflow is not present in the current backend routes/schema or the current mobile screen inventory. Do not treat it as a supported feature.

## Requirements

- Node.js compatible with the project toolchain.
- pnpm (the package manifest pins pnpm 12.21.0).
- PostgreSQL.
- A configured `.env` file in this backend directory.

## Local setup

```powershell
cd frehaymanot-backend
pnpm install
```

Create `.env` locally with the required settings below. Do not commit secrets or copy production values into development.

```dotenv
PORT=4000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public
NODE_ENV=development
LOG_DIR=./logs
JWT_ACCESS_SECRET=replace-with-a-random-secret-of-at-least-32-characters
JWT_REFRESH_SECRET=replace-with-a-different-random-secret-of-at-least-32-characters
# Optional:
WEB_ORIGIN=http://localhost:8081
# Set both to the verified school location to enable QR attendance:
# SCHOOL_LATITUDE=<school-latitude>
# SCHOOL_LONGITUDE=<school-longitude>
```

Generate the Prisma client and check migration state before applying migrations to a database:

```powershell
pnpm exec prisma generate
pnpm exec prisma migrate status
```

For a disposable local database, apply committed migrations with `pnpm exec prisma migrate deploy`. Take a verified backup and follow the release procedure before applying migrations to a shared or production database. The repository does not currently declare a seed script.

Start the development server:

```powershell
pnpm dev
```

The default port is `4000`. Check `GET http://localhost:4000/api/v1/health`; a healthy response is `{"status":"ok","version":"v1"}`.

## Common commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Run the backend with `tsx watch`. |
| `pnpm build` | Generate Prisma client and compile TypeScript. |
| `pnpm start` | Run the compiled server from `dist`. |
| `pnpm test` | Run the Vitest suite once. |
| `pnpm exec tsc --noEmit --pretty false` | Type-check without emitting output. |
| `pnpm exec prisma migrate status` | Compare database state with committed migrations. |

Run tests against a dedicated test database and test secrets; never point test commands at production data.

## API base and authentication

All module APIs use `/api/v1`. The health check is `GET /api/v1/health`. Authenticated endpoints use the access-token mechanism implemented by the auth middleware; send the token as `Authorization: Bearer <access-token>`. Exact request bodies are validated by each module's Zod schema. See the [API reference](documentation/05-api-reference.md).

The mobile client currently has a mock sign-in and demo finance/duty/attendance flows. Setting `EXPO_PUBLIC_API_URL` alone does not switch all screens to the backend; integration gaps are listed in the frontend documentation.

## Important operational notes

- Secrets are read by the backend from `.env`; `DATABASE_URL` must use PostgreSQL.
- QR attendance requires both `SCHOOL_LATITUDE` and `SCHOOL_LONGITUDE`.
- Upload routes use Cloudinary-backed middleware; configure and test the storage integration before enabling uploads in a deployed environment.
- Published event and duty assignments attempt Expo push delivery. Push delivery should be treated as best-effort, not as a guaranteed notification channel.
- Calendar inputs and finance/duty rules use the Ethiopian calendar. See [Business rules](documentation/04-finance-and-duties.md).
- Apply migrations using the committed migration history; do not modify the database schema manually to bypass Prisma migrations.

