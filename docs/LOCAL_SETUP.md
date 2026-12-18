# Development setup

Follow the root README first. Use the pinned Linux-tested Node/npm pair. The lockfile is v3. If nvm supplies another npm version, install npm@11.19.1 in that development Node environment. CI and the historical Render descriptor now reference the same Node version. Render configuration is untested. Do not deploy it.

## Choose one local configuration

1. With no .env the server listens on 127.0.0.1:5000. Shell pages and the local Resume Studio editor can be examined. An empty database URI disables DB features.
2. For a populated local run, start a **new, empty** MongoDB Community instance bound only to loopback on an unused port. The example below uses a disposable directory on a development machine. Do not expose the unauthenticated local instance to other users.
3. In another terminal at the root, run the second block once. It creates a private .env only if absent, generates independent signing keys and leaves manager bootstrap and payment configuration off. Keep local secrets out of terminal output and shell history.

```sh
dbdir="$(mktemp -d)"
mongod --dbpath "$dbdir" --bind_ip 127.0.0.1 --port 27019
```

```sh
node <<'JS'
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
if (fs.existsSync('server/.env')) throw Error('Remove the duplicate configuration from use first.');
const env = fs.readFileSync('.env.example','utf8')
  .replace(/^MONGODB_URI=$/m, 'MONGODB_URI=mongodb://127.0.0.1:27019/creatarsh_local')
  .replace(/^(MANAGER|CUSTOMER)_JWT_SECRET=$/gm, key => key + randomBytes(32).toString('hex'));
fs.writeFileSync('.env',env,{flag:'wx',mode:0o600});
JS
npm start
```

Use a private editor to set both MANAGER_INITIAL_USERNAME and MANAGER_INITIAL_PASSWORD (random, 12+ characters) for an optional synthetic manager before start. Remove both from configuration after initial login and restart. Register a synthetic customer with a reserved .invalid address. Never use real user details. Stop both processes when finished. Keep the DB directory private and dispose of it under your local data policy. No remote database is needed.

The root .env and legacy server/.env locations are mutually exclusive. Process variables take priority. NODE_ENV=test ignores both files when supplied by the process. The root and server/.env.example templates are identical. `npm run check:env` checks the examples without reading local secrets. Startup validates the effective configuration. With a database, supply two independent JWT secrets of at least 32 characters. The old JWT_SECRET fallback and shared signing key are unsupported. Expiry overrides take positive integer seconds, minutes, hours or days with unit suffix. Blank CORS_ORIGINS defaults to the two local HTTP loopback origins for PORT. Production requires exactly https://creatarsh.in. No split-host fallback is supported.

Use the root install for development. For legacy API-only workflows use `npm --prefix server ci --ignore-scripts` then `npm --prefix server start`. A nested node_modules takes precedence for the server. Avoid mixing installs or refreshing only one lockfile. For a permission error on the npm cache, point npm_config_cache to a writable private directory outside the project.

## Phase 6 checks

Read [candidate setup](PHASE_6.md) and [stage rehearsal](OPERATIONS_RUNBOOK.md) before connecting a database. Both lockfiles use Mongoose 9.13.6. The legacy manager signs in again on reload. Do not configure retired gateway credentials. Standalone MongoDB only covers compatibility checks. Identity and support require the [replica set setup](PHASE_1_OPERATIONS.md). Use npm run test:care for a disposable integration and recovery drill with no manual seed data.

## Flutter clients

The reference environment uses Flutter 3.50.3 stable and Dart 3.14.3. From each apps/*_flutter directory run the following commands.

```sh
flutter pub get --enforce-lockfile
flutter test --no-pub --reporter expanded
flutter analyze --no-pub
```

The default analyzer treats information messages as failures. Dependency deprecation notices and styling observations remain. No mobile packages were built. These clients lack required server contracts. Admin has no platform runners in this snapshot. Business and customer contain partial Android projects. No iOS projects are present. API_BASE_URL is a Dart build define. Use only a trusted local test endpoint for development. Customer still defaults to an Android emulator address on port 3000, which differs from Express. For future production builds restrict the API to https://creatarsh.in and validate that restriction before distribution.
