# Security Specification — NousVoix, Our Stories

## 1. Data Invariants
1. **Owner-Only Wallet & PII**: `users/{uid}` and `users/{uid}/private/{docId}` are readable and writable strictly by the verified owner (`request.auth.uid == userId`). No user can read or modify another user's token balance or email/phone PII.
2. **Master Gate for Subcollections**: `users/{uid}/unlocks`, `users/{uid}/transactions`, and `books/{bookId}/chapters` require parent document existence and ownership verification via `get()`/`exists()`.
3. **Immutable Audit Trails**: `transactions` are create-only (`update: false, delete: false`). `creatorEarnings` can only transition once from `pending` -> `claimed` by the `writerId`. `tokenVouchers` can only transition once from `active` -> `claimed` (by claimer) or `cancelled` (by sender).
4. **Safety & Publishing Integrity**: Only `safetyCleared == true` works can be set to `status == 'published'`, and `authorId` is immutable after creation.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/update.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Write**: Creating `users/{uid}` when `request.auth.token.email_verified == false`.
2. **Shadow Field Injection**: Updating `users/{uid}` with an unlisted ghost field `isAdmin: true`.
3. **Cross-User Wallet Tampering**: User A updating `users/userB.tokenBalance` directly.
4. **PII Blanket Read**: User A calling `get` on `users/userB/private/info`.
5. **ID Poisoning**: Creating `books/{1.5KB_junk_id}` exceeding 128 chars or containing spaces/slashes.
6. **Author Spoofing**: User A creating `books/{bookId}` with `authorId: "userB"`.
7. **Unsafe Book Publishing**: Creating a `published` book with `safetyCleared: false`.
8. **Orphan Chapter Creation**: Creating `books/nonExistentBook/chapters/ch1`.
9. **Unauthorized List Scraping**: Calling `list` on `books` without filtering `status == 'published'` or `authorId == uid`, or listing `tokenVouchers` owned by other users.
10. **Terminal State Re-Claim**: Updating a `claimed` `creatorEarnings` doc back to `pending`.
11. **Voucher Double-Claim**: Claiming a `tokenVouchers` doc whose `status` is already `claimed`.
12. **Client Timestamp Spoofing**: Creating a `transactions` record with a backdated `createdAt` timestamp instead of `request.time`.
