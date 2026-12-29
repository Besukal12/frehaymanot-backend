# 4. Finance and Duty Rules

This chapter records the behavior currently implemented by the finance and duty services. It is especially important because duty assignment consumes finance and attendance data owned by other departments.

## 4.1 Monthly obligations

### Who receives an obligation

The finance eligible-student query and obligation generator select students whose:

1. membership status is `APPROVED`;
2. linked user account is `ACTIVE`; and
3. student has at least one `ACTIVE` class enrollment.

Finance staff explicitly generate obligations for an Ethiopian year and month. Generation is idempotent at the student/month level: existing rows are not duplicated. Months accepted by the obligation API are 1–12. Pagume is not a separate obligation month; it is handled with month 12 (Nehase).

### Fee and late-fee schedule

The base monthly fee is **30.00 ETB**. The current month's late fee is a single non-cumulative band based on the Ethiopian day of month:

| Ethiopian day / month position | Late fee | Current-month amount due |
| --- | ---: | ---: |
| Day 1–10 | 0 ETB | 30 ETB |
| Day 11–15 | 10 ETB | 40 ETB |
| Day 16–20 | 15 ETB | 45 ETB |
| Day 21–25 | 20 ETB | 50 ETB |
| Day 26 onward | 30 ETB | 60 ETB |

For a past month, the fee service uses a 30 ETB late fee (60 ETB total before allocations). A future month has no late fee. Exempt months have zero due and zero late fee. Late fees are **not cumulative**; for example, day 21–25 applies 20 ETB, not 10 + 15 + 20.

### Obligation states and refresh

- `OPEN`: no payment allocation has settled the amount.
- `PARTIALLY_PAID`: allocations exist, but the amount due is not covered.
- `PAID`: allocations cover the amount due.
- `EXEMPT`: approved exemption makes the amount due zero.

Finance list/balance/report operations refresh applicable obligations so late fees and unpaid status reflect the current policy. Assignment also refreshes finance state inside a transaction before it accepts students.

## 4.2 Payments

- A recorded payment includes student, amount, payment timestamp, recorder, optional reference/note, and an idempotency key.
- A repeated idempotency key returns the existing payment rather than recording the same request again.
- Payment allocations are applied oldest outstanding month first.
- Partial allocation leaves an obligation `PARTIALLY_PAID`; a fully covered obligation becomes `PAID`.
- Any amount remaining after all current outstanding obligations is recorded as part of the payment but is not allocated to a monthly obligation.
- Finance ADMIN (or super admin) can correct payment metadata/amount, reverse a payment, or reassign it. Reversal removes the payment's allocations and recalculates affected obligation statuses.
- A payment correction/reassignment should be reviewed carefully against the allocation ledger; changing payment metadata is not a substitute for a ledger correction process.

## 4.3 Monthly payment exemptions

- Only Finance ADMIN (or super admin) can create an exemption.
- Each exemption requires a student, Ethiopian year/month, reason (3–1,000 characters), and is recorded with its approver and audit entry.
- A student/month can only be exempted once.
- A month with recorded allocations cannot be exempted. Resolve/reverse allocations first.
- If an obligation already exists, exemption sets amount due and late fee to zero and status to `EXEMPT`.
- If it does not yet exist, the exemption record is retained and the later obligation-generation process creates the month as exempt.
- Exemptions count as settled for duty-payment eligibility.

## 4.4 Duty types and requirements

Supported duty types:

- `MARRIAGE`
- `NIGHT`
- `MORNING`
- `ADDITIONAL`
- `OTHER_CHURCH`

A duty requires at least one attendance track: Course and/or Mezmur. Each configured track specifies:

- one or more class IDs of the matching type;
- an inclusive Ethiopian start/end date range; and
- a minimum attended-session count.

Course and Mezmur ranges/minimums are configured separately. The current schema stores one threshold per track, shared across the class IDs selected for that track; it does not support a different minimum for every class in the same track. An optional capacity can limit the number of assigned students.

## 4.5 Candidate selection

Candidate students are drawn from active enrollments in the classes configured for the duty. Eligibility calculation:

1. Looks at attendance records in the configured Ethiopian date range and selected classes.
2. Includes only sessions with status `FINALIZED`.
3. Counts `PRESENT`, `LATE`, and `EXCUSED` as attended. `ABSENT` does not count.
4. Enforces every configured track. If both Course and Mezmur requirements are present, the student must pass both.
5. Requires no unsettled monthly obligation. A student with any open or partially paid obligation is not payment-eligible.
6. Stores per-track attendance counts and payment state in a duty eligibility decision.

An eligible student can still be administratively excluded for a recorded `HEALTH` or `BEHAVIOR` reason. Only eligible and non-excluded students can be assigned.

## 4.6 Assignment and notification

Assignment is performed by Members ADMIN/STAFF (or super admin). The server enforces:

- the duty exists and is not cancelled;
- capacity is not exceeded;
- requested students have eligible, non-excluded decisions;
- same-duty and same-date assignment conflicts are checked unless duplicate assignment is explicitly allowed;
- optional assigned Mezmurs must be published; and
- unsettled obligations are refreshed and checked again transactionally immediately before assignment.

Successful assignment updates the duty to assigned, creates/upserts student assignments, stores optional published Mezmur associations, and writes an audit record. The service then attempts Expo push notification to assigned students with registered push tokens. Push delivery is best-effort and is not a guaranteed receipt or in-app inbox.

Students retrieve their assigned duties through the authenticated `GET /api/v1/duties/students/me/duties` endpoint.

## 4.7 Cross-department data ownership

| Input data | Source department | Consumer |
| --- | --- | --- |
| Course sessions and Course attendance | Education | Duty eligibility |
| Mezmur sessions and Mezmur attendance | Members | Duty eligibility |
| Monthly obligations, payments, exemptions | Finance | Duty eligibility/payment gate |
| Duty requirement setup and final assignment | Members | Student duty list/notification |

The content/lyrics department (`MEZMUR`) does not own Mezmur attendance. See [Roles and permissions](02-roles-and-permissions.md).

## 4.8 Worked example

For a duty requiring 7 Course attendances and 4 Mezmur attendances in their respective configured ranges, a student with 7 counted Course attendances and 4 counted Mezmur attendances passes the attendance checks. If the same student has one open or partially paid monthly obligation, the student remains ineligible for assignment until the finance balance is settled or that month is approved as exempt. Exemption removes only the monthly finance gate; it does not bypass attendance thresholds or administrative exclusion.

