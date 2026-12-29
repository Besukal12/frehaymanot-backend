# 3. Domain and Data Model

The Prisma schema in `prisma/schema.prisma` is the persistence contract. This is a conceptual overview, not a replacement for its field-level definitions.

## Core entities

| Domain | Main records | Purpose |
| --- | --- | --- |
| Identity and access | `User`, department assignment, refresh-token/session data | Login identity, account state, role ownership, push token |
| Student | `Student` | Personal/student details, membership status, relationship to user |
| Learning structure | `Class`, `CourseSeason`, `ClassEnrollment` | Course/Mezmur class type, course term, student enrollment history/status |
| Attendance | `LearningSession`, `AttendanceRecord`, `StudentPermission` | Planned/open/finalized sessions, per-student marks, excusal/late permissions |
| Mezmur catalog | `MezmurCategory`, `MezmurSubCategory`, `Mezmur` | Organized song content, lyrics, publication state, optional image fields |
| Library | `LibraryCategory`, `LibraryItem` | Categorized downloadable PDF material and optional grade association |
| Announcements | `Announcement`, announcement image records, audience/class targeting | Draft/publication/archive lifecycle and media |
| Events | `Event` | Event schedule, visibility range, location, lifecycle |
| Finance | `MonthlyObligation`, `MonthlyPaymentExemption`, `Payment`, `PaymentAllocation` | Monthly debt, approved waivers, receipts, allocation of receipts to obligations |
| Duties | `Duty`, `DutyEligibilityDecision`, `DutyAssignment`, `DutyMezmurAssignment` | Duty rules, eligibility snapshots, student assignments and optional songs |
| Audit | `AuditLog` | Important administrative actions and metadata |

## Relationship sketch

```mermaid
erDiagram
    USER ||--o| STUDENT : has
    USER ||--o| DEPARTMENT_ASSIGNMENT : assigned
    STUDENT ||--o{ CLASS_ENROLLMENT : enrolls
    CLASS ||--o{ CLASS_ENROLLMENT : contains
    CLASS ||--o{ LEARNING_SESSION : schedules
    LEARNING_SESSION ||--o{ ATTENDANCE_RECORD : records
    STUDENT ||--o{ ATTENDANCE_RECORD : receives
    STUDENT ||--o{ MONTHLY_OBLIGATION : owes
    PAYMENT ||--o{ PAYMENT_ALLOCATION : allocates
    MONTHLY_OBLIGATION ||--o{ PAYMENT_ALLOCATION : receives
    DUTY ||--o{ DUTY_ELIGIBILITY_DECISION : evaluates
    STUDENT ||--o{ DUTY_ELIGIBILITY_DECISION : evaluated
    DUTY ||--o{ DUTY_ASSIGNMENT : assigns
    STUDENT ||--o{ DUTY_ASSIGNMENT : serves
    MEZMUR_CATEGORY ||--o{ MEZMUR_SUBCATEGORY : groups
    MEZMUR_SUBCATEGORY ||--o{ MEZMUR : contains
```

Names in the diagram are conceptual labels; use the exact Prisma models/enums in code for generated-client work.

## Important data concepts

### Status fields

- Accounts can be active/inactive; students also have a membership status.
- Course/Mezmur enrollments have an enrollment status and effective start/end dates.
- Attendance sessions have lifecycle status; duty eligibility counts only finalized sessions.
- Mezmur, library, announcements, and events use draft/published/archive lifecycle states where defined.
- Obligations and payments use separate status fields. A payment status does not replace the per-month allocation ledger.
- Duty status and duty-assignment status are separate: a duty can be assigned while each student's assignment can later be completed or cancelled.

### Enrollment history

Course enrollments associate a student, Course class, course season, and attendance number. Mezmur enrollments associate a student, Mezmur class, and attendance number. Enrollment actions support ending or transferring a student; effective dates preserve history rather than simply changing a current class field.

### Attendance records

Each record ties a student to a learning session and has a status and recording method. QR submission is student initiated. Staff can record/correct attendance. Finalization creates a record for each enrolled student missing one: a matching one-session absence permission makes that mark `EXCUSED`; otherwise it becomes `ABSENT`.

### Finance ledger

`PaymentAllocation` links a payment to a monthly obligation. This permits one payment to settle multiple oldest outstanding months and one obligation to be settled by multiple payments. An exemption is also a separate record with reason and approver, not merely an unexplained zero amount.

### Duty decision snapshots

Eligibility decisions preserve counts for Course and Mezmur attendance, payment eligibility, unpaid obligation count, and administrative exclusion details. Treat a decision as a calculation snapshot: recalculate after source data changes and rely on the assignment-time server recheck for final enforcement.

## Ethiopian date representation

General calendar utilities represent Ethiopian months 1–13, including Pagume. Monthly finance obligations intentionally accept 1–12 only. When storing Gregorian `DateTime` values, business/API inputs may additionally carry Ethiopian year/month/day fields so the intended school-calendar date can be reported consistently.

## Schema changes

Prisma migrations are under `prisma/migrations/`. Create and review schema migrations with the project's Prisma workflow, include migration files in the same change as schema/code updates, and check status against the target database before deploying. Do not infer production migration state from the local migration directory.

