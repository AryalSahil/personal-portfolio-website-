# Security Specification — Aryal Sahil Portfolio & CMS

## 1. Data Invariants
1. **Admin RBAC**: Only verified users (`email_verified == true`) who are either the bootstrapped owner (`sahil265064@gmail.com`) or listed as `active: true` in `/admins/{uid}` may access administrative reads or mutations. Viewers may read admin dashboards and append auth audit logs; editors and super admins may manage content; only super admins may manage `/admins/{uid}` roles.
2. **Draft Isolation**: Public queries on `experiences`, `projects`, `certifications`, `skills`, `communityActivities`, and `blogPosts` can only read documents where `status == 'published'`.
3. **PII Isolation**: `/contactMessages` and `/admins` are never readable by unauthenticated or non-admin callers. Visitors may only `create` valid contact messages with `status == 'new'`.
4. **Immutable Audit Trail**: `/auditLogs` records are append-only (`allow update, delete: if false;`) and require `actorUid == request.auth.uid` and server timestamp `request.time`.
5. **No Binary Files in Firestore**: `/mediaFiles` stores metadata and URL references only. Actual file uploads are validated (MIME, extension, size cap, path confinement) and stored outside Firestore by the Express server.
6. **Temporal Integrity**: All `createdAt` / `updatedAt` timestamps enforced strictly equal to `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Unauthenticated `list` on `/contactMessages` -> DENIED (PII protection)
2. Unauthenticated `get` on `/projects/draft-1` with `status: 'draft'` -> DENIED
3. Non-admin signed-in user trying to `create` `/admins/{uid}` with `role: 'super_admin'` -> DENIED
4. Spoofed unverified email matching owner (`email_verified: false`) trying to write `/profiles/primary` -> DENIED
5. Visitor submitting `/contactMessages` with `status: 'replied'` or shadow field `isAdmin: true` -> DENIED
6. Visitor submitting `/contactMessages` with client-forged `createdAt` timestamp -> DENIED
7. Admin trying to `update` or `delete` any `/auditLogs/{id}` document -> DENIED (immutability)
8. Editor trying to `create` or `delete` `/admins/{uid}` -> DENIED (super_admin only)
9. Author uploading `/projects` with `authorId` set to another user's UID -> DENIED
10. Injecting oversized ID (`> 128 chars`) or invalid characters (`../evil`) in single-doc path -> DENIED
11. Injecting oversized string (`> 400 chars` in `project.summary`) or array (`> 12` items in `techStack`) -> DENIED
12. Public caller creating spoofed `/notifications` with `category: 'security'` or `isRead: true` -> DENIED
