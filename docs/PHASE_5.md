# Customer portal and customization studio

## Local pilot

Use Node 24.22.3 and npm 11.19.1 at the repository root. Put mongod on PATH (tested with 8.0.16). Browser tests use Playwright 1.62.1 available on NODE_PATH and Chromium at /usr/bin/chromium or CHROMIUM_PATH. No compilation or new runtime package is required.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm run test:portal
npm run test:portal:browser
```

Both tests start isolated local replica sets and use synthetic mail and test provider responses inside the runner. Browser results regenerate [desktop and mobile screenshots](design/README.md#phase-5). Set PORTAL_SCREENSHOTS to use a different output directory. The runner never needs a developer database URL or external credentials.

For manual use follow [Phase 4 setup](PHASE_4.md) on a disposable development replica set with a test inbox. Enable PORTAL_ENABLED=1 with IDENTITY_ENABLED=1, ANNUAL_ENABLED=1 and OPERATIONS_ENABLED=1. Run `npm run check:env` and `npm start`. The annual adapter requires dedicated sandbox credentials for interactive use. Keep the production flags off. No user or tenant is granted access by startup.

1. Complete the annual pilot through launch. Select the business in /workspace. Enable Contacts in Business operations. Enable Sales and its dependencies for orders and invoices. Add a customer with a unique verified recipient address. Record a sale for this contact to exercise invoice display.
2. The business owner opens Portal studio. Enter title, permanent slug, introduction and a theme. Enable the relevant modules and choose fields, table columns, workflow, metrics and report grouping. Save privately, review the preview, then publish. The only public path is `https://creatarsh.in/b/:slug`. The preview is a workspace view. No draft URL is issued. A step-up verified platform admin can use Customization with an explicit business ID for configuration only.
3. Open Customer desk. Check the contact, address and Invite permissions before sending. A link is private, single-use and expires after 48 hours. A replacement invalidates its predecessor. A failed delivery is invalidated. Do not forward or log links.
4. The recipient opens the link, signs in with the verified email and confirms the relationship. New users register first and reopen their invitation. In Personal → My businesses they can select a linked business. A matching address, staff role or public slug alone confers no access. Approved in-app updates are optional.
5. Owners review requests in Customer desk. Expand a request to move it through the published workflow. Approve notification explicitly to send a fixed in-app status update to an opted-in customer. No SMS, marketing broadcast, free-form email, external automation or customer file upload is included.
6. Revoke a relationship to stop access. To change grants, revoke then invite the same verified customer again. Never reuse an existing contact for another person. A changed email invalidates old access even if changed back. Use a new customer record for a different identity.

## Scope and data

The public page exposes title, theme, introduction and currently available module names. It has a no-script Content Security Policy and no customer records. Portal reads require current entitlement including read-only grace. Writes require active service. Operations module settings, current publication and per-invitation grants are intersected on every customer request. An expired invitation, refund hold, revoked link or disabled module does not make its records public. The Phase 4 owner export policy remains separate.

Invoices come from Phase 4 posted sales for the exact linked contact. Only payments on those invoices and related reversals contribute to balances. A request for an order records the current item and price snapshot. It does not reserve stock, post another invoice or charge a card. An appointment is a proposed time until accepted. The pilot allows one accepted appointment per business at the exact UTC start instant. It does not model durations, employee calendars or overlapping intervals. Support uses structured requests with status updates.

Each request retains its original version, labels, answers and workflow. Configured table columns select stored keys. Treat keys as stable across versions. Dashboard and grouped report counts use visible requests. The pilot bounds historical requests per business to the existing plan posting cap, independently of the accounting journal. The relationship view is owner-scoped across businesses. Per-business pages, invoices, requests and notices always recheck the business and relationship. Text downloads use the existing personal note owner filter. No object storage was provisioned.

## Contracts

All paths in the table are relative to /api/v1. Use the existing authenticated cookie, exact Origin and X-CSRF-Token for JSON POSTs. No query parameters are accepted. B is `/businesses/:businessId/portal`, S is B plus `/studio` or the step-up admin equivalent `/platform/businesses/:businessId/portal/studio`. R is `/personal/relationships/:businessId/:linkId`. See [registered paths](ROUTES_AND_MODELS.md#phase-5-portal-and-studio) and [client matrix](CLIENT_API_MATRIX.md#phase-5-portal-and-studio).

| Operation | Contract |
|---|---|
| GET S | Registry, available dependencies, live config, history, live version and counter |
| POST S/draft | base equal to live, counter equal to current counter, config. Returns version |
| POST S/preview | version. Returns private page fields and full config |
| POST S/publish | base and latest draft version. Current dependencies and uniqueness rechecked |
| POST S/rollback | base and previously published version. Creates a new live revision with source |
| GET B | Owner-only customers, link state, requests, configured dashboard and grouped report |
| POST B/invite | contactId, revision and grants array. Sends to the stored contact address only |
| POST B/revoke | linkId. Invalidates current or pending access |
| POST B/transition | requestId, current status and next permitted status |
| POST B/notify | requestId and current status. One approval per request status and relationship |
| POST /customer-links/preview | token from private URL fragment. Returns business title, slug and available grants |
| POST /customer-links/claim | token and boolean consent. Returns businessId and linkId |
| GET /personal/relationships | Verified active relationships for signed-in personal owner |
| GET R | Own invoices, requests, permitted forms, allowed order catalogue and approved notices |
| POST R/requests | version, module, requestKey (32 lowercase hex digits) and values by key. Orders add itemId, revision and quantity 1–100. Appointments add a future UTC ISO slot at minute precision within 366 days |
| POST R/consent | enabled boolean for in-app notices |
| GET /personal/files/:id | Own note rendered as a text download descriptor with name and text |

Repeat an uncertain submission with the same request key and identical body. A reused key with changed content conflicts. Invalid fields or invitation return 400. Missing authentication returns 401. Permission, CSRF and entitlement denials return 403. Unavailable relationships and foreign references return 404. Stale publication, conflicts and disallowed transitions return 409. Rate limiting returns 429 and delivery failure returns 503.

### Version 1 example

```json
{
  "schema": 1,
  "slug": "willow-studio",
  "title": "Willow Studio",
  "summary": "Review invoices or ask about a journal.",
  "theme": "forest",
  "modules": ["invoices", "support", "notifications"],
  "forms": [{
    "module": "support",
    "label": "Ask for help",
    "fields": [
      {"key":"topic","type":"choice","label":"Topic","choices":["Delivery","Binding"],"required":true},
      {"key":"details","type":"text","label":"Details","required":true}
    ],
    "columns": ["status","created","topic"],
    "workflow": "direct"
  }],
  "dashboard": ["open","completed"],
  "groupBy": "status"
}
```

Every enabled order, support or appointment module requires one form with 1–8 fields. Allowed types are text, bounded integer number and choice. Dashboard metrics are total, open, completed and declined. Group by module or status. Themes are forest, olive and teal. Direct moves pending requests to completed or declined. Review requires acceptance before completion and allows decline. Appointments require review. The server accepts no expressions, templates, URLs for actions, executable scripts or changes to role, entitlement or payment policy.

## Migration and rollback

Dry-run the registry with `npm run inventory` and rehearse the test suites on disposable data. At first enabled connection five collections are initialized with indexes for publications, revisions, links, requests and approved notices. Existing contact records without an email epoch are treated as epoch zero. No existing invoice, credential or user is rewritten. No automatic relationships or public pages are created.

Use Restore in version history to republish a compatible prior configuration at a new version. A disabled dependency blocks restoration and leaves the current version intact. No historical requests or links are rewritten. For a feature rollback, stop writes, revoke outstanding invitations, set PORTAL_ENABLED=0, restart and verify that public pages and portal APIs are unavailable. Preserve all data, epochs and audit history. If reverting to older code that cannot maintain email epochs, revoke all links and require fresh verified claims before reactivation. Do not drop collections or restore a stale database over production.
