# Storefront rollout and publishing

## Start and test locally

Keep production unchanged until the founder approves activation. Both example environments default to corporate mode. Node 24.22.3 and npm 11.19.1 are pinned. No new npm dependencies or services are required by this release.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm run test:storefront:unit
npm run test:storefront
npm run test:storefront:browser
npm run inventory
```

The integration suites require mongod on PATH and create their own loopback replica set with synthetic users and a captured test inbox. The browser test also uses Playwright and Chromium. See [local browser prerequisites](PHASE_1_OPERATIONS.md#local-start) for an isolated Playwright install and CHROMIUM_PATH. It refreshes screenshots in docs/design/phase2. No real credentials or internet delivery are needed for those tests.

For interactive development follow the [Phase 1 local setup](PHASE_1_OPERATIONS.md#local-start) with a **fresh** local replica set, a private loopback SMTP inbox on port 1025, distinct local secrets and exactly one ignored .env file. Before starting, set IDENTITY_ENABLED=1 and STOREFRONT_ENABLED=1. Leave STOREFRONT_MEDIA_ORIGIN blank for the bundled library. Use `http://127.0.0.1:5000` for IDENTITY_ORIGIN, the browser and the local SMTP links. Do not copy live credentials into this setup.

Run `npm start` and wait for /ready to return 200. Visit /, /products, /industries, /tools, /pricing, /search and /dashboard. Existing account registration and email verification remain under /workspace. Sign up two separate local test identities and use independent browser profiles for review.

## Data preparation

The operator command reads its configuration from the private process environment. It does not load .env, create collections or invoke application seeds. On a local machine with an isolated root .env, use `node --env-file=.env server/storefront/preflight.js`. With variables supplied through a secure environment, use `npm run storefront:preflight`. The check requires a valid identity configuration and database read access. Review the target and snapshot it before any authorized rollout.

A fresh successful result reports dry-run, version 0, two collections to create and no pending jobs. An initialized target reports the current live version and count of scheduled revisions. A partial setup, invalid configuration, missing revision number index or invalid live snapshot requires investigation. Confirm ownership of the collection names, privileges, restore procedure and replica health. Never drop conflicting collections automatically.

Enabling both switches on startup creates `storefrontheads` and `storefrontrevisions` with their indexes. One transaction inserts version 1, its live pointer and an audit event on a fresh database. Existing versions survive restarts. The previous Phase 1 setup and connection-time legacy seeds still apply. Startup is a write operation.

The initial storefront uses the copy in `server/storefront/starter.js` and the eight plain-text policy extracts in `server/storefront/policies.json` from customer/legal. The starter catalogue describes consultation scopes and the existing free Resume Studio. It quotes no invented subscription amounts. The founder must review commercial wording, policy versions, terms and legacy content on an isolated staging copy. There is **no automatic import** from the legacy Manager Site, Service or ServicePackage data. Map any needed changes through the controlled editor and verify them before switching traffic. Existing manager data remains intact. The old /manager/ site editor controls the separate corporate view and has no publishing access to this storefront.

## Roles and publication

Use the [offline Phase 1 tool](PHASE_1_OPERATIONS.md#offline-platform-privilege) with one founder-approved change per verified identity. Each private file contains identityId, email, from, to and a new 24-hex changeId. Set from to none and to to editor for the author or publisher for the independent reviewer. The existing admin role also includes publishing privileges. Apply only to the authorized target.

```sh
node server/identity/platform.js /private/platform-role-editor.json --dry-run
node server/identity/platform.js /private/platform-role-editor.json --apply
node server/identity/platform.js /private/platform-role-publisher.json --dry-run
node server/identity/platform.js /private/platform-role-publisher.json --apply
```

Revoke by using the current role as from and none as to with a new changeId. A role switch requires revocation then a fresh grant. Role changes increment roleVersion and end the affected identity’s sessions. Existing identities without this optional field start at zero. No bulk identity rewrite is needed. A business owner or legacy manager cannot grant these roles.

1. Sign in again. Open **Content studio** from /dashboard or go directly to /admin. Open each section using the sidebar or the mobile selector. Edit fields, reorder entries or remove an item. Slugs use lowercase letters, digits and internal hyphens. Update dependent links in the same draft.
2. Choose **Save draft**. Every save creates a new immutable revision. Select a page and use **Preview**. Preview always shows the selected saved revision. Unsaved changes are held only in memory. **Submit for approval** makes the revision reviewable.
3. A different publisher opens the revision from **Revision history**, checks the preview and chooses **Verify by email**. Confirm in the same signed-in browser. Return to the original tab and choose **Approve** within five minutes.
4. The author can refresh the revision, verify by email and choose **Publish now** or **Schedule**. A publisher can also release an approved version. Browser times are local and stored as UTC. A publication changes the live pointer immediately without a redeploy. Confirm the version at /api/v1/storefront and review the public page in a signed-out browser.
5. **Withdraw** removes a draft, submission or approval from the workflow. **Cancel schedule** also requires confirmation. If another revision goes live first, create a new draft from the current live version and reapply the changes. No automatic merges occur.

The Express process checks due jobs at startup and every 15 seconds while connected, in batches of up to 20. Sleeping or stopped hosts publish only after wake or restart. The scheduler rechecks role grants and the base version. Superseded or revoked schedules become stale. Database conflicts serialize concurrent activations. Review stale entries and application errors before completing a release.

## Media

Bundled approved filenames are creatarsh-logo.png and creatarsh-logo.jpg. For additional images, an operator can configure STOREFRONT_MEDIA_ORIGIN as a trusted third-party HTTPS object storage origin, without path, credentials, query, custom port or trailing slash. Use dedicated public marketing objects only. Store approved, scanned and resized raster images under /creatarsh-public/ using the lowercase SHA-256 of their bytes plus .png, .jpg or .webp. The server requires exact MIME, signature and hash, a 4 MiB limit and no redirects. The browser only sees same-origin /media/ paths. No cookie or customer credential goes to storage.

In Media, add a stable slug, alternative text and the approved filename. Save, open the saved image and reference its slug on a page or section. Remote objects must already be accessible through the approved storage origin. This phase does not provision storage or upload binaries. Upload workflows and private customer documents must not use this public asset path. A draft reference stays out of the published library until release. A public storage object itself is not confidential.

## Rollback

- **Content** — A confirmed publisher selects a previously published version in history, previews it and chooses **Restore this version**. Restoration creates a new publication and preserves history. Check the public version, SEO, links and media. A stale expected version is rejected.
- **Feature** — Review or cancel future jobs before turning STOREFRONT_ENABLED off and restarting. Keep IDENTITY_ENABLED unchanged. Corporate mode resumes using the original manager content. The new collections remain available for a later reviewed restart. Uncancelled overdue jobs can execute when re-enabled.
- **Code** — Baseline f25e0c4 is the previous source. Revoke editor and publisher roles using the new operator command before downgrading to the old schema. Preserve audit history and collections. Follow [identity rollback precautions](PHASE_1_OPERATIONS.md#rollout-and-rollback) if identity settings also change. Do not downgrade a live database or rewrite history as part of code rollback.
