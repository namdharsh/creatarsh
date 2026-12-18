# Phase 6 · Operational readiness

**Release candidate for isolated validation. Production remains blocked.** See [gate evidence](IMPLEMENTATION_STATUS.md), [incident and release procedures](OPERATIONS_RUNBOOK.md) and [founder decisions](OWNER_REVIEW.md). The repository lacks docs/CREATARSH_MASTER_PLAN.md. The founder's Phase 6 request and actual Phase 5 checkout define this change.

## Use the candidate

Use Node 24.22.3, npm 11.19.1 and the root install. Use only disposable data. Run the following in a checkout that contains the Phase 5 commit for the rollback test.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm run check:syntax
npm run test:reliability
npm run test:care
npm run test:care:browser
npm run test:stage
npm run verify
```

The care and stage suites require mongod on PATH. The browser suite also needs the Playwright module and Chromium (CHROMIUM_PATH overrides /usr/bin/chromium). Use the existing [test setup](PHASE_1_OPERATIONS.md). The harness starts loopback-only processes, supplies synthetic credentials and ignores developer configuration. The browser captures [desktop and mobile evidence](design/README.md#phase-6). There is no payment network dependency. The legacy server contract suite in verify is still red.

For manual use, follow the [identity setup](PHASE_1_OPERATIONS.md) with an isolated MongoDB replica set, a private developer inbox, exact loopback origin and IDENTITY_ENABLED=1. Run `npm start` and open /workspace. Use Support & data in personal space or a selected business you own. Staff can read their own personal requests. No paid module is required to ask for help or export cases. The platform queue needs an independently granted platform admin and a five-minute email confirmation. Use the existing offline dry-run role procedure. Never grant platform privileges through a business membership. Keep the other feature flags off unless running their individual tests.

## Review of critical paths

| Surface | Controls and checks | Outstanding review |
|---|---|---|
| Identity | Verified accounts, session rotation and revocation, one-time recovery, exact origin and CSRF on v1 mutations. Password resets revoke sessions. Ten sessions per account with oldest removed under the login transaction. Legacy manager tokens check HS256, active DB role and session version. Password changes invalidate old tokens. | Prioritize migration off legacy bearer auth. Confirm independent factor and recovery policy for production admins. |
| Tenant and relationship | Session selection plus current membership, permission, tenant filter and nested reference checks. Customer links are separately claimed and revocable. Staff have no personal note access. Queue reads and updates use a fixed scope. Legacy project population now requires the same customer. | Require production data review for pre-existing invalid references and any manual identity mappings. |
| Payments | Annual checkout stays test-only. Amount from accepted immutable quotation, raw signed event, verified provider state, replay handling and reconciliation. Outage, forgery, wrong amount, duplicate, grace, expiry and refund tests run with synthetic provider responses. | Real provider sandbox, settlement reconciliation, agreement and tax review pending. |
| Files | Public CMS media uses reviewed bundled assets or content-addressed filenames at one configured HTTPS object origin, no redirects, MIME, size, signature and digest checks. The 4 MiB cap also applies during streaming. Personal note files require the owner. Public Resume Studio has a file allowlist in storefront mode. | No live bucket, off-site restore or object access policy was tested. Dormant publisher and archive modules remain unmounted. Keep private uploads outside web roots. |
| CMS | Opt-in schema validation, private drafts, independent reviewer, step-up, publication, version conflict checks and rollback. Legacy writes reject operator keys, nested dangerous keys, active markup and script URLs. Active manager writes require a recent login and an audit record. | Legacy website editing still lacks the full approval flow. Retire or migrate before broad rollout. Review all existing public content and origin policies. |
| Support | Only the selected owner or personal owner can file a case. Elevated platform admins see submitted content and case metadata. No account lookup, impersonation or universal business export. Access and state changes are audited. | Agree staffing, secure delivery, deletion policy and alert destinations before accepting real cases. |

### Compatibility changes

The corporate homepage remains the default. There is no separate customer deployment. Existing public web paths stay on https://creatarsh.in. Manager sessions live in memory and reload requires sign-in. The overview returns actual counts for services, FAQs and banners and a workspace availability flag. Finance, customer data and privacy records are excluded from ordinary manager navigation and permissions. Legacy sensitive routes require a recent (15-minute) legacy admin or superadmin bearer token, active linked platform admin, live elevated workspace session and CSRF on mutations. They fail closed when identity is off. ManagerEvent records authorized attempts with route templates and request IDs. An attempt is not proof of completion.

The old payment config is always disabled. The two legacy customer Razorpay payment POSTs and /api/webhooks/razorpay return 503. Authorized legacy writes for invoice creation, payment recording, order status, contract edits and quote edits return 410. Never route annual events to them. Existing historical records remain. A legacy booking is an enquiry only. Annual billing still refuses production configuration. See the [annual API](PHASE_3.md). No test or live gateway secrets belong in the release.

## API contracts

All paths in this table use /api/v1 and [identity session rules](IDENTITY_API.md). B stands for /businesses/:businessId. C stands for /personal/care or B/care. P stands for /platform/care for voluntarily submitted personal cases or /platform/businesses/:businessId/care for one tenant. Every P route and the reliability snapshot require platform admin plus step-up. P grants no access to underlying notes, tenant journals, private files or personal profile details.

| Method and path | Request and result |
|---|---|
| GET C or P | Optional active=1 or before=lowercase 24-hex ID, combinable. Returns cases and nextBefore, descending ID order, 25 per page. The client must stay in the same scope. |
| POST C | Supply kind (support, export or retention), subject (1–100) and message (1–1600). Returns id. An open case is a request for human review. |
| GET C/export | Optional before cursor. Returns attachment JSON with schema, exportedAt, workspace, cases and nextBefore. Includes name and email for the personal owner or the selected business ID. Fetch every page until nextBefore is null. |
| POST P/:id | Supply op and current integer revision. For reply include status (in_progress or resolved) and reply of 1–1600 characters. Replaces the public response. Resolved cases cannot be reopened. Hold and release use op values hold and release. |
| POST P/:id with op preview | Returns eligible, fields and canApply. Eligible test cases receive a confirmation tied to the case, revision, admin and session. Preview writes an audit event only. |
| POST P/:id with op apply | Also send confirmation. Rechecks time, hold, version, scope and authorization. Production refuses. Success returns the new revision. |
| GET /platform/reliability | Since-start counters by system area, current in-flight requests and latest 30 alerts. No raw requests, identities, tenant identifiers or user text. |

Unknown input returns 400. Authentication failures use 401 or 403. Hidden or foreign IDs in a scoped lookup use 404. Stale requests and holds use 409. Large or encoded inputs use 413 or 415. Throttling uses 429 and capacity exhaustion uses 503. Success returns 200 JSON. Avoid blind retries of mutations after connection loss. Refresh and compare the case revision first.

### Export and retention procedure

1. Confirm the requester through the signed-in workspace. Verify the appropriate business authority, scope, jurisdiction and applicable holds. Keep proof outside case text. Never request secrets or customer files in a support case.
2. Download cases and profile via Support & data. Use Notes → Export JSON for owner-scoped notes, [annual projects](PHASE_3.md) and [operations](PHASE_4.md) for tenant data within entitlement. Personal customer views are limited to current verified links. The compatibility profile export has a 4 MiB and 1,000 records per set budget with 413 on overflow. No partial success is returned.
3. For an assisted request, record the selected scope, permitted categories, approver, requester verification, deadline and delivery receipt privately. Use an authorized, short-lived private storage link if required. Recheck authorization before release. Never attach a raw database dump or post private payloads in replies. Resolve only after delivery or an explained denial. Paginated exports are live reads. Quiesce writes and reconcile counts for a formal snapshot.
4. The proposed support rule is 90 days after resolution. Put disputed cases on hold first. In an isolated test, preview, review the listed fields and explicitly confirm one eligible case. This clears subject, message and reply, retains minimal case and scope metadata and records the audit. New holds and updates invalidate old confirmation. There is no scheduled purge. This test operation is irreversible through the UI.
5. A retention request never automatically deletes other records. Review the [privacy matrix](OWNER_REVIEW.md) with the owner and specialists. Track backup expiry and reapply holds and authorized redactions after a recovery. The API has no production deletion switch.

## Resource limits

| Boundary | Enforced behavior |
|---|---|
| Process | MAX_INFLIGHT defaults to 80, range 4–500. Excess requests return 503 with Retry-After. Health probes remain available. Mongo pool 25, queue wait 3 s, server selection 5 s. HTTP header and body reception timeouts 10 s and 30 s. |
| IP and credential | Separate legacy and v1 limits of 300 per 15 minutes, public leads 20, legacy auth 30, customer profile export 6, care create and export share 40. Smaller auth and mail limits remain. Up to 4,096 keys per limiter. Check proxy trust before use. |
| Body | JSON 16 KiB by default for v1. CMS revision 172 KiB, operational batch 96 KiB, raw annual event 128 KiB, legacy JSON 192 KiB and form 32 KiB with 100 parameters. Compressed API input rejected. |
| Workspace | 50 active memberships per user, 100 pending invitations per tenant, 500 notes per scope, 100 comments per note. Ten unresolved and 20 new cases per rolling day per scope. Existing business plan limits still apply. |
| Versions | Tenant studio blocks new drafts at version counter 1,000. Storefront blocks new drafts above sequence 5,000. Rollback is reserved and prior versions remain. Escalate capacity review before reaching the limit. |

These are reversible pilot defaults. Existing over-limit data is retained. Review memory, abuse and database growth with realistic volumes. Process-local controls reset on restart. Before scaling horizontally, share rate and alert state, review scheduled work and remeasure capacity.
