# 2. Roles and Permissions

## Identity model

- Users have an account status and authenticate through the auth module.
- Department membership is represented separately from user identity.
- A department assignment has a `DepartmentType` and a `DepartmentRole` (`ADMIN` or `STAFF`).
- A user can have one department assignment; super-admin access is a separate global role that bypasses department checks.
- A student profile is a separate record attached to a user account.

## Department responsibility matrix

| Responsibility | Owning department | Notes |
| --- | --- | --- |
| Student directory and membership approval | Members | Includes roster access and membership status updates. |
| Mezmur class and student Mezmur enrollment administration | Members | This is separate from ownership of Mezmur lyrics/content. |
| Course class, season, and Course enrollment administration | Education | Course sessions/attendance writes are also Education-owned. |
| Course attendance | Education | Applied by class type in attendance write routes. |
| Mezmur attendance | Members | **Current rule:** Members, not the Mezmur content department. |
| Mezmur category/subcategory/song content | Mezmur | Manages the content catalog; does not own Mezmur attendance. |
| Library administration | Education | Authenticated users can read/download; Education manages catalog and uploads. |
| Duty creation, eligibility, exclusions, assignment | Members | Finance status and attendance data gate eligibility. |
| Monthly obligations, payments, finance reports | Finance | Certain correction/approval operations require Finance ADMIN. |
| Event creation and lifecycle | Events | Authenticated users can list/retrieve events. |
| Announcement creation and lifecycle | Department ADMIN/STAFF | The current route checks a department role but is not limited to one department type. |
| Global department and department-admin management | Super admin | Department staff administration also has department-admin routes. |

### Critical attendance distinction

Course and Mezmur classes share attendance machinery but have different write owners:

| Session class type | Session creation/edit, QR window operations, manual attendance, finalization, correction |
| --- | --- |
| `COURSE` | Education ADMIN/STAFF or super admin |
| `MEZMUR` | Members ADMIN/STAFF or super admin |

Members also administer attendance permissions. Mezmur content CRUD remains with the Mezmur department.

## Operation-level role differences

| Operation | Required access |
| --- | --- |
| Create/update department, create/delete department admins, promote staff | Super admin |
| Create/list/update/delete department staff | Super admin or relevant department ADMIN, subject to route-specific staff membership checks |
| Review all students and change membership status | Members ADMIN/STAFF or super admin |
| Read/update one student's own profile | Student owner, Members staff/admin, or super admin |
| Create Course classes/seasons/enrollments | Education ADMIN/STAFF or super admin |
| Create Mezmur classes/enrollments | Members ADMIN/STAFF or super admin |
| Create/edit Mezmur content | Mezmur ADMIN/STAFF or super admin |
| Delete Mezmur categories/subcategories/songs | Mezmur ADMIN or super admin |
| Create/update library items/categories | Education ADMIN/STAFF or super admin |
| Delete library items | Education ADMIN or super admin |
| Create/manage events | Events ADMIN/STAFF or super admin |
| Generate finance obligations, record payments, read finance records | Finance ADMIN/STAFF or super admin |
| Exempt a student's monthly obligation; correct/reverse/reassign payment | Finance ADMIN or super admin |
| Create/manage duties | Members ADMIN/STAFF or super admin |
| Read own duty assignments | Authenticated student/user endpoint |
| Read published content and announcements/events | Authenticated user, subject to module visibility rules |

Endpoint-level permissions can be narrower than a department's general responsibility. See [API reference](05-api-reference.md) before implementing a staff interface.

## Student self-service scope

The API includes owner-scoped access for a student to their own profile, attendance history, and permission history. Students can submit QR attendance when they have an active matching enrollment. Students can retrieve their duty assignments. These capabilities exist at API level; current mobile integration is incomplete.

## Authorization implementation guidance

1. Enforce permission on the server for every read/write endpoint. Hiding a button or tab is only a usability choice.
2. Resolve class ownership from the persisted session/class record when authorizing attendance writes; do not trust a client-supplied department.
3. Use super-admin bypass only through shared authorization middleware.
4. Keep Members ownership of Mezmur attendance distinct from Mezmur-content ownership.
5. Recheck finance state transactionally during duty assignment; an earlier eligibility calculation can become stale.

