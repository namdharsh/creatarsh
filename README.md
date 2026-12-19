# CREATARSH

The [public site](docs/PUBLIC_WEBSITE.md) includes dedicated Services, Products, Tools, About and Contact pages. View the [desktop and mobile screenshots](docs/design/README.md) for layout examples. The current static host serves pre-rendered files under customer/. Use `npm run render:public` after changing the templates or built-in copy and commit the results. The [Website Control Centre](docs/WEBSITE_CMS_MANAGER.md) edits the database-backed Express site only. The Phase 6 production gate remains blocked. Start with [implementation status](docs/IMPLEMENTATION_STATUS.md). Older phase reports, deployment notes and Flutter READMEs reflect other revisions and are historical references.

## Operational readiness

[Phase 6 setup and API](docs/PHASE_6.md) covers readiness, quotas, support and retention. Enable identity in an isolated development environment for **Support & data** at /workspace. An independently granted platform admin with a recent email confirmation can open **Support queue** and **Service health**. Production redaction and live billing are disabled. The legacy manager overview now shows website counts. Sensitive legacy operations require a mapped administrator and step-up. Old checkout and manual payment mutations are retired.

Read the [incident, restore and rollback procedures](docs/OPERATIONS_RUNBOOK.md), [private review checklist](docs/OWNER_REVIEW.md) and [test evidence](docs/PHASE_6_TESTS.md) before assessing release readiness. 3–5 supervised pilots, measured delivery economics, hosted recovery and founder approval remain outstanding.

## Customer portal and studio

The [Phase 5 pilot guide](docs/PHASE_5.md) covers tenant pages at /b/:slug, verified customer claims, per-customer permissions, requests, invoices, in-app notifications and versioned portal configuration. Start from /workspace in a local launched pilot. Owners use Portal studio and Customer desk. Customers use Personal → My businesses. PORTAL_ENABLED defaults to 0 and requires operations, annual test mode and identity. See [desktop and mobile examples](docs/design/README.md#phase-5).

## Business operations

The public homepage now includes a labelled interactive business preview. In a development workspace with identity and annual test mode, OPERATIONS_ENABLED=1 enables a pilot for launched businesses. Owners select modules from Business operations → Settings & data. Start with the [Phase 4 setup, API, JSON example and rollback](docs/PHASE_4.md). See [desktop and mobile captures](docs/design/phase4/). No live payments or production pilot.

## Annual business plans

[Phase 3 test setup, contracts and rollback](docs/PHASE_3.md) cover owner requests, versioned agreements, verified test checkout, launch and project entitlements. ANNUAL_ENABLED defaults to 0 and is prohibited in production. Run `npm run test:annual` and `npm run test:annual:browser` on a machine with mongod and Chromium. No gateway account is required for these tests.

## Storefront and content studio

Phase 2 is opt-in. Set both STOREFRONT_ENABLED=1 and IDENTITY_ENABLED=1 only in a prepared environment. The storefront serves the public catalogue, pricing, search, contact, policies and existing Resume Studio. The personal dashboard is at /dashboard and authorized content staff work at /admin. The corporate site stays the default. The old manager can still manage the separate corporate version.

Use the [rollout, editing and rollback guide](docs/PHASE_2_OPERATIONS.md) before starting a database-backed instance. It covers a read-only preflight, replica set, private developer inbox and distinct editor and publisher identities. See the [storefront and CMS contracts](docs/STOREFRONT_API.md), [test evidence](docs/PHASE_2_TESTS.md), [screenshots](docs/design/README.md) and [previous phase gate](docs/PHASE_1_STATUS.md). No runtime dependency or lockfile change is required.

## Identity and workspaces

Phase 1 is opt-in. With IDENTITY_ENABLED=1, /workspace provides email verification, sign-in, recovery, sessions, personal notes, business creation, staff invitations, role management, audit activity and scoped JSON export. The corporate homepage and manager remain available. The legacy storefront preview is mutually exclusive with the new workspace.

Read the [local setup and migration runbook](docs/PHASE_1_OPERATIONS.md) before enabling the feature. Use a fresh MongoDB replica set, private test inbox and the exact loopback origin. The production feature flag stays off pending review. See [v1 contracts](docs/IDENTITY_API.md), [test results](docs/PHASE_1_TESTS.md) and [Phase 0 evidence](docs/PHASE_0_STATUS.md).

## Run locally

Use Node **24.22.3** and npm **11.19.1** at the repository root. The website needs no compilation. No cloud account or credentials are needed to inspect the shell.

```sh
nvm install
nvm use
node -v
npm -v
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm start
```

Open [home](http://127.0.0.1:5000/) or [manager](http://127.0.0.1:5000/manager/). Run LEGACY_PREVIEW=1 npm start locally to inspect the older /login, /services and /tools pages. Production ignores that setting. Without MongoDB, /health returns 200, /ready returns 503 and database workflows are unavailable. Stop with Ctrl+C. Use `npm run dev` for watch mode.

**Do not use the database from the source ZIP.** Starting against a database can trigger legacy writes. For a disposable, fully local setup, credentials, Flutter and troubleshooting see [local setup](docs/LOCAL_SETUP.md).

## Verify

```sh
npm run check:syntax
npm run check:public
npm run test:tools
npm run test:resume
npm run test:phase0
npm run test:public:browser  # local mongod, Playwright and Chromium
npm run test:mongo  # optional, needs mongod on PATH, uses its own temporary DB
npm run test:identity:unit
npm run test:identity  # mongod on PATH, disposable replica set, test mail
npm run test:identity:browser  # also needs Playwright and Chromium
npm run test:storefront:unit
npm run test:storefront  # ephemeral replica set and test mail
npm run test:storefront:browser  # requires Playwright and Chromium
npm run test:annual
npm run test:annual:browser
npm run test:operations
npm run test:operations:browser
npm run test:portal
npm run test:portal:browser
npm run test:reliability
npm run test:care          # disposable replica, performance and encrypted restore
npm run test:care:browser  # support, keyboard, manager and mobile
npm run test:stage         # local prior, candidate and rollback, needs full Git history
npm run inventory   # rewrites the two generated reference tables
npm run verify      # includes inherited tests, currently exits 1
```

The existing 72 server tests currently have **34 failures**. CI runs them and must remain red until the outstanding contracts are resolved. There is no separate JavaScript build or lint script. Read the [results](docs/PHASE_6_TESTS.md), [route/model inventory](docs/ROUTES_AND_MODELS.md), [client comparison](docs/CLIENT_API_MATRIX.md), [source inventory](docs/PLATFORM_BASELINE.md), [screenshots](docs/design/README.md), [decisions and migration strategy](docs/DECISIONS.md) and [release and rotation runbook](docs/RELEASE_SAFETY.md).

The only canonical web origin is https://creatarsh.in. Existing /api paths are compatibility routes. Identity mode adds 50 method/path pairs under /api/v1. Storefront mode adds another five. No live payments, deployments, commercial changes or migrations are authorized by this document.
