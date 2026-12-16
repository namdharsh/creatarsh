# CREATARSH · Phase 0 implementation status

**Local setup is reproducible. Phase 0 evidence is available. Full acceptance and production release remain blocked.** Only the founder's Phase 0 checklist was implemented. The named master plan was missing, so alignment with that file is unverified. No Phase 1 work, deployment, history rewrite or external data migration took place.

The current local main integrates the uploaded work on top of GitHub main d744830. All nine newer commits are preserved. The corporate homepage remains at /, Website Control Centre stays in /manager/ and original public redirects remain in place. Legacy customer pages require explicit local LEGACY_PREVIEW=1 and are disabled in production. Earlier ZIP evidence refers to the 0d2df6f baseline only. No new release archive was generated for main. No live Render or MongoDB changes were made.

Before deployment check the actual Render variables privately against the new startup rules. Production needs the canonical CORS origin, distinct strong JWT secrets, a complete or absent manager bootstrap pair and disabled Razorpay keys. Existing variables have not been inspected. No database migration is required. For code rollback use the previous d744830 source and reviewed configuration.

## Gate checklist

| Gate | Result | Evidence |
|---|---|---|
| Source baseline and discrepancies | PASS | [Directory and feature inventory](PLATFORM_BASELINE.md), clean main at 0d2df6f |
| Master plan comparison | NOT RUN | docs/CREATARSH_MASTER_PLAN.md absent from the archive and reachable history |
| Locked local runtime and setup | PASS | Node 24.22.3, npm 11.19.1, Flutter 3.50.3, five dependency locks and [local instructions](LOCAL_SETUP.md) |
| Actual route and model map | PASS | [Registry](ROUTES_AND_MODELS.md), 133 explicit pairs, 96 → 98 API pairs, zero /api/v1 mounts, 24 models |
| UI comparison | PASS | [Client matrix](CLIENT_API_MATRIX.md), 170 rows checked, 77 unmatched rows corresponding to 52 distinct missing method/path pairs |
| UI/server contract completeness | FAIL | Includes customer order and ticket lists, recovery, directory, business, admin and alternate catalogue APIs |
| Baseline and regression evidence | PASS | [Commands, outputs and per-test results](TEST_BASELINE.md) |
| Full inherited suite and CI | FAIL | 34/72 passed initially, 37/72 on corporate main, 35 unresolved failures |
| Foundation, local integration and sign-in | PASS | 12/12 new Node tests, all 84 guarded entries reject anonymous requests. Disposable Mongo, disabled accounts and browser sign-ins checked |
| Mobile tests | PASS | 7/7 Flutter tests across all three clients |
| Strict Flutter analysis | FAIL | 13 informational findings, zero warnings or errors |
| Design baseline | PASS | [40 upload PNGs plus 6 corporate PNGs](design/README.md), 10 pages in each viewport. Business dashboard is a failed API state |
| Architecture and rollback | PASS | [Decisions and migration strategy](DECISIONS.md). No schema changes |
| Reviewed release contents | PASS | Staged file review and value-free scans exclude known secrets, Git, private uploads, dependencies and caches |
| Dependency audit | FAIL | Two critical package entries in the MongoDB driver chain. Major upgrade requires review |
| Provider payments, build distribution, production readiness | NOT RUN | No release authorization, external credentials or complete mobile scaffolds |

## What changed

- Root and server package manifests, runtime pins, npm and Flutter lockfiles, CI, Render descriptor, .gitignore, root and server environment examples, README and local setup.
- server/server.js, config/env.js, config/startup.js, middleware/health.js and middleware/security.js. Startup validation, loopback development, health aliases, active-account verification, shorter JWT defaults, credential throttling, origin policy, no-store headers, safer error logging and tool assets.
- Customer auth pages, js/site.js, discovery client, business dashboard asset links, service worker and manager/js/manager.js. Removed alternate credential hosts and the undefined cookieConsent call. This does not implement a consent management system. No styles or logos changed.
- Three Flutter screens received syntax and type corrections. No additional workflow or backend capability was added.
- scripts, tests and docs contain the release builder, inventory generator, test summary, checks, decisions and screenshots. Use git ls-files for the current file list.

## Setup and decision required

Run `npm ci --ignore-scripts` and `npm start` from the root. Use `npm run test:phase0`, `npm run test:mongo` with mongod installed, and `npm run verify` for the full suite. No data migration should be run. For rollback stop the local server and use the d744830 source with freshly reviewed credentials. See the linked runbooks for staging and recovery.

The next recommendation is founder review of the missing plan, the critical dependency remediation and the scope of broken legacy contracts before authorizing the next phase. Hold production and all live payments. Phase 1 has not started.
