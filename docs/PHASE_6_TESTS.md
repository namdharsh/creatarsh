# Phase 6 verification record

Run on disposable Linux loopback fixtures with Node 24.22.3, npm 11.19.1, MongoDB Community 8.0.16, Chromium 156.0.8078.79 and Playwright 1.62.1. No live gateway, mail provider, object store, Render deployment, production DB or customer records used. Read [setup](PHASE_6.md), [gate status](IMPLEMENTATION_STATUS.md) and [six screenshots](design/README.md#phase-6).

The commands below were executed from the project root or a fresh checkout of the staged source. Output excerpts omit request logs, identifiers and runtime debug data. Exit 0 unless indicated. Monitoring intentionally sees readiness failures during startup, disabled services, injected errors and database shutdown.

## Setup and inventory

### npm ci --ignore-scripts --no-audit --no-fund

```text
added 108 packages in 1s
```

### npm run inventory

```text
12 operations v1 calls matched, 4 additional models.
22 portal v1 calls matched, 5 additional models and one public route.
5 storefront v1 endpoints, 2 additional models, 8 additional calls matched.
Default corporate mode has 133 explicit method/path pairs, 98 API pairs, 84 guarded, 0 under /api/v1, 25 models. 170 caller/method/path rows, 77 unmatched rows, 52 distinct unmatched method/path pairs. 50 opt-in v1 endpoints, 9 additional models, 45 workspace calls matched.
```

### npm audit --omit=dev --json

```text
{"info": 0, "low": 0, "moderate": 0, "high": 0, "critical": 0, "total": 0}
```

### npm --prefix server audit --omit=dev --json

```text
{"info": 0, "low": 0, "moderate": 0, "high": 0, "critical": 0, "total": 0}
```

The previous root audit reported two critical package findings against mongodb and mongoose. See [decisions](DECISIONS.md) for the dependency change. The audits are snapshots. They do not demonstrate that every security defect has been resolved.

## Regression, failure injection and recovery

### npm run test:mongo

```text
/ready 200
/api/public/content 200
/api/public/tools 200
/api/public/pricing 200
/api/customer/register 201
/api/customer/register 409
/api/customer/login 200
/api/manager/login 200
/api/customer/me 200
/api/customer/invoices 200
/api/customer/profile/export 200
/api/manager/dashboard 200
/api/manager/me 401
/api/customer/me 401
/api/customer/payments/razorpay/order 503
/api/manager/me 401
/api/customer/me 401
PASS: disposable database, registration, role separation, disabled users and disabled checkout.
```

### npm run test:identity

```text
/ready 200
PASS verification, replay, expiry, delivery failure, CSRF, rotating sessions
PASS personal isolation, altered URLs, foreign IDs, nested edits, export and mass assignment denial
PASS two owned workspaces, joining a third, recipient binding, revocation, role changes and concurrent last-owner protection
PASS independent platform privilege, step-up, no tenant override and logout
PASS remote session termination, recovery, replay denial and all-session invalidation
PASS idle and absolute session expiry
PASS recovery address throttling
PASS mapped enrollment, retired customer tokens and scoped compatibility
PASS explicit migration dry run, conflict, transaction, rerun and no inherited privileges
```

### npm run test:identity:mail

```text
PASS loopback SMTP handoff and verification fragment
```

### npm run test:storefront

```text
PASS fresh database CLI preflight created no storefront collections
/ready 200
PASS read-only preflight and initial version
PASS canonical public routes, aliases, tool files and CMS role separation
PASS CSRF, unsafe content, invalid references, draft privacy, protected preview and media
PASS approval and step-up, immediate publication without restart, display-only prices and audited rollback
PASS independent review, withdrawal, scheduled publish, duplicate workers, stale bases and role revocation
PASS media adapter filename, type, hash and fixed-origin controls with local fixture
```

### npm run test:annual

```text
/ready 200
PASS unreachable test gateway fails closed before retry
PASS expired unpaid checkout requires a new agreement
PASS scoped requests, immutable quote versions, agreement, server pricing, checkout retry
PASS forged callback, raw HMAC, wrong amount, duplicate and late events, gateway reconciliation
PASS payment gate, documents, implementation, launch, annual term, renewal off and plan limits
PASS read-only grace, export window, tenant-local expiry, refund hold and single credit
```

### npm run test:operations

```text
/ready 200
PASS opt-in, launch and module checks, CSRF, import preview, row errors and atomic rejection
PASS concurrent retry, server prices, mixed sale, stale revision, stock, partial receipt, expense and report reconciliation
PASS Starter directory limit is scoped to the business
PASS tenant isolation across URLs, export, nested references, role and platform boundaries
PASS concurrent sessions cannot oversell the last unit
PASS reversal constraints, audit trail, zero balances, module filtering, grace and export windows
```

### npm run test:portal

```text
/ready 200
PASS private draft, validation, scoped studio, step-up, publication and stale write denial
PASS delivery failure, rotation, replay, wrong recipient, unlinked denial, own invoices and private files
PASS order snapshots, appointment conflict, approved-only notices, opt-out, workflow and report checks
PASS distinct tenant schemas, rollback, slug collision, scoped references, revocation, audit and refund denial
```

### npm run test:care

```text
/ready 200
PASS CSRF, personal and two tenant queues, nested scope, platform separation, private export
PASS retention window, preview, hold, stale confirmation, redaction, audit, quotas, expired step-up
PASS admin bearer alone denied, mapped step-up reads, CSRF and financial mutation blocked
PASS legacy staff financial denials, unsafe CMS, password invalidation, oversized body
PERF live n=30 errors=0 p50/p95/max (ms) 0.76 1.66 2.06
PERF ready n=30 errors=0 p50/p95/max (ms) 1.06 2.52 2.75
PERF tenant queue n=30 errors=0 p50/p95/max (ms) 8.24 15.28 15.78
PASS encrypted restore, tamper rejection, full content + index digest, scoped filter {"collections":48,"documents":124,"indexes":113,"backupMs":65,"restoreAndVerifyMs":2564}
PASS disconnected database fails closed, liveness remains available
```

### npm run test:stage

```text
PASS local stage prior ready, workspace, anonymous boundary, data canary
PASS local stage candidate ready, workspace, anonymous boundary, data canary
PASS local stage rollback ready, workspace, anonymous boundary, data canary
```

### npm run test:identity:browser

```text
/ready 200
PASS desktop registration, verification, login, notes, business, invitation, viewer acceptance, switching, sessions, logout and recovery
PASS mobile registration, verification, login, notes, business, invitation, viewer acceptance, switching, sessions, logout and recovery
```

### npm run test:storefront:browser

```text
PASS fresh database CLI preflight created no storefront collections
/ready 200
PASS desktop keyboard, public catalogue, search, 100 templates, selection, editor and saved draft
PASS browser draft, private preview, independent approval, email confirmation, publish and rollback
PASS desktop enquiry, account dashboard and responsive admin
PASS mobile keyboard, public catalogue, search, 100 templates, selection, editor and saved draft
PASS mobile enquiry, account dashboard and responsive admin
```

### npm run test:annual:browser

```text
/ready 200
PASS desktop owner request, quote review and acceptance
PASS mobile owner request, quote review and acceptance
```

### npm run test:operations:browser

```text
/ready 200
PASS desktop setup, parties, catalogue, adjustment, mixed sale, payment, expense, reports, import errors and export
PASS mobile setup, parties, catalogue, adjustment, mixed sale, payment, expense, reports, import errors and export
```

### npm run test:portal:browser

```text
/ready 200
PASS desktop studio, private preview, publish, public page, invitation, claim, own invoice, support, notice and rollback
PASS mobile studio, private preview, publish, public page, invitation, claim, own invoice, support, notice and rollback
```

### npm run test:care:browser

```text
/ready 200
PASS desktop keyboard submit, labels, visible focus, live feedback, download
PASS desktop step-up, support response, no horizontal overflow, CSP or runtime errors
PASS desktop limited manager navigation and no persisted credentials
PASS mobile keyboard submit, labels, visible focus, live feedback, download
PASS mobile step-up, support response, no horizontal overflow, CSP or runtime errors
PASS mobile limited manager navigation and no persisted credentials
```

The performance run used one warm-up followed by 30 serial requests per route against the local HTTP server. The selected tenant had 11 synthetic cases. Nearest-rank p95 had a 1,500 ms smoke threshold. This measures local HTTP and database work. Network, aggregate capacity, cold starts, soak testing and real user latency remain unmeasured.

The recovery run used a fresh sibling DB on one disposable replica set, AES-256-GCM, a modified-byte negative test, full canonical data and index digest comparison, and a scoped read and write denial. The count includes every default _id index. Durations exclude server startup and hardware provisioning. These values cannot establish hosted recovery targets. The application rehearsal retained patched dependencies throughout.

## npm run verify · exit 1

check:env and check:syntax passed. The two smoke scripts passed. Unit counts below appear in order for test:phase0, test:identity:unit, test:storefront:unit and test:reliability. test:server failed. The inherited server suite is unchanged. All 34 failed names were already present in the 35 failures at the prior gate. The finance, payment-state, order and privacy admin guard check now passes.

```text
Environment examples agree and validate for local startup without a database.
Checked 118 JavaScript files.
PASS: Digital Tools page, server catalogue API, safe launch URLs, manager controls, first-run Resume Studio seed and integrated Resume Studio files.
PASS: required files, JavaScript syntax, DOM references, unique IDs, 100 templates, 10 layouts, 10 themes, page load order, form guard, print cleanup, autosave and template persistence.
ℹ pass 12
ℹ fail 0
ℹ pass 3
ℹ fail 0
ℹ pass 5
ℹ fail 0
ℹ pass 7
ℹ fail 0
FAIL admin APIs re-check active DB role and require administrator role
FAIL sensitive admin mutations write audit events and logs avoid raw IPs/secrets
FAIL admin role cannot be self-disabled or self-demoted; superadmin boundaries are enforced
FAIL admin data collections have query indexes and role bootstrap settings are documented in env example
FAIL ad campaigns require creative approval before activation and public delivery
FAIL campaign scheduling and placement are validated server-side
FAIL ad reports use aggregate daily metrics and do not persist visitor identifiers
FAIL admin UI supports creative review, campaign status, schedule and reports
FAIL public directory separates sponsored cards from organic listings and labels them clearly
FAIL business dashboard API routes require customer auth, database, and business membership
FAIL analytics schema indexes business and time; stores no IP or user-agent fields
FAIL public event collector accepts only defined aggregate event types and published businesses
FAIL store endpoints refuse access when module is disabled and orders are business-scoped
FAIL dashboard UI supports date filters, analytics, enquiries and conditional store screens
FAIL business onboarding routes require customer authentication and database readiness
FAIL business-scoped profile access checks membership server-side
FAIL unapproved drafts are not returned by public directory or detail endpoints
FAIL public profile response strips internal ownership and opt-out contact details
FAIL claim approval, corrections, removal and permission audit records exist
FAIL media uploads are authenticated, business-scoped and constrained to image formats
FAIL category values are controlled and input fields are validated
FAIL payment routes use server-side plans, provider verification, webhook signatures, idempotency and admin reconciliation
FAIL admin plan mutation is admin-authorized and audited
FAIL customer package page integrates Razorpay checkout without trusting callback as payment proof
FAIL business image uploads validate file signatures, not only client MIME type
FAIL publisher endpoints require manager auth except short-lived signed preview files
FAIL publisher only stores static assets privately and rejects runtime extensions
FAIL publisher supports versioned publish, rollback, unpublish and audit logs
FAIL manager includes publisher UI and static ZIP upload controls
FAIL SaaS storefront routes are served by the existing Express application
FAIL public catalogue APIs use active MongoDB products and handle database unavailability
FAIL public product APIs filter inactive plans on the server
FAIL storefront pages load product data from the existing public API
FAIL catalogue and product detail pages provide navigation and legal links
{"tests":72,"passed":38,"failed":34,"skipped":0,"cancelled":0}
```

The remaining assertions include security expectations for the older admin, upload, directory, payment, storefront, campaign and publisher contracts. Some of these routes are absent or retired. Reconcile them against the approved product scope and active route tests before treating CI as a release gate. No failure was skipped or changed to a pass.

## Not run

No separate JavaScript build or lint command is defined. Flutter clients were unchanged and were not rebuilt. No independent accessibility or penetration assessment, external alert acknowledgement, production backup or recovery, provider sandbox session, signed review, hosted release, founder-supervised pilots or business economics measurement took place.
