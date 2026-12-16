# Corporate main integration on d744830

The newer corporate website preserves its public redirects. The current checks supersede the earlier upload results below. npm ci --ignore-scripts --no-audit --no-fund added 108 packages. npm run inventory reported 133 explicit pairs including 98 API pairs, zero v1 routes and 24 models. npm run test:mongo passed using local disposable MongoDB 8.0.16. Chromium desktop and mobile checked the homepage, manager login and overview. Manager form login and opening the CMS editor passed. No external writes.

npm run verify exited 1. JavaScript syntax passed for 50 files, both tools smoke checks passed and 12/12 foundation tests passed. The inherited suite reported 37 passed, 35 failed, zero skipped. The one extra failed assertion expects storefront login and legal links on the corporate homepage. The remaining failures are unchanged.

## Upload evidence only

### Phase 0 test evidence

All tests ran locally on Debian x86_64, Node 24.22.3 and npm 11.19.1. The original root had no lock. The first npm install failed with ENOENT for the default cache. Setting npm_config_cache to a writable work directory outside the project allowed installation. The final lock is the first verified resolution, not a reconstruction of unknown deployed versions.

## Commands and observed outcomes

| Command | Result |
|---|---|
| git status -sb and git rev-parse HEAD | Clean main at 0d2df6f in the filtered extraction |
| npm install --ignore-scripts --no-audit --no-fund | 108 packages added at root for initial tests |
| npm ci --ignore-scripts --no-audit --no-fund | PASS from root lock, 108 packages |
| npm --prefix server ci --ignore-scripts --no-audit --no-fund | PASS from compatibility lock, 107 packages |
| npm run verify, original | FAIL, Missing script: verify |
| node scripts/check-syntax.js | PASS, 39 original JS files, 47 after extending coverage |
| npm run test:tools | PASS before and after, source/structure assertions only |
| node customer/tools/resume/tests/smoke-test.js | PASS before and after, includes template and DOM checks |
| node --test --test-reporter=tap server/test/*.test.js | FAIL, 34/72 passed before, 38/72 after. No skips or cancellations. |
| npm run test:phase0 | PASS, 10 tests. All 84 guarded route entries rejected anonymous access. |
| npm run test:mongo | PASS, disposable mongod 8.0.16, results below |
| npm run inventory | PASS, 137 explicit routes including 98 API method/path pairs, 24 models |
| npm run verify, final | FAIL, exit 1, remaining 34 server failures. No original tests removed or relaxed. |
| npm audit --omit=dev and npm --prefix server audit --omit=dev | FAIL, two critical entries each, same driver chain |
| git diff --check | PASS |
| Flutter tests on 3.50.3 stable | PASS, 7/7. Analysis findings below. |
| JavaScript bundle build and dedicated JS lint | NOT RUN, no such scripts or build system in this checkout |
| Provider checkout, deployed environment, mobile APK/iOS build and hardware tests | NOT RUN. No live keys or deployment authorization. No complete platform scaffolds. |

## Interpretation

The original route registry was inspected with listen intercepted and no DB. It had 131 explicit method/path pairs, 96 API pairs, 24 models and no v1 mounts. Comparing the actual stacks found six additions and no removed paths. Startup checks used a separate unconfigured process and a disposable loopback MongoDB. The uploaded listener was forced to loopback by the test harness. The revised entry point binds locally by default. See [design references](design/README.md) for browser conditions. Form submissions for both login pages reached the local account and manager overview.

The inherited suite largely checks source strings and helper functions. Passing a helper does not establish that the server mounts it. The four recovered assertions cover health aliases, shorter JWT defaults and database-backed customer and manager checks. Remaining failures concern admin, advertising, business membership and onboarding, payment reconciliation, finance authority, media checks, publishing and the alternate storefront. Missing endpoints remain unavailable. There is no implemented tenant or relationship boundary to test for positive cross-workspace behavior.

## Existing suite by test

Sanitized from the TAP result lines. Assertion bodies that duplicate source are omitted.

| Original | Phase 0 | Test |
|---|---|---|
| FAIL | FAIL | admin APIs re-check active DB role and require administrator role |
| PASS | PASS | admin dashboard exposes requested operational sections and uses shared API |
| FAIL | FAIL | sensitive admin mutations write audit events and logs avoid raw IPs/secrets |
| FAIL | FAIL | admin role cannot be self-disabled or self-demoted; superadmin boundaries are enforced |
| FAIL | FAIL | admin data collections have query indexes and role bootstrap settings are documented in env example |
| FAIL | FAIL | ad campaigns require creative approval before activation and public delivery |
| FAIL | FAIL | campaign scheduling and placement are validated server-side |
| FAIL | FAIL | ad reports use aggregate daily metrics and do not persist visitor identifiers |
| FAIL | FAIL | admin UI supports creative review, campaign status, schedule and reports |
| FAIL | FAIL | public directory separates sponsored cards from organic listings and labels them clearly |
| FAIL | FAIL | business dashboard API routes require customer auth, database, and business membership |
| FAIL | FAIL | analytics schema indexes business and time; stores no IP or user-agent fields |
| FAIL | FAIL | public event collector accepts only defined aggregate event types and published businesses |
| FAIL | FAIL | store endpoints refuse access when module is disabled and orders are business-scoped |
| FAIL | FAIL | dashboard UI supports date filters, analytics, enquiries and conditional store screens |
| PASS | PASS | directory pagination applies safe defaults |
| PASS | PASS | directory pagination clamps page and page size |
| PASS | PASS | directory only queries published listings |
| PASS | PASS | directory filters category, city and valid PIN |
| PASS | PASS | directory search and geolocation are bounded |
| PASS | PASS | discovery UI includes accessible location, search and results states |
| PASS | PASS | business page template supports per-business SEO metadata |
| PASS | PASS | discovery page has no hardcoded business records |
| FAIL | FAIL | business onboarding routes require customer authentication and database readiness |
| FAIL | FAIL | business-scoped profile access checks membership server-side |
| FAIL | FAIL | unapproved drafts are not returned by public directory or detail endpoints |
| FAIL | FAIL | public profile response strips internal ownership and opt-out contact details |
| FAIL | FAIL | claim approval, corrections, removal and permission audit records exist |
| FAIL | FAIL | media uploads are authenticated, business-scoped and constrained to image formats |
| FAIL | FAIL | category values are controlled and input fields are validated |
| PASS | PASS | config accepts development defaults and parses origins |
| PASS | PASS | config rejects invalid ports and malformed origins |
| PASS | PASS | production config requires database, allowed origins and strong auth secrets |
| PASS | PASS | logger redacts secret-like keys recursively |
| PASS | PASS | request validation helper rejects non-object JSON sections |
| PASS | PASS | rate limiter blocks requests beyond configured maximum |
| PASS | PASS | central error handler returns consistent safe JSON |
| FAIL | PASS | health routes expose liveness and database-dependent readiness |
| PASS | PASS | checkout signature accepts only the exact order|payment HMAC |
| PASS | PASS | webhook signature is checked against exact raw request bytes |
| PASS | PASS | amount conversion is precise and rejects invalid values |
| FAIL | FAIL | payment routes use server-side plans, provider verification, webhook signatures, idempotency and admin reconciliation |
| FAIL | FAIL | admin plan mutation is admin-authorized and audited |
| FAIL | FAIL | customer package page integrates Razorpay checkout without trusting callback as payment proof |
| FAIL | PASS | new manager and customer sessions have shorter defaults |
| FAIL | PASS | manager authorization fails closed when database cannot validate active account |
| FAIL | PASS | customer authorization fails closed when database cannot validate active account |
| FAIL | FAIL | finance, payment-state, order and privacy routes require admin authorization |
| FAIL | FAIL | business image uploads validate file signatures, not only client MIME type |
| PASS | PASS | production CORS remains allowlisted and does not use wildcard origin |
| PASS | PASS | rate limiting limitation is explicit for multi-instance deployments |
| FAIL | FAIL | publisher endpoints require manager auth except short-lived signed preview files |
| FAIL | FAIL | publisher only stores static assets privately and rejects runtime extensions |
| FAIL | FAIL | publisher supports versioned publish, rollback, unpublish and audit logs |
| FAIL | FAIL | manager includes publisher UI and static ZIP upload controls |
| FAIL | FAIL | SaaS storefront routes are served by the existing Express application |
| FAIL | FAIL | public catalogue APIs use active MongoDB products and handle database unavailability |
| FAIL | FAIL | public product APIs filter inactive plans on the server |
| FAIL | FAIL | storefront pages load product data from the existing public API |
| PASS | PASS | storefront escapes product and FAQ content before inserting HTML |
| PASS | PASS | catalogue and product detail pages provide navigation and legal links |
| PASS | PASS | accepts a valid static site ZIP and returns a content manifest |
| PASS | PASS | rejects traversal and absolute paths |
| PASS | PASS | rejects server-side code and unsupported file types |
| PASS | PASS | rejects dangerous active content and remote scripts |
| PASS | PASS | requires root index.html and limits compressed archive size |
| PASS | PASS | published path resolver blocks traversal, encoded traversal and hidden files |
| PASS | PASS | CSP prevents network exfiltration and arbitrary frames |
| PASS | PASS | rejects case-colliding paths and unpacked archive bombs |
| PASS | PASS | rewrites preview CSS assets to signed private preview URLs |
| PASS | PASS | rejects symbolic links in ZIP metadata |
| PASS | PASS | rejects package manifests that imply a runtime build or server project |

## Flutter

The system initially lacked Flutter and mongod. Official SDK and database archives were downloaded outside the project and verified against published SHA-256 values. An initial Flutter 3.24.5 run passed business and customer tests, three each, but admin failed to compile. Screen analysis also found unmatched delimiters in all three clients, a business label type error, and newer framework APIs unavailable in that older SDK. Narrow syntax, callback and type fixes were made. The tested lock target is Flutter 3.50.3 with Dart 3.14.3.

From each app directory, flutter pub get --enforce-lockfile succeeded, followed by flutter test --no-pub --reporter expanded and flutter analyze --no-pub. Strict analysis exited nonzero for informational deprecations of material.dart, plus braces and const suggestions in business. No analyzer error or warning remained. No lint rule was relaxed.

| Client | Tests passed | Analyzer info |
|---|---:|---:|
| admin | 1 | 2 |
| business | 3 | 8 |
| customer | 3 | 3 |

## Selected command output

### Disposable Mongo integration

```text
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
```

### Browser and startup checks before

```text
no-db /api/health 200
no-db /api/health/live 404
no-db /ready 404
no-db /api/public/tools 503
no-db /api/public/pricing 503
no-db /api/v1/businesses/mine 404
no-db /api/manager/me 401
no-db /api/customer/me 401
no-db /products 404
no-db /business-dashboard 404
no-db /tools/tools.css 404
no-db /tools/tools.js 404
no-db /business-dashboard.css 404
no-db /business-dashboard.js 404
no-db /admin 404
mongo /api/public/tools 200
mongo /api/public/pricing 200
mongo /api/public/content 200
mongo /api/public/products 404
/api/customer/register 201
/api/customer/login 200
/api/manager/login 200
manager /api/customer/me 401
manager /api/manager/me 200
manager /api/manager/dashboard 200
manager /api/customer/tickets 404
manager /api/customer/orders 404
customer /api/customer/me 200
customer /api/manager/me 401
customer /api/manager/dashboard 401
customer /api/customer/tickets 404
customer /api/customer/orders 404
JS error ReferenceError
desktop home 200 / 1440
desktop login 200 /login 1440
JS error ReferenceError
desktop catalogue 200 /services 1440
JS error ReferenceError
desktop plans 200 /buy 1440
HTTP 404 /api/public/products
desktop products 200 /customer/products.html 1440
HTTP 404 /tools/tools.js
desktop tools 200 /tools 1440
desktop resume 200 /tools/resume/ 1440
JS error ReferenceError
HTTP 404 /api/customer/orders
HTTP 404 /api/customer/tickets
desktop account 200 /account 1440
HTTP 404 /business-dashboard.js
desktop business 200 /customer/business-dashboard.html 1440
desktop dashboard 200 /manager/ 1440
JS error ReferenceError
mobile home 200 / 390
mobile login 200 /login 390
JS error ReferenceError
mobile catalogue 200 /services 390
JS error ReferenceError
mobile plans 200 /buy 390
HTTP 404 /api/public/products
mobile products 200 /customer/products.html 390
HTTP 404 /tools/tools.js
mobile tools 200 /tools 390
mobile resume 200 /tools/resume/ 534
JS error ReferenceError
HTTP 404 /api/customer/orders
HTTP 404 /api/customer/tickets
mobile account 200 /account 390
HTTP 404 /business-dashboard.js
mobile business 200 /customer/business-dashboard.html 390
mobile dashboard 200 /manager/ 390
```

### Browser and startup checks after

```text
no-db /api/health 200
no-db /api/health/live 200
no-db /ready 503
no-db /api/public/tools 503
no-db /api/public/pricing 503
no-db /api/v1/businesses/mine 404
no-db /api/manager/me 401
no-db /api/customer/me 401
no-db /products 404
no-db /business-dashboard 404
no-db /tools/tools.css 200
no-db /tools/tools.js 200
no-db /business-dashboard.css 404
no-db /business-dashboard.js 404
no-db /admin 404
mongo /ready 200
mongo /api/public/tools 200
mongo /api/public/pricing 200
mongo /api/public/content 200
mongo /api/public/products 404
/api/customer/register 201
/api/customer/login 200
/api/manager/login 200
manager /api/customer/me 401
manager /api/manager/me 200
manager /api/manager/dashboard 200
manager /api/customer/tickets 404
manager /api/customer/orders 404
customer /api/customer/me 200
customer /api/manager/me 401
customer /api/manager/dashboard 401
customer /api/customer/tickets 404
customer /api/customer/orders 404
desktop home 200 / 1440
desktop login 200 /login 1440
desktop catalogue 200 /services 1440
desktop plans 200 /buy 1440
HTTP 404 /api/public/products
desktop products 200 /customer/products.html 1440
desktop tools 200 /tools 1440
desktop resume 200 /tools/resume/ 1440
HTTP 404 /api/customer/orders
HTTP 404 /api/customer/tickets
desktop account 200 /account 1440
HTTP 404 /api/v1/businesses/mine
desktop business 200 /customer/business-dashboard.html 1440
desktop dashboard 200 /manager/ 1440
mobile home 200 / 390
mobile login 200 /login 390
mobile catalogue 200 /services 390
mobile plans 200 /buy 390
HTTP 404 /api/public/products
mobile products 200 /customer/products.html 390
mobile tools 200 /tools 390
mobile resume 200 /tools/resume/ 534
HTTP 404 /api/customer/orders
HTTP 404 /api/customer/tickets
mobile account 200 /account 390
HTTP 404 /api/v1/businesses/mine
mobile business 200 /customer/business-dashboard.html 390
mobile dashboard 200 /manager/ 390
Browser customer login -> /account OK
Browser manager login -> overview OK
```

### Verification chain through the new tests

```text
> creatarsh@1.0.0 verify
> npm run check:env && npm run check:syntax && npm test


> creatarsh@1.0.0 check:env
> node scripts/check-env.js

Environment examples agree and validate for local startup without a database.

> creatarsh@1.0.0 check:syntax
> node scripts/check-syntax.js

Checked 47 JavaScript files.

> creatarsh@1.0.0 test
> npm run test:tools && npm run test:resume && npm run test:phase0 && npm run test:server


> creatarsh@1.0.0 test:tools
> node tests/digital-tools-smoke.js

PASS: Digital Tools page, server catalogue API, safe launch URLs, manager controls, first-run Resume Studio seed and integrated Resume Studio files.

> creatarsh@1.0.0 test:resume
> node customer/tools/resume/tests/smoke-test.js

PASS: required files, JavaScript syntax, DOM references, unique IDs, 100 templates, 10 layouts, 10 themes, page load order, form guard, print cleanup, autosave and template persistence.

> creatarsh@1.0.0 test:phase0
> node --test tests/phase0.test.js

✔ configuration rejects unsafe combinations without echoing inputs (1.353018ms)
✔ live is independent of readiness and protected API results are non-cacheable (63.816815ms)
✔ every customer/manager guarded route rejects anonymous requests (99.341342ms)
✔ manager rejects invalid or wrong-type sessions and fails closed with DB offline (17.879282ms)
✔ customer rejects invalid or wrong-type sessions and fails closed with DB offline (4.25359ms)
✔ strict origins, malformed JSON and missing webhook configuration (22.633216ms)
✔ tools shell and assets are served with proper types (8.500069ms)
✔ authentication throttle is enforced by the actual app (34.018992ms)
✔ browser clients never retry against external API hosts (1.726151ms)
✔ service worker ignores authenticated and API requests (2.619868ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 677.388104
```
