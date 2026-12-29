# 7. Setup, Testing, and Operations

## Development setup

See the [backend README](../README.md) for environment-variable names and commands. The backend and Expo client are separate projects and must be installed/started independently.

### Backend

1. Install the pinned package manager and dependencies with `pnpm install`.
2. Create a local backend `.env` with PostgreSQL connection URL and distinct JWT secrets (at least 32 characters each).
3. Generate Prisma Client: `pnpm exec prisma generate`.
4. Check migration state: `pnpm exec prisma migrate status`.
5. Use a disposable development database; apply committed migrations with `pnpm exec prisma migrate deploy`.
6. Start `pnpm dev` and confirm `/api/v1/health`.

### Mobile client

1. Install dependencies in `fre-haymanot`.
2. Set `EXPO_PUBLIC_API_URL` to the backend origin plus `/api/v1` for API development.
3. Start with `pnpm start`, or use the project scripts `pnpm android`, `pnpm ios`, or `pnpm web`.
4. Remember that setting the URL does not disable the current demo login, finance/duty stores, static library, attendance mock, or hard-coded Mezmur mock mode.

## Environment settings

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP port; defaults to 4000 |
| `DATABASE_URL` | Yes | PostgreSQL URL |
| `NODE_ENV` | No | `development`, `production`, or `test`; defaults to development |
| `LOG_DIR` | No | Log directory; defaults to `./logs` |
| `JWT_ACCESS_SECRET` | Yes | Access-token signing secret, minimum 32 characters |
| `JWT_REFRESH_SECRET` | Yes | Refresh-token signing secret, minimum 32 characters |
| `WEB_ORIGIN` | No | Optional web origin configuration |
| `SCHOOL_LATITUDE` | Needed for QR | School latitude |
| `SCHOOL_LONGITUDE` | Needed for QR | School longitude |
| `EXPO_PUBLIC_API_URL` | Client optional | Mobile client API base; expects `/api/v1` in the configured value |

Do not place real credentials in documentation, source control, screenshots, or issue reports.

## Validation and release checks

### Backend checks

```powershell
pnpm test
pnpm exec tsc --noEmit --pretty false
pnpm build
```

Use targeted Vitest selectors for a small change, then run the full suite before a release. Attendance ownership regressions should cover Course → Education and Mezmur → Members. Finance/duty changes should cover payment allocation, exemption, settled-balance gate, and assignment-time recheck.

### Client checks

```powershell
pnpm lint
```

Also verify Expo bundling for Android and at least one real UI flow on device/emulator. In particular, verify asset requires, camera/location permissions, and API origin reachability on a device (localhost from a phone is not the host machine).

### Release readiness

- [ ] Review schema and migration diff.
- [ ] Back up target database; inspect `prisma migrate status`; apply migrations using the controlled release workflow.
- [ ] Set unique production JWT secrets and database credentials in the deployment secret manager.
- [ ] Configure HTTPS, API origin, logs, Cloudinary/upload credentials, and school coordinates.
- [ ] Test authorization with a student, department STAFF, department ADMIN, and super admin.
- [ ] Test finance late-fee boundaries and exemptions against Ethiopian dates.
- [ ] Test duty eligibility and assignment-time finance recheck.
- [ ] Verify push behavior and user notification permissions; retain an in-app status path because push is not guaranteed.
- [ ] Verify recovery/backup/restore and operational log retention.
- [ ] Complete frontend live integration and remove demo-only shortcuts before production.

## Time zone, logging, and external services

- Business dates use Ethiopian calendar conversion. Confirm the host/runtime time configuration and test boundaries around midnight in Africa/Addis_Ababa.
- Backend logs use the configured log directory. Protect logs and avoid logging passwords, tokens, or personal information.
- Cloudinary/media and Expo push are external dependencies. Use test credentials during development; test failed uploads and unavailable push service without treating failed delivery as a successful user notification.
- S3 packages are present in dependencies; verify actual storage configuration and use before documenting a production storage guarantee.

## Migration caution

The repository contains migrations through the monthly-exemption/payment-duty-gate change. Whether a given database has applied them is environment-specific and was not established by this documentation. Check migration status for each environment; do not assume local schema and deployed schema are identical.

