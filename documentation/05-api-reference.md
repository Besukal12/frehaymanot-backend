# 5. API Reference

Base path: `/api/v1`. All routes below are mounted by `src/app.ts`. Protected routes require a valid authenticated user; department access is enforced by server middleware. Use `Authorization: Bearer <access-token>` where applicable. Request bodies are validated by module schemas unless noted.

> This is a route and behavior reference, not a generated OpenAPI contract. Confirm exact response fields from controllers/schemas before integrating a new client.

## Shared conventions

- JSON request/response by default; uploads use multipart form data.
- Paginated list responses generally include `items` and `pagination` fields.
- Ethiopian date objects use `{ "year": number, "month": number, "day": number }`. General date schemas allow month 13 where appropriate; monthly finance endpoints restrict month to 1–12.
- Zod validation reports invalid input through the backend error mechanism.
- Health check is unauthenticated: `GET /api/v1/health` → `{"status":"ok","version":"v1"}`.

## Authentication — `/auth`

| Method and path | Access | Purpose / key input |
| --- | --- | --- |
| `POST /auth/register` | Public | Create account; username, phone, gender, password |
| `POST /auth/login` | Public | Authenticate with username/password |
| `POST /auth/refresh` | Refresh flow | Refresh access credentials |
| `POST /auth/logout` | Refresh flow | End refresh session |
| `POST /auth/change-password` | Authenticated | Current and new password |
| `GET /auth/me` | Authenticated | Current account/profile |
| `POST /auth/me/profile` | Authenticated | Create student profile; full name, DOB, location, current status and conditional guardian/previous-school fields |

Registration and profile creation are separate. Profiles for minors require a guardian phone; previous school name/evidence is conditional on previous-school attendance.

## Departments — `/departments`

All routes require authentication. Department creation and department-admin operations are super-admin only. Staff operations are available to super admin or the relevant department ADMIN, with route-specific staff checks.

| Method and path | Purpose |
| --- | --- |
| `GET /departments` | List departments |
| `POST /departments` | Create department (super admin) |
| `PATCH /departments/:id` | Update department (super admin) |
| `POST /departments/admins` | Add department admin (super admin) |
| `GET /departments/admins` | List admins (super admin) |
| `GET /departments/admins/:userId` | Admin details (super admin) |
| `PATCH /departments/admins/:userId` | Update admin (super admin) |
| `DELETE /departments/admins/:userId` | Remove admin (super admin) |
| `POST /departments/staff` | Add staff (super admin/relevant department admin) |
| `GET /departments/staff` | List staff (super admin/relevant department admin) |
| `GET /departments/staff/:userId` | Staff details (authorized department member) |
| `PATCH /departments/staff/:userId` | Update staff (super admin/relevant department admin) |
| `PATCH /departments/staff/:userId/promote` | Promote staff to admin (super admin) |
| `DELETE /departments/staff/:userId` | Remove staff (super admin/relevant department admin) |

## Students — `/students`

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /students` | Members ADMIN/STAFF or super admin | List student directory |
| `GET /students/:studentId` | Student owner, Members department, or super admin | Student detail |
| `PATCH /students/:studentId` | Student owner, Members department, or super admin | Update permitted student details/address |
| `PATCH /students/:studentId/membership` | Members ADMIN/STAFF or super admin | Update membership status |

## Classes, seasons, enrollments — mounted at `/api/v1`

Education ADMIN/STAFF or super admin owns Course classes, Course seasons, Course enrollments. Members ADMIN/STAFF or super admin owns Mezmur classes and student Mezmur enrollments.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /classes/course` | Education | List Course classes |
| `POST /classes/course` | Education | Create Course class |
| `GET /classes/course/:classId` | Education | Course class detail |
| `PATCH /classes/course/:classId` | Education | Update Course class |
| `GET /classes/mezmur` | Members | List Mezmur classes |
| `POST /classes/mezmur` | Members | Create Mezmur class |
| `GET /classes/mezmur/:classId` | Members | Mezmur class detail |
| `PATCH /classes/mezmur/:classId` | Members | Update Mezmur class |
| `GET /course-seasons` | Education | List Course seasons |
| `POST /course-seasons` | Education | Create season |
| `GET /course-seasons/:seasonId` | Education | Season detail |
| `PATCH /course-seasons/:seasonId` | Education | Update season |
| `GET /students/:studentId/course-enrollments` | Education | List Course enrollment history |
| `POST /students/:studentId/course-enrollments` | Education | Enroll student in a Course class/season |
| `PATCH /course-enrollments/:enrollmentId` | Education | End or transfer Course enrollment |
| `GET /students/:studentId/mezmur-enrollments` | Members | List Mezmur enrollment history |
| `POST /students/:studentId/mezmur-enrollments` | Members | Enroll student in Mezmur class |
| `PATCH /mezmur-enrollments/:enrollmentId` | Members | End or transfer Mezmur enrollment |

Class types are `COURSE` and `MEZMUR`. Mezmur classes use configured age bands 4–7, 8–10, 11–14, 15–17, and 18+. Course class grades are 1–12.

## Mezmur catalog — `/mezmurs`

| Method and path | Access | Purpose / key query |
| --- | --- | --- |
| `GET /mezmurs/categories` | Public (no auth middleware) | List categories |
| `POST /mezmurs/categories` | Mezmur ADMIN/STAFF or super admin | Create category |
| `PATCH /mezmurs/categories/:id` | Mezmur ADMIN/STAFF or super admin | Update category |
| `DELETE /mezmurs/categories/:id` | Mezmur ADMIN or super admin | Delete category |
| `POST /mezmurs/subcategories` | Mezmur ADMIN/STAFF or super admin | Create subcategory |
| `PATCH /mezmurs/subcategories/:id` | Mezmur ADMIN/STAFF or super admin | Update subcategory |
| `DELETE /mezmurs/subcategories/:id` | Mezmur ADMIN or super admin | Delete subcategory |
| `GET /mezmurs` | Public (no auth middleware) | List songs; supports category/status/search/page/limit |
| `GET /mezmurs/:id` | Public (no auth middleware) | Song detail including lyrics |
| `POST /mezmurs` | Mezmur ADMIN/STAFF or super admin | Create song with subcategory ID, title, lyrics, optional status |
| `PATCH /mezmurs/:id` | Mezmur ADMIN/STAFF or super admin | Update song |
| `DELETE /mezmurs/:id` | Mezmur ADMIN or super admin | Delete song |

Content status values are `DRAFT`, `PUBLISHED`, and `ARCHIVED`. Verify public-list filtering and exact response shape in the controller when integrating.

## Library — `/library`

Read routes require authentication. Education ADMIN/STAFF or super admin manages categories/items; Education ADMIN or super admin deletes items.

| Method and path | Purpose |
| --- | --- |
| `GET /library/categories` | List categories |
| `POST /library/categories` | Create category |
| `PATCH /library/categories/:id` | Update category |
| `GET /library/items` | List/filter items |
| `GET /library/items/:id` | Item details |
| `GET /library/items/:id/download` | Download/redirect to PDF |
| `POST /library/items` | Create item; multipart PDF field, max 10 MB |
| `PATCH /library/items/:id` | Update item; optional replacement PDF, max 10 MB |
| `DELETE /library/items/:id` | Delete item (Education ADMIN) |

List queries support category, grade, status, search, page, and limit. Grade is optional; when supplied it is 1–12.

## Announcements — `/announcements`

Authenticated reads; write routes allow department ADMIN/STAFF or super admin. Up to five images can be uploaded using the `images` field, max 10 MB each.

| Method and path | Purpose |
| --- | --- |
| `GET /announcements` | List with status/audience/search/page/limit filters |
| `GET /announcements/:id` | Detail |
| `POST /announcements` | Create draft; title, body, audience, optional class IDs, images |
| `PATCH /announcements/:id` | Update announcement |
| `DELETE /announcements/:id/images/:imageId` | Remove an image |
| `POST /announcements/:id/publish` | Publish |
| `POST /announcements/:id/archive` | Archive |

`SPECIFIC_CLASSES` audience requires one or more unique target class IDs. Other audiences cannot include class IDs.

## Attendance — `/attendance`

Session write access is resolved from class type: Course → Education; Mezmur → Members. Student permissions are Members-managed. Authenticated routes marked "any authenticated" may still enforce ownership or query constraints in the controller.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /attendance/sessions` | Owning department ADMIN/STAFF or super admin | Create session |
| `GET /attendance/sessions` | Authenticated | List sessions |
| `GET /attendance/sessions/:id` | Authenticated | Session detail |
| `PATCH /attendance/sessions/:id` | Owning department | Update session |
| `POST /attendance/sessions/:id/qr/open` | Owning department | Open normal QR window |
| `POST /attendance/sessions/:id/qr/late/open` | Owning department | Open late QR window |
| `POST /attendance/qr` | Authenticated student | Submit QR token and coordinates |
| `POST /attendance/sessions/:id/attendance/manual` | Owning department | Record manual status |
| `POST /attendance/sessions/:id/attendance/finalize` | Owning department | Finalize roster and session |
| `PATCH /attendance/attendance/:id` | Owning department | Correct an attendance mark |
| `GET /attendance/students/:studentId/attendance` | Student owner, Members department, or super admin | Student history |
| `GET /attendance/students/:studentId/permissions` | Student owner, Members department, or super admin | Permission history |
| `POST /attendance/students/:studentId/permissions` | Members ADMIN/STAFF or super admin | Create permission |
| `PATCH /attendance/permissions/:id` | Members ADMIN/STAFF or super admin | Update note/active state |
| `POST /attendance/permissions/:id/revoke` | Members ADMIN/STAFF or super admin | Revoke permission |
| `GET /attendance/classes/:classId/attendance` | Authenticated | Class attendance |
| `GET /attendance/reports/monthly` | Authenticated | Monthly report |
| `GET /attendance/reports/absences` | Authenticated | Absence report |
| `GET /attendance/ceremony-eligibility` | Authenticated | Ceremony eligibility |

QR operational rules: normal QR opens 30 minutes before session start and closes at start; a late QR window opens after start and is configured for 30 minutes. Student submission is limited to 150 metres from the configured school location and requires an active enrollment on the session date. Finalization fills missing roster records as absent, except for a matching active one-session absence permission.

## Duties — `/duties`

Duty management routes require Members ADMIN/STAFF or super admin, except a student's own duty list, which requires authentication.

| Method and path | Purpose |
| --- | --- |
| `POST /duties` | Create duty and attendance requirements |
| `GET /duties/config/classes` | List classes available for duty configuration |
| `GET /duties` | List duties |
| `GET /duties/:id` | Duty detail |
| `POST /duties/:id/calculate-eligibility` | Recalculate candidate decisions |
| `GET /duties/:id/eligibility` | Read decisions |
| `POST /duties/:id/students/:studentId/exclude` | Exclude candidate with category/reason |
| `POST /duties/:id/assignments` | Assign student IDs and optional published Mezmur IDs |
| `POST /duties/:id/assignments/:assignmentId/cancel` | Cancel assignment |
| `POST /duties/:id/assignments/:assignmentId/complete` | Complete assignment |
| `GET /duties/students/me/duties` | Current user's assignments |

Create payload uses `title`, `type`, Ethiopian `dutyDate`, optional `capacity`, and at least one `course` or `mezmur` requirement. Each requirement has `classIds`, `startDate`, `endDate`, and `minimumAttendance`.

## Finance — `/finance`

Finance ADMIN/STAFF or super admin can use finance reads, generate obligations, and record payment. Exemption and payment correction/reversal/reassignment require Finance ADMIN or super admin.

| Method and path | Purpose |
| --- | --- |
| `GET /finance/eligible-students` | List students eligible for obligation generation |
| `GET /finance/obligations` | Paginated obligation list; optional student/status filters |
| `POST /finance/obligations/generate` | Generate obligations for `{ "year": number, "month": 1..12 }` |
| `GET /finance/exemptions` | Paginated exemption list; optional student/year/month filters |
| `POST /finance/exemptions` | Exempt `{ studentId, year, month, reason }` |
| `GET /finance/students/:studentId/balance` | Outstanding balance |
| `GET /finance/students/:studentId/history` | Student payment history |
| `POST /finance/payments` | Record `{ studentId, amount, paidAt, idempotencyKey, reference?, note? }` |
| `GET /finance/payments/:id` | Payment and allocations |
| `PATCH /finance/payments/:id` | Correct payment fields |
| `POST /finance/payments/:id/reverse` | Reverse payment |
| `POST /finance/payments/:id/reassign` | Reassign payment to a student |
| `GET /finance/reports/monthly` | Monthly obligation report; optional year/month |

For amounts and eligibility rules, use [Finance and duty rules](04-finance-and-duties.md).

## Events — `/events`

Authenticated reads; Events ADMIN/STAFF or super admin writes.

| Method and path | Purpose |
| --- | --- |
| `GET /events` | Paginated list of published events within current visibility window |
| `GET /events/:id` | Event detail |
| `POST /events` | Create draft event |
| `PATCH /events/:id` | Update event |
| `POST /events/:id/publish` | Publish and attempt push notification |
| `POST /events/:id/archive` | Archive |

Create fields include title, description, Ethiopian `startsAt`/`endsAt`, location, and `visibleFrom`/`visibleUntil`. Event end must not precede start; visibility end must not precede visibility start.

