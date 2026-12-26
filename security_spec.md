# SokoStyle Module 1 — Security Specification

## 1. Data Invariants

1. **Tenant Isolation**: Every business-owned document (`branches`, `services`, `members`, `access`, `resources`, `auditLogs`) is stored under `/businesses/{businessId}` and carries an immutable `businessId` matching the path wildcard.
2. **Ownership Integrity**: A `Business` can only be created with `ownerId == request.auth.uid`. `ownerId` is immutable after creation.
3. **PII Isolation**: User profiles at `/users/{userId}` are readable and writable strictly by `userId == request.auth.uid`. Staff contact records inside a business are restricted to the business owner or explicitly authorized active members via `/businesses/{businessId}/access/{uid}`.
4. **Role-Based Access Control (RBAC)**:
   - Business identity edits, template changes, archiving branches, deleting/revoking access, and managing members require the `owner` role (or explicit delegated permission in `access/{uid}`).
   - Branch managers may update only branches listed in their `branchIds` grant.
   - Receptionists, staff, and accountants cannot edit business identity, templates, or RBAC grants.
5. **Immutable Audit Trail**: `/businesses/{businessId}/auditLogs/{logId}` is append-only. Clients may never `update` or `delete` historical configuration entries.
6. **Temporal & Versioning Integrity**: `createdAt` and `updatedAt` are validated against `request.time`. Configuration version increments must remain positive integers.
7. **Array Bounding**: All array fields (`permissions`, `branchIds`, `serviceIds`, `closures`, `compatibleServiceIds`) enforce strict `.size()` upper bounds.

## 2. Adversarial Test Payloads ("Dirty Dozen")

1. **Owner Spoofing**: Create `/businesses/biz-1` with `ownerId: "victim-uid"` by attacker -> `PERMISSION_DENIED`.
2. **Shadow Privilege Injection**: Create `/businesses/biz-1` with extra ghost field `isVerified: true` -> `PERMISSION_DENIED`.
3. **Cross-Tenant List Scraping**: Query `/businesses` without matching `ownerId` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Create `/businesses/{1500-char-id}` -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: Attempt any write with `email_verified: false` -> `PERMISSION_DENIED`.
6. **Unauthorized Role Escalation**: Non-owner writes `/businesses/biz-1/access/{attackerUid}` with `role: "owner"` -> `PERMISSION_DENIED`.
7. **Branch Manager Cross-Branch Edit**: Manager assigned to `branch-a` edits `branch-b` -> `PERMISSION_DENIED`.
8. **Audit Log Tampering**: Owner attempts `update` or `delete` on `/businesses/biz-1/auditLogs/log-1` -> `PERMISSION_DENIED`.
9. **Business ID Reparenting**: Update `/businesses/biz-1/branches/br-1` changing `businessId` to `"biz-2"` -> `PERMISSION_DENIED`.
10. **PII Leak**: User B reads `/users/{userA}` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create branch with client-forged `createdAt` timestamp instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
12. **Unbounded Array Exhaustion**: Create member with `branchIds` containing 50 entries (> 20 limit) -> `PERMISSION_DENIED`.
