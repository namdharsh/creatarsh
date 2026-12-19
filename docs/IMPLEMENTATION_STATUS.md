# CREATARSH implementation status

## Public website redesign

The [multipage website and test report](PUBLIC_WEBSITE.md) cover the glass design, dedicated URLs, Manager content and local verification on top of ff6897c. [Screenshots](design/README.md) include the new desktop and mobile layouts. The public domain served static files from customer/ during verification. Commit 25c1a0f adds complete pre-rendered pages for that host. Its public content and health API requests returned 404. Contact uses the existing public email and phone there. The Express version retains CMS and database enquiries. No account, billing, tenancy or production feature flags changed. Public browser checks passed. The full verification command still fails on the same 34 historical server contracts. Production approval and the Phase 6 external gates remain open.

## Phase 6 release candidate

**Production gate BLOCKED.** The local Phase 6 functional checks passed. The overall suite and external gates are still open. Work stops at Phase 6.

The starting checkout and origin/main matched 3de3538baec604e112e6f3cad0ce6eec40af1dff. The [Phase 5 local gate](PHASE_5_STATUS.md) and portal integration suite passed before editing. The master plan file was absent, so the direct Phase 6 brief supplied the scope. Baseline issues included 35 failing server contracts and two critical package findings.

## Acceptance checklist

| Check | Result | Evidence |
|---|---|---|
| Reproducible install, inventory, syntax and environment | PASS | Root clean install added 108 packages. 118 JS files checked. 45 workspace calls matched 50 opt-in identity API pairs. The broader historical matrix still has 77 unmatched rows. |
| Runtime dependency review | PASS | Mongoose 9.13.6 and MongoDB driver 7.9.1. Both lockfile audits returned zero findings. Reassess before rollout. |
| Auth, tenant, file, payment and CMS regression | PASS | Disposable replica set, loopback mail, synthetic gateway, media fixtures, CSRF, recovery, revocation, foreign IDs, signed events, replay, unavailable provider, content approval and rollback |
| Support queue, export and retention | PASS | Isolated personal and business cases, mapped step-up checks, denied cross-tenant updates, attachment download, quota, revision conflicts, hold and test-only redaction |
| Monitoring and failure handling | PASS | Seven reliability tests including log redaction, alerts, limits, secure headers, failed ping, storage failure and arithmetic. Disconnect kept liveness at 200 and readiness at 503. |
| Keyboard and browser flows | PASS | Six desktop/mobile suites. Support labels, focus, live feedback, download, mobile menu and limited manager navigation checked. See [screenshots](design/README.md#phase-6). |
| Local performance | PASS | 30 serial requests per path. p95 liveness 1.66 ms, readiness 2.52 ms and authorized tenant queue 15.28 ms. Zero request errors in the measured runs. |
| Encrypted synthetic restore | PASS | 48 collections, 124 documents, 113 indexes. Backup 65 ms. Restore and verification 2,564 ms. Tampering rejected. Digests matched. |
| Local staging and rollback rehearsal | PASS | Prior application → candidate → prior application. Patched dependencies throughout. Readiness, data canary and anonymous access verified. |
| npm run verify | FAIL | Final server suite 72 tests, 38 passed, 34 failed. One inherited finance authorization check was resolved. Remaining failures all existed at baseline. |
| Release content review | PASS | Staged diff whitespace, tracked paths, known private values and credential patterns checked. No flagged files. No ZIP produced. |
| All critical defects independently closed | NOT RUN | No such sign-off. Triage remaining legacy security contracts and verify the deployed environment. |
| Hosted staging, capacity, backup recovery, paging and provider checks | NOT RUN | Only isolated local drills executed. Live payment enablement is outside scope. |
| Owner and specialist decisions, explicit production approval | NOT RUN | [Draft review packet](OWNER_REVIEW.md) prepared. No approved terms or compliance claim. |
| 3–5 supervised businesses and measured delivery economics | NOT RUN | No founder evidence supplied. Synthetic fixtures are excluded. The private offline calculator has unit coverage only. |

[Commands and observed output](PHASE_6_TESTS.md) include all failure names. [Setup, API contracts, limits and compatibility](PHASE_6.md) explain how to reproduce the results. [Migration, incident and rollback runbook](OPERATIONS_RUNBOOK.md) covers the two additive collections, manager reauthentication, retained data and protected rollback.

## Change map

* server/server.js, config, middleware and logger implement resource limits, active probes, alerts, headers, safe errors, legacy authorization, customer export and payment route retirement.
* server/care, identity, portal, storefront, annual and operations contain the scoped queue, step-up controls, audits, quotas, scheduling alerts and Mongoose compatibility updates.
* customer/workspace.html, workspace and care JS, workspace CSS and manager JS and CSS provide support, review and accessible navigation. The corporate homepage remains the default. The new support UI is available under /workspace when identity is enabled.
* Both manifests, both lockfiles and both environment examples, ignore rules, inventory generator, scripts/pilot-economics.js, tests, generated API and model tables, design references and the operational docs are included.

The next action is release review within Phase 6. Resolve the CI failures or formally reconcile retired requirements, validate hosting and monitoring, obtain independent specialist reviews, collect supervised pilot evidence and obtain explicit founder authorization. No subsequent phase or manual deployment has been initiated.
