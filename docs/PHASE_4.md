# Business operations pilot

## Setup and activation

The homepage uses the shared green and white foundation, existing logo, corporate CMS and enquiry form. The Sales, Stock and Customers preview uses labelled examples that never access a tenant. The account link appears when identity is enabled. The separately configured Phase 2 storefront retains its own published homepage.

Use Node 24.22.3, npm 11.19.1 and a local mongod on PATH (tested with 8.0.16). The project runs directly from source. From the repository root run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:env
npm run test:operations
npm run test:operations:browser
```

Browser tests need Playwright 1.62.1 on NODE_PATH and Chromium at /usr/bin/chromium or CHROMIUM_PATH. The runner starts a loopback replica set, captures email and simulates external provider HTTP in the test process. It exercises registration, quote acceptance, gateway verification, implementation, launch, authorization and data operations. No developer credentials are needed. The browser test regenerates [eight screenshots](design/phase4/). Use `npm start` without flags or database credentials for the public shell at http://127.0.0.1:5000/.

For an interactive business pilot, follow the [identity](PHASE_1_OPERATIONS.md) and [annual test](PHASE_3.md) setup on a fresh development replica set. Enable IDENTITY_ENABLED, ANNUAL_ENABLED and OPERATIONS_ENABLED with value 1 and use only synthetic records and dedicated test credentials. Restart with `npm start`. Follow the agreement through verified **test** checkout, readiness and owner-approved launch. No subscription bypass is available. Production rejects annual test mode.

1. At /workspace select the business. Open **Business operations → Settings & data** as owner. Enable all six modules for the full workflow. New tenants have none enabled.
2. Add a customer and supplier in Contacts. Create a product and service in Catalogue. Enter prices in rupees in the UI. Add positive opening stock with a reason.
3. In Sales select the customer, add one line per item and post. A sale removes product units only. Record an amount actually received against an open invoice. The pilot never collects money.
4. Record a paid supplier expense. Compare the Reports tab with Stock and the JSON export. Activity shows the last 100 business events. The journal preserves posted entries and reversal details.
5. To correct an entry, an owner expands Correct, supplies a reason and posts the reversal. Reverse associated payments before reversing an invoice. Post a replacement separately. Stock cannot fall below zero. Reversal entries cannot be reversed.

## Authorization and limits

Every route requires the selected tenant and active membership. A platform role never substitutes for membership. Viewer has read access to all enabled modules, including contact details and financial information. Editor can also add and revise directory records, post stock, invoices, receipts and expenses. Only owners configure modules, validate or import files, reverse entries and download exports. All POST calls require same-origin JSON and the Phase 1 CSRF header. The owner-only team permission is reused for owner commands.

| Module | Requires |
|---|---|
| contacts, catalogue | No other module |
| stock | catalogue |
| sales | contacts, stock |
| expenses | contacts |
| reports | sales, expenses |

Availability follows the accepted and launched annual quote. The proposed pilot caps are 100 directory records and 500 original postings for Starter, 500 and 2,000 for Team. Corrections stay available at the cap. Disabling a module hides its rows in views and exports, retains records and does not reset limits. Stock balances include historical sale movements. Export needed modules before turning them off. Seven days of read-only grace and 30 further days of owner export follow expiry. Refund holds and subsequent expiry deny access. These are provisional rules pending founder review.

## API

Base `/api/v1/businesses/:businessId/operations`. [Registered paths and schemas](ROUTES_AND_MODELS.md#phase-4-business-operations) and [browser inventory](CLIENT_API_MATRIX.md#phase-4-operations-pilot). No query parameters. GET base returns a consistent snapshot with modules, version, plan, limits, role flags, currency, enabled records, journal and optional stock, movements and totals. GET /export returns the same shape under the export policy and audits the download. Reports cover all time, use INR and exclude reversed amounts. Net cash equals receipts less paid expenses. Outstanding equals invoiced less received. These are operational figures, not profit, GST filings or statutory accounts.

POST commands use `{"requestId":"<32 lowercase hex digits>","data":{...}}`. Generate a fresh key for each intent. Retry an uncertain response with the same actor, key and identical JSON field order. Success returns ids and a retry can include replay true. Altering a committed request under that key yields 409. Validate is the only POST without the command envelope.

| POST suffix | Input |
|---|---|
| /modules | modules array, version from current snapshot |
| /records | One directory row as below |
| /revise | recordId, revision, values containing a complete replacement row with unchanged kind and code |
| /stock | itemId, signed nonzero integer quantity, reason |
| /invoices | customerId, lines of itemId, revision and quantity. Between 1 and 20 distinct items |
| /payments | invoiceId, paise, method from cash, bank, upi or card |
| /expenses | supplierId, paise, reason |
| /reverse | entryId and reason |
| /validate | Raw object containing rows. Returns valid, count and one-based errors |
| /import | Command data containing rows. Revalidated atomically. Row failures return errors and imported 0, even on HTTP 200 |

Common responses include 400 for malformed fields, 401 for no session, 403 for membership, module or entitlement denial, 404 for foreign or unknown references and 409 for conflicts, insufficient stock, overpayment or caps. Quantities are whole units up to 100,000 per line or adjustment. Unit prices are positive integer paise up to 100,000,000. A posting is capped at 10,000,000,000 paise. The server reads current catalogue prices and snapshots item details. Customer receipts never affect platform subscription status.

### Import and export

Use a UTF-8 JSON array with 1–25 rows per file, up to 90 KB in the browser. The API accepts a 96 KiB envelope for validation and import. Codes are case-insensitive, unique per business, 1–24 ASCII letters, numbers, underscores or hyphens starting with a letter or number. Contact rows optionally accept email, phone and note. Price is required only for catalogue rows.

```json
[
  {"kind":"customer","code":"C01","name":"Asha Patel"},
  {"kind":"supplier","code":"S01","name":"Maple Mill"},
  {"kind":"product","code":"P01","name":"Linen journal","paise":45025},
  {"kind":"service","code":"T01","name":"Monogram","paise":10000}
]
```

Directory batches omit internal IDs and can be imported into a new workspace. Full journal exports are for reconciliation and safekeeping. The importer cannot set tenant IDs, balances, payment status or financial history. Store exports privately.

## Migration and rollback

No live data migration, dependency change, historical invoice import or identity mapping. For a rehearsal, run `npm run inventory` without a database, then run the disposable tests. First enabled connection adds operationssettings, operationsrecords, operationsentries and operationscommands with tenant-prefixed indexes. The reversal uniqueness constraint applies only to rows with a reverses field. Check /ready before admitting users. Existing legacy startup seeds may write on connection. Never run this rehearsal against production.

For rollback stop writes, export required active modules, disable OPERATIONS_ENABLED and restart. Confirm the pilot routes are absent and the earlier workspace still loads. Retain collections and audit history. A reviewed revert of the release commit restores the previous website styling. Never delete the journal or replay exported financial entries as new sales.
