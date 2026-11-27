# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every `/users/{userId}`, `/users/{userId}/tracks/{trackId}`, and `/users/{userId}/playlists/{playlistId}` document is strictly scoped to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's library or preferences.
2. **Master Gate Parent Existence**: No track or playlist can be created or updated unless the parent `/users/{userId}` document exists in Firestore.
3. **Verified Identity on Writes**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Zero Shadow Fields**: Every create checks both `hasAll` and `hasOnly`, and every update routes through `isValid[Entity](incoming())` plus strict `affectedKeys().hasOnly(...)` action branches.
5. **Immutable Identity & Server Timestamps**: `ownerId` / `uid` and `createdAt` can never change after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on create and update.
6. **Bounded Resource Sizes**: Every string enforces a `.size()` limit matching `firebase-blueprint.json`; `eqGains` is strictly length 5 with numbers in `[-12, 12]`; `trackIds` is strictly `<= 200` items; all document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
7. **PII Isolation**: User email, phone, and credentials are never stored in Firestore documents.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Collection | Malicious Payload / Operation | Expected Result |
|---|--------------|-------------------|-------------------------------|-----------------|
| 1 | Unauthenticated Read | `/users/u1/tracks/t1` | `get` with `auth == null` | `PERMISSION_DENIED` |
| 2 | Cross-User Read | `/users/victim/tracks/t1` | `get` by `auth.uid = 'attacker'` | `PERMISSION_DENIED` |
| 3 | Unverified Email Write | `/users/u1` | `create` with `email_verified: false` | `PERMISSION_DENIED` |
| 4 | Identity Spoofing | `/users/u1/tracks/t1` | `create` with `ownerId: 'victim'` | `PERMISSION_DENIED` |
| 5 | Shadow Field Injection | `/users/u1/tracks/t1` | `create` with extra field `isAdmin: true` | `PERMISSION_DENIED` |
| 6 | Shadow Key Update | `/users/u1/tracks/t1` | `update` modifying `ownerId` or adding `ghost: 1` | `PERMISSION_DENIED` |
| 7 | Path ID Poisoning | `/users/u1/tracks/bad id!@#` | `create` with invalid characters or >128 char ID | `PERMISSION_DENIED` |
| 8 | String Resource Exhaustion | `/users/u1/tracks/t1` | `create` with `title` length 500 (> 160) | `PERMISSION_DENIED` |
| 9 | Client Timestamp Forgery | `/users/u1/tracks/t1` | `create` with backdated `createdAt != request.time` | `PERMISSION_DENIED` |
| 10 | Immutable Field Tampering | `/users/u1/tracks/t1` | `update` changing `createdAt` | `PERMISSION_DENIED` |
| 11 | Array Overflow / Type Poisoning | `/users/u1` | `update` with `eqGains: [0,0,0,0,0,0]` or `['bad',0,0,0,0]` | `PERMISSION_DENIED` |
| 12 | Orphaned Subcollection Write | `/users/u1/playlists/p1` | `create` when parent `/users/u1` does not exist | `PERMISSION_DENIED` |
