# 1. Overview and Architecture

## Product purpose

Fre Haymanot is a Sunday-school administration and student mobile application. The current backend supports student/member administration, Course and Mezmur classes, attendance, finance, duty assignment, events, announcements, Mezmur content, and a digital library.

The legacy 365-day Bible-reading workflow is removed from the current implementation: there is no corresponding backend module/API or current mobile route. The library and Mezmur catalog are distinct features and should not be described as that old workflow.

## Current technology

| Area | Technology |
| --- | --- |
| API | Node.js, Express 5, TypeScript, Zod validation |
| Persistence | PostgreSQL through Prisma 7 and the Prisma PostgreSQL adapter |
| Mobile client | Expo SDK 58, React Native 0.88, Expo Router |
| Client state/data | Zustand and TanStack Query are installed; several current screen data sources remain local demos |
| Media | Cloudinary upload middleware is used for uploaded content; S3 SDK dependencies are also present |
| Notifications | Expo push service is called for event publication and duty assignment |
| Calendar | Ethiopian-calendar conversion helpers; school timezone assumptions use Africa/Addis_Ababa |

## System context

```mermaid
flowchart LR
    Student[Student mobile app]
    Staff[Department staff/admin]
    API[Express API /api/v1]
    Auth[Auth and authorization middleware]
    Modules[Domain modules]
    DB[(PostgreSQL)]
    Media[Cloudinary media storage]
    Push[Expo push service]

    Student --> API
    Staff --> API
    API --> Auth
    Auth --> Modules
    Modules --> DB
    Modules --> Media
    Modules -. notification attempt .-> Push
```

The diagram represents the backend integration boundary. It does **not** mean every current mobile screen calls the API: see [frontend status](06-frontend-and-assets.md).

## Backend module map

`src/app.ts` mounts the following module prefixes:

| Module | Base path | Main responsibility |
| --- | --- | --- |
| Authentication | `/api/v1/auth` | Registration, login, refresh/logout, user identity, password and student profile |
| Departments | `/api/v1/departments` | Department and department-admin/staff management |
| Students | `/api/v1/students` | Student directory, member approval, student record access |
| Classes/seasons | `/api/v1` | Course and Mezmur classes, seasons, enrollments |
| Mezmur | `/api/v1/mezmurs` | Categories, subcategories, song/lyrics content |
| Library | `/api/v1/library` | Library categories, PDF items, downloads |
| Announcements | `/api/v1/announcements` | Audience-targeted announcement lifecycle and images |
| Attendance | `/api/v1/attendance` | Sessions, QR/manual attendance, permissions, reports |
| Duties | `/api/v1/duties` | Eligibility, exclusions, assignment lifecycle, student duty list |
| Events | `/api/v1/events` | Event lifecycle and visibility window |
| Finance | `/api/v1/finance` | Obligations, payment records/allocations, exemptions, reports |

The complete method/path inventory and role requirements are in [API reference](05-api-reference.md).

## Main operational flows

### Student onboarding

```mermaid
sequenceDiagram
    participant S as Student
    participant A as Auth API
    participant M as Members staff
    participant D as Database
    S->>A: Register account
    A->>D: Create user/account
    S->>A: Submit student profile
    A->>D: Save student profile
    M->>D: Review membership status
    M->>D: Approve or update membership
```

Account registration and member approval are separate. Membership approval is managed through the Members department; finance obligation generation also filters to approved, active students with an active enrollment.

### Duty selection

```mermaid
flowchart TD
    Create[Members staff creates duty]
    Rules[Configure Course and/or Mezmur classes, date ranges, minimums]
    Calc[Calculate eligibility]
    Attend[Count finalized attendance records]
    Finance[Check unsettled monthly obligations]
    Review[Members reviews candidates and exclusions]
    Assign[Assign eligible students and optional published Mezmurs]
    Notify[Attempt Expo push notification]

    Create --> Rules --> Calc
    Calc --> Attend
    Calc --> Finance
    Attend --> Review
    Finance --> Review
    Review --> Assign --> Notify
```

### Event publishing

Events have event start/end times and a separate visibility start/end window. Events department staff create and publish them; the authenticated event list returns published events whose visibility window includes the current server time. Publishing attempts an Expo push to active users with registered push tokens.

## Calendar and money conventions

- Ethiopian calendar is used for duty dates, attendance ranges, and monthly obligations. Pagume is represented as month 13 by general calendar utilities.
- Monthly obligation APIs accept months 1–12. Pagume is included with Nehase/month 12 rather than creating a separate monthly obligation.
- Money is represented with decimal values; the currency convention used by current finance screens/rules is Ethiopian birr (ETB).
- Calendar dates are converted in backend helpers; the applicable business rules are documented in [Finance and duty rules](04-finance-and-duties.md).

## Architecture boundaries and cautions

- The backend is the source of truth for persisted roles, membership, attendance, payments, and duty decisions.
- UI-side role checks are not authorization controls. Every protected operation must continue to be checked by the backend.
- The app is not yet a single fully integrated product flow: current login and several feature screens are demo implementations.
- Push delivery and uploaded media depend on external service configuration and should be independently verified before release.

