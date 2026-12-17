# Business Tycoon Online — Firestore Security Specification

## 1. Data Invariants
1. Public progression profiles (`/users/{userId}`) contain zero PII (no email, phone, or address) and may only be mutated by the authenticated verified owner (`uid == request.auth.uid`) or a verified admin. Supports 30 profile frames (`frame` up to 64 chars), 40 titles (`title` up to 64 chars), and optional `equippedDiceId` (up to 40 chars).
2. Private account settings & email (`/users/{userId}/private/{docId}`) are strictly isolated: readable and writable only by `isOwner(userId)` or `isAdmin()`.
3. Match save snapshots (`/matchSaves/{saveId}`) belong to `ownerId == request.auth.uid` (immutable after create); finished snapshots are terminally locked against client edits except by admins. Supports unlimited rounds (`maxRounds == 0`) as well as bounded matches (`5 <= maxRounds <= 500`) and long-running matches (`1 <= round <= 9999`).
4. Leaderboard entries (`/leaderboard/{userId}`) match `userId == request.auth.uid` on write and enforce strict numeric bounds (`rating` 0..10000).
5. Audit logs (`/auditLogs/{logId}`) are append-only immutable records (`allow update, delete: if false;`), readable only by `isAdmin()` or the actor (`resource.data.actorId == request.auth.uid`).
6. Economy configuration (`/economyConfig/{configId}`) is readable by authenticated users and writable exclusively by verified admins. Supports `maxRounds == 0` (unlimited) or `10 <= maxRounds <= 500`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Profile**: Create `/users/victimUid` as `attackerUid` with `uid: "victimUid"`.
2. **Shadow Field Injection on Profile**: Update `/users/myUid` injecting `isAdmin: true` or `bonusCash: 99999999`.
3. **PII Blanket Read**: Read `/users/victimUid/private/info` as `attackerUid`.
4. **Unverified Email Admin Spoof**: Attempt admin write with `email: "hs8vqy@gmail.com"` and `email_verified: false`.
5. **ID Poisoning**: Create `/matchSaves/` with a 150-character document ID containing `$` or `/` characters.
6. **Value Poisoning on Save**: Update `/matchSaves/save1` setting `round: "hacked"`, `round: 99999`, `maxRounds: -5`, or `matchName` > 80 chars.
7. **Terminal State Bypass**: Update a `/matchSaves/save1` document whose existing `status == "finished"`.
8. **Immutable Field Tampering**: Update `/matchSaves/save1` changing `ownerId` or `createdAt`.
9. **Client Timestamp Forgery**: Create `/auditLogs/log1` with a backdated client timestamp instead of `request.time`.
10. **Audit Log Tampering**: Attempt `update` or `delete` on `/auditLogs/log1` as a regular user.
11. **Unauthorized Economy Config Mutation**: Regular user attempts to update `/economyConfig/default`.
12. **Unscoped List Scraping**: Non-owner attempts `list` on `/matchSaves` without `ownerId == request.auth.uid`.
