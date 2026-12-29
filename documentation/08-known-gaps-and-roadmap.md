# 8. Known Gaps and Roadmap

This list distinguishes observed gaps from suggestions. It avoids claiming that future work already exists.

## Confirmed implementation gaps

### 1. Frontend-to-backend integration

The mobile app currently includes local mock authentication, profile, announcements, finance, and duty services. Attendance uses local state rather than camera/QR/location and backend submission. Library content is static. Mezmur API is hard-coded to mock mode. The API helper exists, but this is not an end-to-end connected application.

**Release impact:** demo actions are not persisted or authoritative. Do not use the current mock Finance or Attendance screens for real school operations.

### 2. Finance eligibility policy mismatch

The profile screen copy says monthly payments apply only to approved students with active Mezmur enrollment. The backend's eligibility/generation query currently checks for any active class enrollment, including Course-only enrollment. Product ownership must confirm which rule is intended before real obligations are generated; update both the backend and UI copy to the confirmed rule.

### 3. Events client

Backend event create/list/publish/archive APIs exist, including visibility date windows. No event route/screen was found in the current mobile route inventory.

### 4. In-app duty notification center

Assignment attempts Expo push delivery, and students can request their own duties from the backend. A durable in-app notification/inbox/read/unread workflow is not evidenced by the current API/module inventory. Push alone is not a guaranteed notification system.

### 5. Per-class duty attendance thresholds

The duty API accepts one minimum attendance count per Course track and one per Mezmur track. When a track includes multiple class IDs, the same threshold applies to that group. If the policy needs different thresholds for classes with different session counts, the schema/API must be extended deliberately.

### 6. Attendance permission coverage

The API models one-session absence, one-session late, and recurring late permissions. Session finalization explicitly consumes active `ONE_SESSION_ABSENCE` permissions to create `EXCUSED` records. Verify and test how late and recurring permissions are intended to affect QR/manual statuses before relying on them for policy enforcement.

### 7. API contract publication

Zod schemas and routes exist, but a generated OpenAPI/Swagger contract was not found. The API reference in this folder is manually maintained and should be updated alongside route/schema changes.

### 8. UI screenshots

No checked-in, verified app screenshots were found in the inspected image assets. The existing image collection is content artwork. Capture real screens after agreeing on the production/demo status and validating the flows.

## Product decisions still worth confirming

- Whether duty eligibility needs a specific "administrator exception/permission" to override a student's attendance or payment ineligibility. Current backend exclusions are only health/behavior reasons; there is no general override API that bypasses the finance gate.
- Whether financial approval for a missed month requires an explicit student-facing request/recorded in-person conversation. Current implementation supports a Finance-admin-approved exemption with a reason, but does not capture an in-person workflow or student-submitted request.
- Whether monthly amount, currency, and penalty bands should become configurable. Current rules hard-code 30 ETB base and the table in [Finance and duty rules](04-finance-and-duties.md).
- Whether students need a persistent in-app notification list in addition to Expo push.
- Whether Course and Mezmur tracks should have individual thresholds per class, or whether one aggregate threshold per track is the intended rule.
- Whether event visibility should be published to all authenticated users or targeted audiences. Current event model/list behavior is general visibility-window-based.

## Suggested delivery sequence

1. **Freeze rules:** confirm exception authority, finance schedule, duty thresholds, and event audience.
2. **Connect auth and identity:** replace demo sign-in, persist secure tokens, and load actual user/department/student role.
3. **Connect read-only screens:** announcements, Mezmur, library, events, profile, and student duty list; reconcile endpoint paths and response types.
4. **Connect attendance:** QR scanner, camera/location permission, server validation, manual staff marking, session finalization, and correction.
5. **Connect finance:** obligation generation, payment recording/history/balance, exemptions, and reports; keep staff/admin action boundaries.
6. **Connect duty administration:** create requirements, calculate candidates, explain eligibility, record exclusion reason, assign and show assignment result.
7. **Add durable notification UX:** handle push registration and deep links; add an inbox if notification acknowledgment/history is required.
8. **Run policy-focused tests:** role matrix, Ethiopian calendar boundary tests, financial ledger edge cases, attendance finalization, and concurrent assignment/payment changes.
9. **Release hardening:** migrations, backups, monitoring, upload/push configuration, accessibility/localization, and device-level QA.

## Removed/superseded feature

The previous 365-day Bible-reading feature should remain out of the current scope unless explicitly requested again. Existing religious images and the current Mezmur/library features do not imply that the old daily reading workflow has been restored.

