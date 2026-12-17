# Phase 2 test evidence

The clean local checkout and origin/main both resolved to f25e0c43a049 before implementation. On that baseline, npm run test:identity exited 0. npm run verify exited 1 with 37 of 72 inherited server tests passing. A line-by-line comparison of the 35 failing names found no changes after this phase. See [previous evidence](PHASE_1_TESTS.md).

## Environment and results

Node 24.22.3, npm 11.19.1, mongod 8.0.16, Playwright 1.62.1 and Chromium 156.0.8078.79. Database tests used isolated loopback processes. Browser tests blocked non-local network access and used synthetic users. A separate run in a fresh directory populated from the Git index used npm ci --ignore-scripts --no-audit --no-fund and installed 109 packages. The storefront unit, integration and browser suites passed again there.

| Command | Exit | Result |
|---|---:|---|
| npm run test:storefront:unit | 0 | 5 passed, including schema, SEO, privacy and escaping |
| npm run test:storefront | 0 | Disposable replica set, real HTTP, dry-run, authorization, publication, concurrency, media and rollback |
| npm run test:storefront:browser | 0 | Desktop and mobile signup-backed sessions, keyboard access, tool selection and retention, contact, account, approval and rollback. [20 screenshots](design/README.md) |
| npm run test:identity | 0 | Identity, revocation, isolation, session and migration regression suite |
| npm run test:identity:browser | 0 | Both viewport runs. Screenshots redirected outside the release with PHASE1_SCREENSHOTS to keep prior evidence intact |
| npm run test:identity:mail | 0 | SMTP transport to a loopback inbox |
| npm run test:mongo | 0 | Existing default-mode smoke test |
| npm run inventory | 0 | All 8 added client call templates matched |
| npm run verify | 1 | 81 JavaScript files parsed, examples, tools and 20 unit/foundation checks passed. Same 35 inherited failures |
| npm audit --omit=dev --json | 1 | 2 critical entries in mongodb and mongoose. No other severity entries. No change to dependencies |

The scheduler test calls the same due-job function as the application timer with duplicate workers and real transaction conflicts. It checks replacement of stale pending releases and revocation before activation. Hosted wake-up timing was not tested. The storage adapter uses a local PNG response and failure fixtures. External object delivery and external SMTP were not tested. The contact test writes to a disposable database. The plan test checks that ServicePackage price and bookingAmount stay unchanged. No payment operation was performed.

Browser coverage includes keyboard Skip to content, menu open, Escape, keyboard navigation, search and a template selection. The suite checks the 100-card gallery, editing, autosave, page reload and changing an existing draft’s template. It does not exercise an OS print dialog. A 534 px document overflow at a 390 px viewport was detected during the first pass and fixed. Full assistive-technology certification, Flutter builds, remote CI, a Render deployment and production data were outside the run. There are no separate lint or compilation scripts.

## Captured command output


### npm run inventory

~~~text
> creatarsh@1.0.0 inventory
> node scripts/inventory.js

5 storefront v1 endpoints, 2 additional models, 8 additional calls matched.
Default corporate mode has 133 explicit method/path pairs, 98 API pairs, 84 guarded, 0 under /api/v1, 24 models. 170 caller/method/path rows, 77 unmatched rows, 52 distinct unmatched method/path pairs. 39 opt-in v1 endpoints, 8 additional models, 34 workspace calls matched.
~~~

### npm run test:storefront

~~~text
> creatarsh@1.0.0 test:storefront
> node tests/local-mongo.js --phase2

PASS fresh database CLI preflight created no storefront collections
MongoDB connected
/ready 200
PASS read-only preflight and initial version
PASS canonical public routes, aliases, tool files and CMS role separation
PASS CSRF, unsafe content, invalid references, draft privacy, protected preview and media
PASS approval and step-up, immediate publication without restart, display-only prices and audited rollback
PASS independent review, withdrawal, scheduled publish, duplicate workers, stale bases and role revocation
PASS media adapter filename, type, hash and fixed-origin controls with local fixture
MongoDB disconnected
~~~

### npm run test:storefront:browser

~~~text
> creatarsh@1.0.0 test:storefront:browser
> node tests/local-mongo.js --phase2 --browser

PASS fresh database CLI preflight created no storefront collections
MongoDB connected
/ready 200
PASS desktop keyboard, public catalogue, search, 100 templates, selection, editor and saved draft
PASS browser draft, private preview, independent approval, email confirmation, publish and rollback
PASS desktop enquiry, account dashboard and responsive admin
PASS mobile keyboard, public catalogue, search, 100 templates, selection, editor and saved draft
PASS mobile enquiry, account dashboard and responsive admin
MongoDB disconnected
~~~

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

Checked 81 JavaScript files.

> creatarsh@1.0.0 test
> npm run test:tools && npm run test:resume && npm run test:phase0 && npm run test:identity:unit && npm run test:storefront:unit && npm run test:server


> creatarsh@1.0.0 test:tools
> node tests/digital-tools-smoke.js

PASS: Digital Tools page, server catalogue API, safe launch URLs, manager controls, first-run Resume Studio seed and integrated Resume Studio files.

> creatarsh@1.0.0 test:resume
> node customer/tools/resume/tests/smoke-test.js

PASS: required files, JavaScript syntax, DOM references, unique IDs, 100 templates, 10 layouts, 10 themes, page load order, form guard, print cleanup, autosave and template persistence.

> creatarsh@1.0.0 test:phase0
> node --test tests/phase0.test.js tests/corporate.test.js

✔ corporate website remains the default and manager has no redirect loop (76.980584ms)
✔ legacy page preview cannot be enabled in production (0.330155ms)
✔ configuration rejects unsafe combinations without echoing inputs (2.100628ms)
✔ live is independent of readiness and protected API results are non-cacheable (57.46132ms)
✔ every customer/manager guarded route rejects anonymous requests (85.674649ms)
✔ manager rejects invalid or wrong-type sessions and fails closed with DB offline (9.285311ms)
✔ customer rejects invalid or wrong-type sessions and fails closed with DB offline (6.284018ms)
✔ strict origins, malformed JSON and missing webhook configuration (22.915089ms)
✔ tools shell and assets are served with proper types (7.348053ms)
✔ authentication throttle is enforced by the actual app (141.495444ms)
✔ browser clients never retry against external API hosts (1.92164ms)
✔ service worker ignores authenticated and API requests (2.750432ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1190.949611

> creatarsh@1.0.0 test:identity:unit
> node --test tests/identity-config.test.js

✔ workspace rollout requires exact origin, database and production mail configuration (2.034319ms)
✔ production cookie uses the host prefix, TLS and an absolute lifetime (1.424925ms)
✔ input contracts reject unknown fields, query operators and bcrypt truncation (0.494061ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 243.643768

> creatarsh@1.0.0 test:storefront:unit
> node --test tests/storefront.test.js

✔ storefront defaults off and rejects unsafe activation or media origins (2.000588ms)
✔ all starter pages have one H1, a canonical link and no inline script (5.441124ms)
✔ search escapes user input and rejects operator objects (0.483725ms)
✔ allowlisted schema excludes executable settings and payment authority (3.149811ms)
✔ preview remains on private routes and carries no live metadata or enquiry action (0.610005ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 89.844713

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
