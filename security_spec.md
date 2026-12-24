# Security Specification — Shravani Ladies Tailor

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`garments`, `userMedia`, `feedback`, `savedItems`, `locations`, `notifications`, `messages`) must verify `incoming().ownerId == request.auth.uid` (or `senderId` / `uid` / `recipientId`).
2. **PII Isolation (Split Collection)**: Public profile fields (`displayName`, `photoURL`, `role`, `bio`, `discoverable`) live in `/users/{uid}`. Private PII (`email`, `phone`, `address`, `measurements`, `dashboardLayout`) lives exclusively in `/users/{uid}/private/info`, readable and writable only by the owner or verified admin.
3. **Admin Bootstrap & Spoof Defense**: Admin rights are checked strictly via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`. Only verified `socareblr@gmail.com` (`request.auth.token.email_verified == true`) can self-bootstrap into `/admins/{uid}`. Users can never elevate `role` or modify `admins`.
4. **Master Gate for Chat**: Messages inside `/conversations/{convId}/messages/{messageId}` require the caller to exist in `/conversations/{convId}/members/{request.auth.uid}` (or be reading the official `broadcast` channel). Only admins may post to `broadcast`.
5. **Opt-In Live Location**: Location documents in `/locations/{uid}` are readable by other signed-in users strictly when `resource.data.isSharing == true`.
6. **Temporal & ID Integrity**: All document IDs are validated via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Timestamps (`createdAt`, `updatedAt`) enforce `request.time`. All strings carry explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated write to `/garments/g1` (missing auth).
2. Unverified email user writing to `/feedback/f1` (`email_verified: false`).
3. Spoofed admin bootstrap: `email: "socareblr@gmail.com"` with `email_verified: false` writing `/admins/attacker`.
4. Identity spoofing: User A creating `/garments/g2` with `ownerId: "userB"`.
5. Shadow field injection: User A creating `/users/userA` with extra ghost field `isAdmin: true`.
6. Cross-user PII read: User B attempting `get /users/userA/private/info`.
7. Blanket un-scoped list query on `/notifications` without matching `recipientId`.
8. Non-member reading `/conversations/direct_a_b/messages/m1`.
9. Non-admin posting to `/conversations/official_broadcast/messages/m2`.
10. ID poisoning: creating `/savedItems/` with a 200-char ID containing invalid characters.
11. Value poisoning: updating `/userMedia/m1` `title` with a 500-char string beyond max length.
12. Timestamp forgery: creating `/feedback/f2` with client-supplied past `createdAt` instead of `request.time`.
