# CREATARSH · Phase 1 release

**The Phase 1 functional gate passed locally. Production activation remains blocked.** The release is opt-in with IDENTITY_ENABLED=0 by default. The existing corporate site, manager CMS and default legacy auth paths continue to run. No production credentials, customer migration, email delivery to external recipients or manual deployment were used. Pushing to main can trigger hosting automation independently of the application flag.

## Phase 0 review

Reviewed the actual GitHub main baseline `355fbfe` before implementing this phase. The [prior status](PHASE_0_STATUS.md), runtime pins, setup, design evidence, registry, local startup, tests and migration risks were available. Local setup and disposable MongoDB startup were reproducible. The default application had 133 explicit route pairs, 98 API pairs, 24 models and zero v1 pairs. The named docs/CREATARSH_MASTER_PLAN.md was absent. Scope follows the founder’s direct Phase 1 brief. Missing historical APIs, inherited failures and database-driver advisories remain documented release risks. Local development used isolated data and retained the default running configuration.

## Acceptance

| Check | Result | Evidence |
|---|---|---|
| Account registration, email verification, login and logout | PASS | Browser and HTTP flow, unverified account denial, mail failure, replay and expired proof |
| Recovery, CSRF and session management | PASS | Bad origin and token, reset replay, expired proof, old password, idle and absolute timeout, remote and all-session invalidation |
| Own two businesses and join a third | PASS | Creation, recipient-only preview, acceptance, selection and listing with three memberships |
| Staff and last-owner protection | PASS | Editor and viewer limits, revoked reads, writes and exports, stale grant ID, cancelled or expired invitations, concurrent removal returns one 204 and one 409 |
| Tenant isolation | PASS | Changed URL, forged tenant field, other-tenant note, nested comment, invitation, member ID and single-record export denied |
| Personal privacy | PASS | Foreign read, edit and export denied, personal path unavailable while a business is selected |
| Platform separation and auditing | PASS | Business owner denied platform access, admin requires session-bound email step-up, no implicit tenant access, audited offline privilege changes invalidate sessions |
| Test migration and compatibility | PASS | Private synthetic mapping, standalone dry-run and apply, repeat, conflict, explicit enrollment and legacy token retirement |
| Workspace integration and design | PASS | 39 registered v1 pairs, 8 additional models, 34 reviewed UI calls, two Chromium viewport runs, local SMTP check and 8 PNGs |
| Default website and smoke tests | PASS | 67 JS files parsed, examples validate, two tool checks, 12 foundation tests, 3 new unit tests and default MongoDB suite passed |
| Release hygiene | PASS | Staged whitespace check and a value-free scan of 294 tracked files found no known source-secret matches, credential-pattern hits or excluded private paths |
| Full inherited suite | FAIL | 37/72 passed, identical 35 failures before and after. The default CI verify command exits 1 |
| Production dependency audit | FAIL | Two critical entries in the existing MongoDB driver and Mongoose dependency chain |
| Master-plan comparison, current Flutter analysis, real mappings, production SMTP and Render verification | NOT RUN | Absent plan, unchanged Flutter clients and no access to production data or changes to hosting configuration in this phase |

## Release contents

- `server/identity/` contains routes, validation, email delivery, accounts, sessions, authorization context, workspace services, scoped notes, Mongoose models, compatibility checks, migration and platform role tooling. `server/server.js` and `server/config/env.js` handle conditional activation, compatibility and readiness.
- `customer/workspace.html`, `customer/css/workspace.css` and `customer/js/workspace.js` implement the responsive workspace using existing brand assets. [Screenshots](design/README.md) use synthetic accounts.
- Root and server manifests, locks and example environments, .gitignore, README, `scripts/inventory.js`, tests and documentation were updated. Nodemailer is the sole added runtime dependency. Private mapping and role files are ignored by naming convention and should stay outside the project.
- [Run locally and migrate](PHASE_1_OPERATIONS.md) · [API contracts](IDENTITY_API.md) · [Registered routes and schemas](ROUTES_AND_MODELS.md) · [UI comparison](CLIENT_API_MATRIX.md) · [Decisions](DECISIONS.md) · [Exact test output](PHASE_1_TESTS.md) · [Rotation guidance](RELEASE_SAFETY.md)

## Release risks and stop point

Coordinate a reviewed private mapping before opening registrations. Confirm actual legacy client behavior, ingress proxy configuration, backup restore, replica set support, SMTP TLS delivery and sender authorization. Resolve the inherited test failures and review a compatible MongoDB security upgrade. The legacy CMS remains under its own manager authentication. Email step-up depends on mailbox security. In-memory limits are designed for the current single process. The paid offering and legacy Flutter contracts remain outside this phase.

Rollback prior to enrollment uses the disabled feature flag or the baseline source. After enrollment, isolate affected accounts and follow the [credential-safe rollback](PHASE_1_OPERATIONS.md#rollout-and-rollback) before reintroducing legacy login. Preserve the new audit and workspace records.

Stop at Phase 1. Recommended next step is a founder-reviewed staging and security gate before any production activation or Phase 2 work.
