# Phase 1 verification record

The starting branch was main at 355fbfe. A clean runtime check on that baseline parsed 50 JavaScript files, passed both tool checks and 12 foundation tests, and passed 37 of 72 inherited tests. The 35 failing names were identical in the final run. The original disposable MongoDB smoke suite passed before and after implementation. The [Phase 0 report](PHASE_0_STATUS.md) records the missing master plan, Flutter findings and historical gaps.

## Commands and outcomes

All commands ran from the repository root using Node 24.22.3 and npm 11.19.1. Integration checks used a local mongod 8.0.16 on PATH and synthetic records. Browser checks used Playwright 1.62.1 and Chromium 156.0.8078.79. Each workspace test launched a fresh loopback replica set. Browser traffic was restricted to the local origin. The mail adapter was tested separately against an in-process SMTP listener. No external mail, Render instance, production database or live payment provider was involved.

| Command | Exit | Observed result |
|---|---:|---|
| npm ci --ignore-scripts --no-audit --no-fund | 0 | 109 packages installed |
| npm ci --ignore-scripts --no-audit --no-fund with the server manifest and lock in a separate directory | 0 | 108 packages installed |
| npm run inventory | 0 | 39 opt-in v1 pairs, 8 additional models, 34 reviewed UI calls matched |
| npm run verify | 1 | Environment, syntax, tools, resume, 12 foundation and 3 identity unit checks passed. 35 inherited failures remain |
| npm run test:mongo | 0 | Existing customer and manager smoke tests passed with identity disabled |
| npm run test:identity | 0 | Real HTTP and MongoDB transactions, standalone CLI dry-run and apply on test data, repeated apply through service, no production mapping |
| npm run test:identity:mail | 0 | Local SMTP handoff including the verification link |
| npm run test:identity:browser | 0 | Desktop and mobile flows, [8 screenshots](design/README.md) |
| npm audit --omit=dev --json | 1 | 2 critical entries in mongodb and mongoose, unchanged from baseline |

There are no separate JavaScript lint or compilation targets. Flutter source and locks are unchanged. Flutter tests and analyzer were not rerun in Phase 1. GitHub-hosted CI was not used for these results. The previous report lists 13 Flutter analyzer information findings. A full driver upgrade needs compatibility review. No forced dependency fixes were applied.

## Recorded output

The sections below preserve local command results. Machine-specific launch paths, credentials and message contents are excluded. See the [operations guide](PHASE_1_OPERATIONS.md) to reproduce them.

### npm run test:identity

~~~text
> creatarsh@1.0.0 test:identity
> node tests/local-mongo.js --phase1

MongoDB connected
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
MongoDB disconnected
~~~

### npm run test:identity:browser

~~~text
> creatarsh@1.0.0 test:identity:browser
> node tests/local-mongo.js --phase1 --browser

MongoDB connected
/ready 200
PASS desktop registration, verification, login, notes, business, invitation, viewer acceptance, switching, sessions, logout and recovery
PASS mobile registration, verification, login, notes, business, invitation, viewer acceptance, switching, sessions, logout and recovery
MongoDB disconnected
~~~

### npm run test:identity:mail

~~~text
> creatarsh@1.0.0 test:identity:mail
> node tests/identity-mail.js

PASS loopback SMTP handoff and verification fragment
~~~

### npm run test:mongo

~~~text
> creatarsh@1.0.0 test:mongo
> node tests/local-mongo.js

MongoDB connected
/ready 200
/api/public/content 200
/api/public/tools 200
/api/public/pricing 200
/api/customer/register 201
/api/customer/register 409
/api/customer/login 200
/api/manager/login 200
/api/customer/me 200
/api/manager/dashboard 200
/api/manager/me 401
/api/customer/me 401
/api/customer/payments/razorpay/order 503
/api/manager/me 401
/api/customer/me 401
PASS: disposable database, registration, role separation, disabled users and disabled checkout.
MongoDB disconnected
~~~

### npm run verify

~~~text
> creatarsh@1.0.0 verify
> npm run check:env && npm run check:syntax && npm test


> creatarsh@1.0.0 check:env
> node scripts/check-env.js

Environment examples agree and validate for local startup without a database.

> creatarsh@1.0.0 check:syntax
> node scripts/check-syntax.js

Checked 67 JavaScript files.

> creatarsh@1.0.0 test
> npm run test:tools && npm run test:resume && npm run test:phase0 && npm run test:identity:unit && npm run test:server


> creatarsh@1.0.0 test:tools
> node tests/digital-tools-smoke.js

PASS: Digital Tools page, server catalogue API, safe launch URLs, manager controls, first-run Resume Studio seed and integrated Resume Studio files.

> creatarsh@1.0.0 test:resume
> node customer/tools/resume/tests/smoke-test.js

PASS: required files, JavaScript syntax, DOM references, unique IDs, 100 templates, 10 layouts, 10 themes, page load order, form guard, print cleanup, autosave and template persistence.

> creatarsh@1.0.0 test:phase0
> node --test tests/phase0.test.js tests/corporate.test.js

✔ corporate website remains the default and manager has no redirect loop (95.35863ms)
✔ legacy page preview cannot be enabled in production (0.444125ms)
✔ configuration rejects unsafe combinations without echoing inputs (1.542211ms)
✔ live is independent of readiness and protected API results are non-cacheable (62.544446ms)
✔ every customer/manager guarded route rejects anonymous requests (71.701307ms)
✔ manager rejects invalid or wrong-type sessions and fails closed with DB offline (8.215797ms)
✔ customer rejects invalid or wrong-type sessions and fails closed with DB offline (4.476847ms)
✔ strict origins, malformed JSON and missing webhook configuration (32.84821ms)
✔ tools shell and assets are served with proper types (14.694527ms)
✔ authentication throttle is enforced by the actual app (38.722385ms)
✔ browser clients never retry against external API hosts (2.423511ms)
✔ service worker ignores authenticated and API requests (2.869168ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1075.224958

> creatarsh@1.0.0 test:identity:unit
> node --test tests/identity-config.test.js

✔ workspace rollout requires exact origin, database and production mail configuration (4.198289ms)
✔ production cookie uses the host prefix, TLS and an absolute lifetime (2.215359ms)
✔ input contracts reject unknown fields, query operators and bcrypt truncation (0.741321ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 311.39988

> creatarsh@1.0.0 test:server
> node --test --test-reporter=./scripts/test-summary.js server/test/*.test.js

FAIL admin APIs re-check active DB role and require administrator role
PASS admin dashboard exposes requested operational sections and uses shared API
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
PASS directory pagination applies safe defaults
PASS directory pagination clamps page and page size
PASS directory only queries published listings
PASS directory filters category, city and valid PIN
PASS directory search and geolocation are bounded
PASS discovery UI includes accessible location, search and results states
PASS business page template supports per-business SEO metadata
PASS discovery page has no hardcoded business records
FAIL business onboarding routes require customer authentication and database readiness
FAIL business-scoped profile access checks membership server-side
FAIL unapproved drafts are not returned by public directory or detail endpoints
FAIL public profile response strips internal ownership and opt-out contact details
FAIL claim approval, corrections, removal and permission audit records exist
FAIL media uploads are authenticated, business-scoped and constrained to image formats
FAIL category values are controlled and input fields are validated
PASS config accepts development defaults and parses origins
PASS config rejects invalid ports and malformed origins
PASS production config requires database, allowed origins and strong auth secrets
PASS logger redacts secret-like keys recursively
PASS request validation helper rejects non-object JSON sections
PASS rate limiter blocks requests beyond configured maximum
PASS central error handler returns consistent safe JSON
PASS health routes expose liveness and database-dependent readiness
PASS checkout signature accepts only the exact order|payment HMAC
PASS webhook signature is checked against exact raw request bytes
PASS amount conversion is precise and rejects invalid values
FAIL payment routes use server-side plans, provider verification, webhook signatures, idempotency and admin reconciliation
FAIL admin plan mutation is admin-authorized and audited
FAIL customer package page integrates Razorpay checkout without trusting callback as payment proof
PASS new manager and customer sessions have shorter defaults
PASS manager authorization fails closed when database cannot validate active account
PASS customer authorization fails closed when database cannot validate active account
FAIL finance, payment-state, order and privacy routes require admin authorization
FAIL business image uploads validate file signatures, not only client MIME type
PASS production CORS remains allowlisted and does not use wildcard origin
PASS rate limiting limitation is explicit for multi-instance deployments
FAIL publisher endpoints require manager auth except short-lived signed preview files
FAIL publisher only stores static assets privately and rejects runtime extensions
FAIL publisher supports versioned publish, rollback, unpublish and audit logs
FAIL manager includes publisher UI and static ZIP upload controls
FAIL SaaS storefront routes are served by the existing Express application
FAIL public catalogue APIs use active MongoDB products and handle database unavailability
FAIL public product APIs filter inactive plans on the server
FAIL storefront pages load product data from the existing public API
PASS storefront escapes product and FAQ content before inserting HTML
FAIL catalogue and product detail pages provide navigation and legal links
PASS accepts a valid static site ZIP and returns a content manifest
PASS rejects traversal and absolute paths
PASS rejects server-side code and unsupported file types
PASS rejects dangerous active content and remote scripts
PASS requires root index.html and limits compressed archive size
PASS published path resolver blocks traversal, encoded traversal and hidden files
PASS CSP prevents network exfiltration and arbitrary frames
PASS rejects case-colliding paths and unpacked archive bombs
PASS rewrites preview CSS assets to signed private preview URLs
PASS rejects symbolic links in ZIP metadata
PASS rejects package manifests that imply a runtime build or server project
{"tests":72,"passed":37,"failed":35,"skipped":0,"cancelled":0}
~~~
