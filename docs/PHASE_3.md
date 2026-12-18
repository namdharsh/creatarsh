# Annual agreements and implementation

## Local setup and rollback

Use the pinned root install in README and [identity setup](PHASE_1_OPERATIONS.md). For automated testing put mongod 8.0.16 on PATH. Run `npm run test:annual` with no keys. The runner starts its own temporary replica set and captures verification mail. For `npm run test:annual:browser` provide Playwright 1.62.1 on NODE_PATH and Chromium via CHROMIUM_PATH (default /usr/bin/chromium). Screenshots under docs/design/phase3 are regenerated. The integration suite uses synthetic provider responses in the test process only. No success simulator ships in the server.

For a manual sandbox use a fresh local replica set, a developer inbox, NODE_ENV=development and IDENTITY_ENABLED=1. Set ANNUAL_ENABLED=1 and supply a dedicated Razorpay test key ID, key secret and separate webhook signing secret via ANNUAL_KEY_ID, ANNUAL_KEY_SECRET and ANNUAL_WEBHOOK_SECRET. Never paste credentials into tracked files. Run `npm run check:env` then `npm start`. Open /workspace and select a business as owner. Use Annual plan to request a quote. Share its business ID with a separate platform administrator who uses Implementation and email confirmation. Test checkout opens the hosted payment link. Use Reconcile payment after returning. Only use synthetic data. No public ingress is required for manual reconciliation.

Enabling the flag initializes five new collections and indexes on startup. Review [schema inventory](ROUTES_AND_MODELS.md#phase-3-annual-test-mode) on a disposable copy first. No import, customer mapping, backfill, legacy order conversion or production migration. Watch for identity setup errors and verify /api/v1/session before use. To roll back, stop test traffic, reconcile outstanding test payments, cancel open links with the test provider, disable test webhooks, set ANNUAL_ENABLED=0, remove all three credentials and restart. Keep records and audits. Revert the release commit if a code rollback is needed. Do not drop collections.

## API contract

Prefix /api/v1. Owner root B = /businesses/:businessId/annual. Platform root A = /platform/businesses/:businessId/annual. Use the Phase 1 session, exact origin and CSRF header for JSON writes. All money is integer INR paise. Only platform admins with fresh step-up may use A. Only selected owners may manage B. Project permissions are checked independently.

| Method and path | Body or response |
|---|---|
| GET A or B | mode, policy, plans, deal, quotes newest first, documents, access |
| POST B/request | requirements, plan (starter or team). Creates the lead |
| POST A/quote | current version (initially 0), scope, terms, paise (100 through 100000000). Appends a version |
| POST B/accept | quoteId, agree true. Records actor and time |
| POST B/checkout | quoteId. Returns test linkId, url, mode, currency and paise from accepted version |
| POST A/reconcile or B/reconcile | Empty object. Reads gateway and returns verified and stage |
| POST A/implement then A/ready | Empty object. Requires verified payment then active implementation |
| POST B/launch | approve true after readiness. Starts one UTC calendar year, clamping leap day |
| POST B/renewal | enabled boolean. Preference only, never charges or shortens term |
| GET B/projects, POST B/projects | List for members, append name for editors and owners within limit |
| GET B/projects/export | Owner JSON export subject to time window |
| POST /webhooks/annual | Uncompressed raw JSON, X-Razorpay-Signature HMAC SHA-256. Returns 204 on handled, duplicate or ignored signed events |

Successful mutations normally return stage and version or the created record. Invalid input returns 400, invalid signature 401, forbidden operations 403, stale versions and payment mismatches 409, pending provider confirmation or unavailable gateway 503. Unknown browser payment fields fail validation. Never use a redirect as proof.

Use payment_link.paid, refund.processed and payment.refunded on a separately approved test endpoint only. Signed payment IDs resolve a single tenant for refund processing. Reconciliation verifies the remote link, tenant, quote reference, amount, currency and single captured payment. Replay identifiers are digests of signed bytes. Reordered events cannot restart the pipeline. Retry a timed-out creation with the same quote to recover by reference. If a reservation expires without a stored link, investigate the provider reference before intervention. Reconcile expired unpaid links before re-quoting. Reconcile after missed webhooks and for partial or delayed refunds. No background polling. Never edit payment totals. Test invoice, receipt and incremental credit records are available as JSON and are not tax invoices.

## Founder decisions pending

Proposed test defaults only. Starter allows 3 project records and Team 25. Quote lifetime is 14 days with at least 20 minutes needed for checkout. Link lifetime is at most 24 hours. Custom implementation within scope has no separate development fee. Owner-approved launch starts the year. Seven days of read-only grace follow expiry, then 30 more days of owner export, then no project access. No automatic deletion. Any verified refund suspends access pending review. Account access, personal tools and existing free notes remain independent.

Confirm prices, taxes, contract wording, start date, limits, refund handling, renewal communications, retention, grace and export durations before production. One agreement per business in this release. No automated collection, subsequent term purchase, self-service refund issuance or live billing. Future paid modules must enforce the same scoped entitlement checks. Production configuration rejects this integration.
