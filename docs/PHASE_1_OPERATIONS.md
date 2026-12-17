# Phase 1 operations

## Local start

Use Node 24.22.3 and npm 11.19.1. The [root setup](../README.md) installs the existing Express application, Mongoose and the pinned Nodemailer adapter. No build step is required. Keep the workspace disabled on any live deployment pending review. Starting the existing server can run legacy seeds. Use new local data only.

For a self-contained test, install mongod on PATH (tested with MongoDB Community 8.0.16) and run the following from the root. The harness creates an ephemeral loopback replica set and an in-memory test mail transport. It ignores the developer database, JWT and SMTP configuration. It removes the disposable database when finished. It needs no MongoDB service or public network.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm run test:identity:unit
npm run test:identity
npm run test:identity:mail  # requires loopback port 1025 free
npm run inventory
```

For browser tests supply Playwright 1.62.1 and Chromium (tested with 156.0.8078.79). The test uses CHROMIUM_PATH or /usr/bin/chromium. Provision Playwright outside the application install if unavailable. The suite overwrites eight synthetic screenshots under docs/design/phase1.

```sh
pwdir="$(mktemp -d)"
npm install --prefix "$pwdir" --ignore-scripts --no-audit --no-fund playwright@1.62.1
NODE_PATH="$pwdir/node_modules" npm run test:identity:browser
```

For a manual walkthrough, start a fresh replica set on an unused loopback port in a private development environment.

```sh
dbdir="$(mktemp -d)"
mongod --dbpath "$dbdir" --bind_ip 127.0.0.1 --port 27019 --replSet localtest
```

In a second terminal initialize that fresh instance once, using the installed MongoDB shell.

```sh
mongosh --quiet 'mongodb://127.0.0.1:27019/admin?directConnection=true' --eval 'rs.initiate({_id:"localtest",members:[{_id:0,host:"127.0.0.1:27019"}]})'
```

Run a private development SMTP inbox on 127.0.0.1 port 1025 with external forwarding disabled. Keep message contents and links private. Generate a new root .env using the Node snippet in [local setup](LOCAL_SETUP.md) and make these adjustments **before** starting the server.

- Set IDENTITY_ENABLED=1 and MONGODB_URI to `mongodb://127.0.0.1:27019/creatarsh_local?replicaSet=localtest`.
- Keep IDENTITY_ORIGIN at `http://127.0.0.1:5000` and use that exact URL. Match any different port. Defaults allow the local origin. Use the example loopback SMTP host and sender. Leave payment configuration blank.
- Run `npm start`. Wait for `GET /ready` to return 200. Visit `http://127.0.0.1:5000/workspace` and register with a synthetic email. Use your local inbox to finish verification. The password is chosen by the recipient. Two independent browser profiles allow testing staff invitations without sharing the session.
- If the DB lacks replica-set transactions or index creation fails, /ready and v1 stay unavailable. Correct the connection and index conflict after review, then restart. The default server can still serve the previous corporate site with IDENTITY_ENABLED=0.

## Explicit identity migration

No migration runs at application startup. Enabling identity prepares eight additive collections and their indexes. The separate CLI never loads .env or application seeds. Supply a **private process environment** with MONGODB_URI for the intended isolated database. Do not put real values in command lines. Use read-only database credentials for dry-run. The input is a private file outside source control with mode 0600. Use a new lowercase 24-hex migrationId and identityId values. A synthetic shape follows.

```json
{
  "migrationId": "000000000000000000000001",
  "rows": [
    {
      "identityId": "000000000000000000000002",
      "name": "Riya Shah",
      "email": "riya@example.invalid",
      "customerId": "000000000000000000000003",
      "managerId": "000000000000000000000004",
      "managerUsername": "example-manager"
    }
  ]
}
```

Each row requires at least one explicit source ID. Omit unused fields. Manager ID requires the exact managerUsername. A combined row requires manual evidence that both accounts belong to one person. Authorize and verify the target address for every manager independently because the historical manager login uses a username. Keep the original identifiers and plan for reproducibility. Never infer a link from email alone.

```sh
npm run identity:migrate -- /private/identity-map.json --dry-run
# Only after review on the authorized target
npm run identity:migrate -- /private/identity-map.json --apply
npm run identity:migrate -- /private/identity-map.json --dry-run
```

- Freeze changes to source accounts during the approved window. Snapshot and rehearse restore on a separate database. Check that the eight collection names in the [registry](ROUTES_AND_MODELS.md#phase-1-workspace) are free or belong to this release. Confirm TLS, replica set health, privileges, indexes and backups before applying.
- Use batches of 1–100 entries. Dry-run is the default. Output contains counts only. Review rows, unchanged, toCreate and created. A missing or inactive source, wrong address or username, duplicate source, identity collision or unexpected field stops the batch. Resolve conflicts individually. There is no automatic merge of existing users.
- Apply rechecks the plan, prepares collections and indexes, and creates records and audit events in a majority-write transaction. The infrastructure changes can remain after an aborted batch. Exact reruns skip matching rows. No passwords, bearer sessions, staff memberships, commercial entitlements or admin grants transfer. Existing source documents remain intact.
- Reserve mappings before opening registration. Existing customer addresses with no explicit mapping receive no enrollment token. A mapped person verifies the nominated inbox through registration or recovery, sets a fresh password and signs in. Customer credentials retire for the verified mapping only while the feature is active. Confirm existing client compatibility before migration. Legacy manager credentials still control only the original CMS.
- Reconcile counts, source IDs, audit events, verified enrollment, failed old credentials and personal access. The acceptance tests exercise synthetic dry-run, conflict, apply, rerun, enrollment and access. No real mapping or customer data is included.

## Offline platform privilege

Only an authorized database operator may apply a founder-reviewed change. Use a protected file outside the repository with identityId, email, from, to and a fresh unique 24-hex changeId for the approval record. A grant moves from `none` to `admin` for an active, verified account. Reverse the values and issue a new changeId to revoke. The CLI requires the current role to match and invalidates sessions atomically on either change. Keep operator identity and approval evidence in the private change record. No web request may grant platform privilege.

```sh
node server/identity/platform.js /private/platform-role.json --dry-run
node server/identity/platform.js /private/platform-role.json --apply
```

Sign in again after a grant. Open Platform, request a challenge and follow the email in the same browser. The platform event list is the only elevated v1 capability in this phase. The mailbox is also the recovery channel. Email step-up does not provide phishing-resistant MFA.

## Rollout and rollback

1. Production remains gated. Resolve the [release blockers](IMPLEMENTATION_STATUS.md), verify SMTP delivery and provider logging policies, review existing Render settings privately, confirm proxy hops, test a restore, review legacy clients and obtain production approval. Production requires exact canonical CORS_ORIGINS and IDENTITY_ORIGIN of `https://creatarsh.in`, valid independent random JWT secrets, authenticated TLS SMTP on port 465 and a sender at creatarsh.in. The health check tests database preparation. Email delivery must be checked separately.
2. Before any enrollments, revert by disabling IDENTITY_ENABLED, restarting on the reviewed configuration and rechecking the corporate homepage, /manager/ and /ready. The previous source baseline is `355fbfe`. Preserve the new collections and audit log.
3. After enrollment, first block sign-in traffic and freeze changes. Disabling identity restores the legacy credential paths. Keep mapped accounts blocked at ingress or in the legacy account policy until safely re-enrolled. Rotate the customer JWT secret and force reviewed password resets before reopening old access. Do not restore old active sessions. Invalidate outstanding proofs, invitations and sessions under an approved incident procedure before later reactivation.
4. Prefer a forward correction to deleting identities. For an erroneous mapping, suspend the affected identity and deny legacy access, identify linked records by migrationId and targetId, reconcile sessions, roles, last owners and customer links, then apply an individually reviewed remediation. Retain the audit history. For a restore, reconcile all writes since the snapshot on an isolated copy before cutover. No automated deletion, production migration or history rewrite is included.
