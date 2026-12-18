# CREATARSH · Phase 5 release

**Local pilot gate PASS. Production remains blocked.** The starting checkout and GitHub main matched 41c3bcc. The [Phase 4 gate](PHASE_4_STATUS.md) and operations suite passed before edits. The master plan file was absent, so this work follows the founder’s direct Phase 5 brief. The earlier 35 server failures and two critical advisories remain.

## Acceptance and test record

| Check | Result | Observed |
|---|---|---|
| Root install from Git index | PASS | npm ci --ignore-scripts --no-audit --no-fund installed 109 packages |
| npm run inventory | PASS | 22 portal API calls matched, one published page route and five new models. Historical corporate client inventory still has 77 unmatched rows |
| npm run check:syntax | PASS | Checked 108 JavaScript files |
| npm run test:portal | PASS | Disposable MongoDB replica set, /ready 200. Two tenant configurations, private drafts, platform step-up, script and invalid field denial, scoped versions and slug conflict |
| Rollback and compatibility | PASS | Disabled dependency blocked rollback without changing live state. Restoring the dependency allowed exact configuration restoration as a new version. Stale submissions failed |
| Relationship privacy | PASS | Wrong account, expired, replaced and replayed proof, delivery failure, unlinked contact, altered link and nested item IDs, forbidden modules, revoked and changed email access rejected. Only own invoices visible |
| Personal files | PASS | Personal note text download available to owner. Selected tenant owner, owner in personal view and platform admin denied another identity’s file |
| Workflow and notifications | PASS | Orders use catalogue snapshots. Invalid transition and duplicate appointment acceptance blocked. In-app approval, duplicate prevention, opt-out, reporting and audit tested |
| npm run test:portal:browser | PASS | Desktop and mobile with separate owner and customer sessions. Page, draft, publish, invite, claim, invoice, support, notice and restore |
| Regression runs | PASS | npm run test:operations, npm run test:operations:browser, npm run test:identity, npm run test:annual and npm run test:storefront |
| npm run verify | FAIL | Earlier checks passed. Existing server suite returned 72 tests, 37 passed and the same 35 named failures as Phase 4 |
| npm audit --omit=dev --json | FAIL | Two critical findings for mongodb and mongoose. No runtime package or lockfile changes |
| Release review | PASS | git diff --cached --check and staged private-value, credential-pattern and path scans found no flags |
| External mail, real payment provider, live business activation | NOT RUN | Synthetic inbox, provider responses and customer data only. No production migration or manual deployment |

## Release scope and handoff

Changed server/portal, identity routing and email, annual entitlement reuse in operations, customer email change controls, workspace HTML, JS and CSS, environment examples, test scripts, fixtures, generated inventories and documentation. Existing contact email changes now require an owner and advance an epoch. No legacy account or contact was automatically linked.

Use the [Phase 5 guide](PHASE_5.md) for local setup, permissions, complete API and schema, activation, migration and rollback. See [architecture](DECISIONS.md), [route and model inventory](ROUTES_AND_MODELS.md#phase-5-portal-and-studio), [client calls](CLIENT_API_MATRIX.md#phase-5-portal-and-studio) and [screenshots](design/README.md#phase-5).

PORTAL_ENABLED defaults to 0. An enabled local pilot still requires the Phase 4 gate and explicit tenant publication. Roll back by disabling the flag and restarting while retaining data. Main branch automation may deploy code independently. Before production, resolve the inherited test and dependency blockers, review retention, consent and commercial terms, validate real mail and the sandbox separately, and assess pagination at higher volume. No subsequent phase started.
