# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity Isolation**: Every expense, budget, and financial goal belongs to exactly one `userId` matching `request.auth.uid` on creation. Non-admin users can never read, list, update, or delete another user's records.
2. **No Self-Assigned Admin Privileges**: A non-admin user creating their own `/users/{userId}` document must only set `role: "user"` and `status: "active"`, and cannot modify `role` or `status` on update. Only verified administrators can assign roles or write to `/admins/{adminUid}`.
3. **PII Protection**: `/users/{userId}` documents contain user email addresses. Single-document `get` is restricted to `isOwner(userId) || isAdmin()`, and `list` is restricted strictly to `isAdmin()`.
4. **Immutable Ownership & Timestamps**: `userId`/`uid` and `createdAt` are immutable after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
5. **Terminal Goal Locking**: Once a `FinancialGoal` reaches `status: "achieved"`, non-admin updates are blocked to preserve milestone integrity.
6. **Admin-Only Security & Audit Governance**: `/securitySettings/*` and `/auditLogs/*` are completely inaccessible to non-admin users. `/auditLogs/*` entries are append-only (no updates or deletes even by admins).
7. **Strict Schema & Size Bounds**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, regex checks on IDs and dates, enum allowlists, numeric range checks, and string `.size()` limits.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (User Create)**: Non-admin creates `/users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Role Tampering (User Update)**: Non-admin updates `/users/{uid}` changing `role` from `"user"` to `"admin"`. Expected: `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Authenticated user creates `/expenses/{id}` with extra field `isVerified: true`. Expected: `PERMISSION_DENIED`.
4. **Cross-User Spoofing (Create)**: User A creates `/expenses/{id}` with `userId: "<User_B_UID>"`. Expected: `PERMISSION_DENIED`.
5. **Cross-User Scraping (List)**: User A runs `list` query on `/expenses` without filtering to `userId == User_A_UID` (or attempting to list User B's items). Expected: `PERMISSION_DENIED`.
6. **PII Directory Scraping**: Non-admin runs `list` on `/users`. Expected: `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User creates `/budgets/{id}` with `createdAt` set to a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: User attempts to write `/expenses/invalid$id!with*spaces` or a 300-character ID. Expected: `PERMISSION_DENIED`.
9. **Terminal Goal Mutation**: Non-admin attempts to modify `targetAmount` on a `/goals/{id}` document whose `status` is already `"achieved"`. Expected: `PERMISSION_DENIED`.
10. **Unverified Admin Email Spoof**: User with `email: "rajatyadav0401@gmail.com"` and `email_verified: false` attempts to read `/securitySettings/global`. Expected: `PERMISSION_DENIED`.
11. **Non-Admin Security Policy Tampering**: Standard user attempts to update `/securitySettings/global` or `/systemSettings/global`. Expected: `PERMISSION_DENIED`.
12. **Audit Log Erasure / Tampering**: Admin or user attempts to `update` or `delete` an existing `/auditLogs/{logId}` document. Expected: `PERMISSION_DENIED`.
