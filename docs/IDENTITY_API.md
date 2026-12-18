# Identity and workspace HTTP contracts

All paths below are relative to `/api/v1`. They require `IDENTITY_ENABLED=1`, a ready database and the same application origin. See the [registered methods and schemas](ROUTES_AND_MODELS.md#phase-1-workspace) and [client comparison](CLIENT_API_MATRIX.md). The production origin is `https://creatarsh.in`.

See [Phase 6 support contracts](PHASE_6.md#api-contracts) for the personal and business queues, scoped downloads, retention review and elevated operational counters. Accounts have a maximum of ten current sessions. New logins evict older sessions.

## Session protocol

1. Fetch `GET /session` with same-origin credentials. Anonymous clients receive `{user:null, csrf}` and an HttpOnly cookie. Signed-in clients receive `{csrf, user:{id,name,email,platformRole}, sessionId, expiresAt, businessId, businesses:[{id,name,role}]}`. A null businessId selects personal space. The session ID is a public management identifier. It cannot authenticate requests.
2. Send the cookie, exact `Origin`, `Content-Type: application/json` and `X-CSRF-Token` from the latest session on **every** mutation, including registration, login, recovery and DELETE. Send `{}` for an empty body. Keep the token in memory. Send no bearer tokens. Refresh `GET /session` after login, logout, recovery or a workspace change. A stale form must be reviewed before resubmission.
3. The cookie has Path /, SameSite=Lax and HttpOnly. Production adds Secure and the __Host- prefix. Idle timeout is 30 minutes with a 12-hour absolute limit. Login rotates the cookie and removes the previous session. Expiry checks run before access even if MongoDB has yet to clean up the records.
4. All v1 responses use no-store. JSON payloads are limited to 16 KiB. Use lowercase 24-hex IDs, trimmed names of 1–80 characters and normalized email addresses. Passwords require at least 12 characters after trimming and at most 72 UTF-8 bytes before hashing. Unknown mutation fields are rejected. No client-supplied ownership fields are accepted.

Normal success is 200 with JSON or 204 with no body as shown. Application errors use `{error:{code}}`. Expect 400 for invalid input or links, 401 for missing sessions or bad credentials, 403 for CSRF, origin, role, scope or step-up failures, 404 for missing records inside the authorized scope, 409 for conflicts including LAST_OWNER, 415 for incorrect media, 429 for throttling and 503 for failed delivery or unavailable dependencies. Global CORS, malformed JSON, oversize bodies (413) and unknown routes can return the existing `{message}` form. IP and normalized address limits use 15-minute windows. The general IP budget is 300, sensitive operations have 12 per route and IP, mail endpoints with addresses have 5 per route and destination, and login has 10 per address. Limits are process-local.

## Account and security

| Request | JSON body | Result |
|---|---|---|
| GET /session | — | Anonymous or current session as above |
| POST /auth/register | email | 204, verification mail or neutral instructions |
| POST /auth/verify | token, name, password | 204, verify email and set password |
| POST /auth/login | email, password | csrf and rotated cookie |
| POST /auth/logout | {} | 204, end current session |
| POST /auth/recover | email | 204, recovery mail or neutral instructions |
| POST /auth/reset | token, password | 204, remove all user sessions and outstanding account proofs |
| GET /sessions | — | Array of own active sessions with _id, createdAt, updatedAt, expiresAt |
| DELETE /sessions/:id | {} | 204, end own session by ID |

Verify links expire after 30 minutes and recovery links after 15. The latest link for that email and purpose supersedes earlier ones. A verification request takes only an email. The recipient chooses the password. Completing either proof consumes it atomically, and requires a separate login. Raw tokens travel in a private email fragment and the corresponding JSON POST only. The UI clears the fragment immediately. Never record request bodies, cookies, private links or SMTP contents in logs.

## Business and team

Business creation initializes only membership and a shared notes area. It grants no subscription, paid software, customer relationship or platform role.

| Request | JSON body | Result |
|---|---|---|
| GET /businesses/mine | — | businesses array from current memberships |
| POST /businesses | name | id, name, role=owner |
| POST /workspaces/switch | businessId or explicit null in the businessId field | businessId, including null for personal |
| POST /invitations/preview | token | id, name, role for the verified recipient, no grant |
| POST /invitations/accept | token | id, name, role after a single successful grant |
| GET /businesses/:businessId/members | — | members with id, name, email, role and invitations with _id, email, role, expiresAt |
| POST /businesses/:businessId/invitations | email, role | id after mail handoff, viewer or editor only |
| DELETE /businesses/:businessId/invitations/:id | {} | 204, cancel by invitation ID |
| PATCH /businesses/:businessId/members/:id | role | 204, viewer, editor or owner by membership ID |
| DELETE /businesses/:businessId/members/:id | {} | 204, revoke by membership ID and clear selection across that member’s sessions |
| GET /businesses/:businessId/audit | — | Latest 100 business events with action, actorId, targetId and createdAt when present |

Owners manage members, invitations, activity and exports. Only current members may select a business. Invitations last 48 hours, require the verified recipient and a current active owner as issuer, and must be accepted before selection. Reissuing an invitation replaces the prior proof. A failed send cancels that proof. Demotion or removal of an owner cancels outstanding invitations they issued. Revocation and later rejoining use different membership IDs. Removing or demoting the last active verified owner returns 409.

## Scoped records

Both `/personal` and `/businesses/:businessId` implement the following suffixes. A personal selection uses the current identity as owner. Business paths require both the selected business and a current role for the action. Viewer can read. Editor can also change shared notes and comments. Owner can additionally export. Personal records only allow the owning identity.

| Method and suffix | Input | Result |
|---|---|---|
| GET /notes | optional ?before=noteId | Up to 100 scoped notes in descending ID order |
| POST /notes | text | Created note |
| GET /notes/:id | — | Scoped note |
| PATCH /notes/:id | text | Updated note |
| DELETE /notes/:id | {} | 204 |
| POST /notes/:id/comments | text | Updated note with embedded comment |
| PATCH /notes/:id/comments/:commentId | text | Updated note, matching parent and nested comment required |
| GET /export | optional ?noteId=id or ?before=id | items, nextBefore |

A note has _id, text, authorId, exactly one of ownerId and businessId, timestamps and comments. Each comment has _id, authorId and text. Text is single-line and limited to 1,000 characters. A note accepts up to 100 comments. For a full JSON export follow nextBefore until null. Each page gets a fresh permission check and audit entry. Concurrent edits can change subsequent pages.

## Platform

| Request | Input | Result |
|---|---|---|
| POST /platform/challenge | {} | 204, mail challenge for a platform admin |
| POST /platform/confirm | token | 204, elevate that same session |
| GET /platform/audit | — | Latest 100 platform events after elevation |

The one-use challenge and elevation each last five minutes. Workspace switching clears both. A platform grant cannot be created by an API, invitation, business role or imported manager role. Platform activity has no tenant or personal record access. See [offline provisioning](PHASE_1_OPERATIONS.md).

## Compatibility

With identity enabled the corporate home links to `/workspace`. Account aliases serve that UI, the local legacy preview is disabled and `POST /api/customer/register` returns 410. Unmapped legacy users retain their existing login while migration is coordinated. A verified mapping retires that customer’s old login and JWTs. Legacy customer routes guarded by requireCustomer can use an explicit `X-Creatarsh-Identity: personal` header, a live v1 cookie, personal selection and the matching active customer ID and email. Supply the same CSRF and JSON requirements for writes and omit Authorization. Failures use the existing 401 contract. These paths retain their original business logic. The independent manager CMS uses its existing manager login. Neither legacy bearer type authenticates v1. No missing legacy routes or Flutter contracts are silently redirected to equivalent-looking APIs.
