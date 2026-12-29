# Project Documentation

This is the maintained documentation set for the Fre Haymanot Sunday School app. It is written from the current source code and is suitable as a source for a project report or presentation.

## Contents

1. [Overview and architecture](01-overview-and-architecture.md)
2. [Roles and permissions](02-roles-and-permissions.md)
3. [Domain and data model](03-domain-and-data-model.md)
4. [Finance and duty rules](04-finance-and-duties.md)
5. [API reference](05-api-reference.md)
6. [Frontend, screens, and assets](06-frontend-and-assets.md)
7. [Setup, testing, and operations](07-setup-testing-and-operations.md)
8. [Known gaps and roadmap](08-known-gaps-and-roadmap.md)

## Source-of-truth and status labels

- **Implemented** means the backend route/service/schema exists in the checked source tree.
- **Demo-only** means the mobile UI uses local mock data or local state; it does not persist through the backend.
- **Gap / decision needed** means the behavior is absent, incomplete, or requires an explicit product decision.
- API names, enums, and access boundaries should be checked against the backend when code changes. This documentation is not a replacement for generated OpenAPI documentation; none is currently configured in the project.

## Project layout

- `../src/`, `../prisma/`, and `../test/`: backend source, schema/migrations, and tests.
- `../../fre-haymanot/src/`: Expo Router client, components, features, and local demo APIs.
- `../../fre-haymanot/assets/bible-word-assets/`: existing image assets; not application screenshots.

The backend and frontend are separate project directories. Confirm each directory's repository status and release process independently.

