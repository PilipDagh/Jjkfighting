# Firestore Security Specification (`Jujutsu Kaisen: Cursed Legacy`)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths under `/databases/{database}/documents` are denied by the leading `match /{document=**}` rule.
2. **PII Isolation**: Private email addresses live exclusively in `/users_private/{userId}` and are readable/writable only by the verified owner (`request.auth.uid == userId`), with `list` disabled.
3. **Identity & Immutability**: `uid` / `ownerUid` in every document must match `request.auth.uid` on create and remain immutable on update. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
4. **No Shadow Fields or Self-Assigned Roles**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)` and every `update` uses action-scoped `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity]()`.
5. **Query Security (Zero Client Delegation)**: `allow list` on `/matches/{matchId}` explicitly enforces `resource.data.ownerUid == request.auth.uid` with zero `get()`/`exists()` calls. `/open_world_characters/{userId}` enforces strict owner-only `get` with `list` disabled.
6. **Temporal & Volumetric Bounds**: All IDs match `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars), all strings enforce strict `size()` and character regex bounds, Open-World coordinates (`lastX`, `lastY`, `lastZ`, `lastYaw`) and progression counters (`techniqueMastery`, `cursedRemnants`, `purifiedWards`) enforce bounded numeric ranges.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated read or write on `/users_private/{uid}` or `/open_world_characters/{uid}`.
2. Cross-user read (`get`) on another user's `/users_private/{otherUid}` or `/open_world_characters/{otherUid}`.
3. Unfiltered `list` query on `/matches` without `where('ownerUid', '==', auth.uid)`.
4. Unverified email (`email_verified: false`) attempting `create` on `/sorcerers/{uid}` or `/open_world_characters/{uid}`.
5. Identity spoofing: user A creating `/sorcerers/{uidA}` with `uid: "uidB"`, `/open_world_characters/{uidA}` with `uid: "uidB"`, or `/matches/{m}` with `ownerUid: "uidB"`.
6. Shadow field injection: creating `/sorcerers/{uid}` or `/open_world_characters/{uid}` with extra field `isAdmin: true` or `role: "admin"`.
7. Poisoned document ID: creating `/matches/../../etc/passwd` or a 300-character ID failing `isValidId()`.
8. Oversized / invalid callsign: updating `callsign` or `displayName` to 60 characters (`> 20`) or containing `<script>`.
9. Client timestamp forgery: creating `/matches/{m}` or `/open_world_characters/{uid}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. Immutable field tampering: updating `/sorcerers/{uid}` or `/open_world_characters/{uid}` to mutate `createdAt`, `uid`, or `characterId`.
11. Match record tampering: attempting `update` on `/matches/{m}` (match records are append-only/deletable, never mutable).
12. Out-of-bounds FPS/stat/world values: setting `fov: 500`, `mouseSensitivity: 99`, `wins: -5`, or `techniqueMastery: 999`.
