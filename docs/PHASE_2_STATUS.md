# CREATARSH · Phase 2 release

**Local Phase 2 gate passed. Production activation remains blocked.** Both examples keep STOREFRONT_ENABLED=0. The corporate website stays the default. No production migration, external mail delivery, payment or manual deployment was performed. Hosting automation can run independently when main changes.

## Previous gate and scope

The checkout and GitHub main matched f25e0c43a049 at the start. The [Phase 1 record](PHASE_1_STATUS.md) documented functioning identity and tenant controls. The identity integration suite passed again before development. The existing full suite had 35 failures. No docs/CREATARSH_MASTER_PLAN.md was present. This release follows the direct Phase 2 brief. The current corporate view, historical light interface and Phase 1 workspace supplied the design references.

## Acceptance

| Check | Result | Evidence |
|---|---|---|
| Shared light design and responsive navigation | PASS | Existing logo, shared tokens and controls, desktop and 390 px browser runs, keyboard menu and skip-link checks |
| Canonical routes, catalogue, search, pricing, personal dashboard | PASS | Published pages, detail URLs, contact form, account links, sitemap and search checked on an isolated server |
| Resume Studio | PASS | 100 cards, keyboard selection, editing, autosave, refresh and template change. Narrow-screen editor width corrected |
| Pages, hero, navigation, sections, media, SEO, policies, banners, product, industry, plan and tool editing | PASS | Structured fields, validation, versioned site snapshots, allowlisted installed launchers and media references |
| Authorized publication without restart | PASS | Editor created a private draft and submitted it. A second account approved it. The author confirmed by email and published it. The next anonymous request showed the update |
| Private drafts and previews | PASS | Anonymous and business-owner access denied. No draft results in search, public media, public API, sitemap or public page paths |
| Unsafe content and security separation | PASS | Invalid URLs, markup, role fields, arbitrary launchers, bad media, CSRF and unexpected properties rejected. Price edits left legacy package and booking amounts unchanged |
| Scheduled releases, history and rollback | PASS | Duplicate workers, due times, revoked roles, stale releases, invalid transitions, audited restoration and stale rollback requests checked locally |
| Clean installation and regressions | PASS | Fresh locked install, 5 storefront unit tests, MongoDB and browser suites, Phase 1 identity, SMTP and default-mode checks. 81 JavaScript files parsed |
| Complete inherited server suite | FAIL | 37/72 passed. The same 35 failing names remain. The existing CI verify command exits 1 |
| Dependency audit | FAIL | 2 critical entries in the existing MongoDB driver and Mongoose chain. No dependency or lockfile changes |
| Production services, real migrations, hosted scheduler timing, master-plan comparison and Flutter revalidation | NOT RUN | No live rollout. Master plan missing. Flutter source and locks unchanged |

## Files and handoff

- `server/storefront/` contains schema, starter copy and policy extracts, Mongoose repository, editorial workflow, media adapter, rendering, routes, scheduler and read-only preflight. Identity roles, step-up and startup integration are in `server/identity/`, `server/server.js` and `server/config/env.js`.
- `customer/css/`, `customer/js/`, `customer/assets/collection.svg`, `customer/content-admin.html` and `customer/workspace.html` provide the light interface, editor and dashboard. `customer/tools/resume/` contains the narrow-screen and selection fixes.
- Examples, npm scripts, `scripts/inventory.js`, test fixtures, integration and browser tests, README and docs record activation and verification. [Test record](PHASE_2_TESTS.md) · [Screenshots](design/README.md) · [API](STOREFRONT_API.md) · [Registry](ROUTES_AND_MODELS.md#phase-2-storefront) · [Client matrix](CLIENT_API_MATRIX.md#phase-2-storefront) · [Decisions](DECISIONS.md)

## Before activation

Read the [setup, preflight and rollback guide](PHASE_2_OPERATIONS.md). A local run needs the identity configuration, a fresh MongoDB replica set and a private SMTP inbox. Run `npm run storefront:preflight` with private environment variables before enabling both features. A fresh startup creates two additive collections. Provision separate editor and publisher accounts through the reviewed offline tool. Preserve the Phase 1 migration and credential precautions. Content rollback restores an earlier published snapshot as a new revision. Feature rollback disables the storefront while leaving identity settings unchanged.

The founder should review the starter catalogue, all policy extracts, the older CMS copy and any external media before a live cutover. Source credentials flagged in [Phase 0](RELEASE_SAFETY.md) still need confirmed rotation. Remote storage is optional and uses pre-approved objects. Scheduled publication depends on a running application. Historical manager content and current storefront revisions are separate. Resolve the existing test failures and dependency issues before production activation.

**Stop at Phase 2.** The next recommended work is a founder-reviewed staging rehearsal and security review. No Phase 3 implementation is included.
