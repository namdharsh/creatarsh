# CREATARSH · Phase 4 release

**Local pilot gate PASS. Production blocked.** The clean starting checkout matched GitHub main 0ca3702. The [Phase 3 gate](PHASE_3_STATUS.md) was synthetic and annual integration passed again before edits. No docs/CREATARSH_MASTER_PLAN.md was present. This release implements the founder’s direct Phase 4 brief. The default website used the dark corporate homepage. Identity, storefront and annual access were opt-in. The prior 35 server failures and two critical dependency advisories remain.

## Verification

| Check | Result | Evidence |
|---|---|---|
| Clean root install | PASS | npm ci --ignore-scripts --no-audit --no-fund installed 109 packages in an isolated copy from the Git index |
| npm run inventory | PASS | All 12 operations calls matched registered /api/v1 routes. Four additional models. Baseline corporate mode retains 77 unmatched legacy client rows |
| npm run test:operations | PASS | /ready 200. Owner enables modules after launch. Unpaid and disabled access denied. Viewer, editor, platform, CSRF, tenant URL, nested line, export and record reference checks passed |
| Sales and corrections | PASS | Concurrent retry posted once. Two sessions competing for one unit produced one sale. Price snapshots, overpayment denial, stock and financial reversals, audit events and zero reconciliation verified |
| Import and access limits | PASS | All-or-nothing rejection with row numbers, valid batch, duplicate codes, Starter capacity, grace and export deadlines verified |
| npm run test:operations:browser | PASS | Chromium desktop and mobile. Homepage demo controls, navigation, parties, mixed invoice, payment, expense, stock and reports, valid and invalid JSON, export and reversal |
| Browser reconciliation | PASS | Synthetic ₹1,000.50 sale less ₹850 received leaves ₹150.50 due. ₹160 expense leaves ₹690 net cash. Twelve starting units less two sold leaves ten. Reversing the expense restored ₹850 net cash |
| Regression runs | PASS | npm run test:identity, test:annual and test:storefront plus each corresponding :browser script on the clean install for browser runs |
| npm run verify | FAIL | Environment, syntax, tools, resume, foundation, identity and storefront checks passed. Legacy server suite 72 tests, 37 passed, same 35 named failures as Phase 3 |
| npm audit --omit=dev --json | FAIL | Critical advisories for mongodb and mongoose. No dependency or lockfile changes |
| Staged diff and private value checks | PASS | git diff --cached --check and path, credential-pattern and original environment value scan. No flagged files |
| External services and live migration | NOT RUN | No manual deploy, live customer data, external payment, production database operation or commercial activation |

## Handoff

Changes cover server/operations, identity installation, environment examples and validation, corporate homepage, workspace UI, inventory, package scripts, test fixtures and documentation. See the [pilot setup, contracts and rollback](PHASE_4.md), [architecture decisions](DECISIONS.md), [registered models and routes](ROUTES_AND_MODELS.md), [client matching](CLIENT_API_MATRIX.md) and [desktop and mobile captures](design/README.md#phase-4).

OPERATIONS_ENABLED defaults to 0 and requires annual test mode. No existing data was converted. Disable the flag and restart for rollback. Keep journal and audit records. The corporate UI is independent of this flag. Render automation may deploy changes to main. Before production, resolve inherited regressions and advisories, validate the gateway separately and review proposed limits, permissions, taxation and commercial terms. No later phase started.
