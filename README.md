# CREATARSH · Phase 0

The current website serves the corporate overview at / and the [Website Control Centre](docs/WEBSITE_CMS_MANAGER.md) at /manager/. Production release is blocked. Start with [implementation status](docs/IMPLEMENTATION_STATUS.md). Older phase reports, deployment notes and Flutter READMEs reflect other revisions and are historical references.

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
npm run test:tools
npm run test:resume
npm run test:phase0
npm run test:mongo  # optional, needs mongod on PATH, uses its own temporary DB
npm run inventory   # rewrites the two generated reference tables
npm run verify      # includes inherited tests, currently exits 1
```

The existing 72 server tests currently have **35 failures**. CI runs them and must remain red until the outstanding contracts are resolved. There is no separate JavaScript build or lint script. Read the [results](docs/TEST_BASELINE.md), [route/model inventory](docs/ROUTES_AND_MODELS.md), [client comparison](docs/CLIENT_API_MATRIX.md), [source inventory](docs/PLATFORM_BASELINE.md), [screenshots](docs/design/README.md), [decisions and migration strategy](docs/DECISIONS.md) and [release and rotation runbook](docs/RELEASE_SAFETY.md).

The only canonical web origin is https://creatarsh.in. Existing /api paths are compatibility routes. No /api/v1 handlers are mounted. No live payments, deployments, commercial changes or migrations are authorized by this document.
