# Storefront and content API

The public site, dashboard, admin shell and APIs use paths on https://creatarsh.in. Phase 2 requires both feature switches. The [registry](ROUTES_AND_MODELS.md#phase-2-storefront) and [client calls](CLIENT_API_MATRIX.md#phase-2-storefront) are generated from the mounted handlers and reviewed call templates.

## Public surfaces

| Path | Purpose |
|---|---|
| / | Hero, navigation, banners, featured products, sections, footer and policy links |
| /products, /industries, /pricing, /tools | Collections with individual /:slug detail pages |
| /tools/resume/templates.html, /tools/resume/ | The installed Resume Studio template chooser and editor |
| /pages/:slug, /legal/:slug | Published pages and policy articles |
| /search?q= | Published text search across products, industries, plans, tools, pages and policies, maximum 100 characters |
| /contact | Project enquiry, free demo or quote through the existing public lead handler |
| /media/:slug | Published image reference resolved from the current library |
| /sitemap.xml | Current public content paths excluding search, account and admin |
| /dashboard, /account, /workspace | Account shell. Sign in to see personal data, workspaces and content links for authorized staff |
| /admin | Private content UI. Anonymous users redirect to login. Unauthorized users get 403 |
| /admin/preview/:number?path=/pricing | Private server-rendered preview, default home. Only known page paths are accepted. Optional q applies to search |
| /admin/preview/:number/media/:slug | Protected image from a particular revision |

The storefront replaces matching corporate redirects only when enabled. /services, /service and /catalogue redirect to /products. /packages and /buy redirect to /pricing. /support, /grievance and /start-project lead to /contact. /about leads to /pages/about. Resume Studio has a fixed static file allowlist. Removing the registry entry removes discovery links. It does not uninstall the tool.

`GET /api/v1/storefront` returns `{version, products, industries, tools, plans, pages, policies}` from the live revision. Each entry includes title, summary and path. Plans also include price and paise. There are no preview selectors or arbitrary query filters. HTML pages use the same published snapshot directly. Missing slugs return 404. Public pages and CMS responses bypass caches. Search and preview pages are marked noindex. The server escapes output and builds the canonical link and sitemap from trusted paths.

`POST /api/public/leads` is the existing compatible contact endpoint. Storefront mode requires JSON and the exact origin, applies a 16 KiB limit and 20 requests per IP per 15 minutes, and checks name, email and requirements. The UI shows a reference only after 201 with an enquiryId. It collects no payment.

## Authentication and access

Use the [Phase 1 session protocol](IDENTITY_API.md). A verified identity with an active editor, publisher or admin platform role is required for CMS reads and previews. Business ownership, a legacy manager JWT and an anonymous session grant no CMS permission. Each write requires JSON, the session cookie, the exact origin and X-CSRF-Token. The rate limit for the revisions subtree is 100 per IP in 15 minutes in addition to the common v1 limits.

`POST /api/v1/platform/challenge` with an empty object emails a one-use proof to eligible users. `POST /api/v1/platform/confirm` takes a token in the same session. Confirmation lasts five minutes and switching workspace clears it. The platform audit endpoint remains restricted to elevated platform admins. CMS reads, previews, edits, workflow transitions, scheduled outcomes, permission changes and restorations write platform audit events without message bodies or cookies.

## Versioned editing

| Request under /api/v1 | Input | Result |
|---|---|---|
| GET /cms | optional before, an exclusive version cursor | live, sets, assets and the latest 30 history entries without site bodies |
| GET /cms/revisions/:number | Positive revision number | Stored snapshot and workflow metadata |
| POST /cms/revisions | base equal to the current live number, site equal to a complete validated snapshot | New private draft with number and status |
| POST /cms/revisions/:number/:operation | Operation-specific JSON below | Updated number and status. Rollback returns a newly published revision |

For editing, fetch the schema and the live revision. Copy its site value, apply changes to the copy and submit it with the current base. The site is an immutable, whole-site snapshot. Products, plans, policies and navigation are versioned together. A saved draft never edits an approved or published version in place. History orders by revision number. A published status records past publication. The live pointer alone determines visibility.

| Operation | Body | Access and state |
|---|---|---|
| submit | {} | Draft author submits their own draft |
| approve | {} | A different publisher or platform admin with email confirmation approves a submitted revision |
| publish | {} | Confirmed author, publisher or admin activates the approved revision |
| schedule | scheduledFor, a future UTC ISO timestamp including milliseconds and Z | Same authority as publish. Browser converts the chosen local date and time |
| withdraw | {} | Author, publisher or admin withdraws a draft, submission, approval or scheduled release. Scheduled cancellation requires confirmation |
| rollback | expectedLive, the current live number | Confirmed publisher or admin restores a different previously published snapshot as a new version |

CMS JSON requests on the revisions subtree accept up to 172 KiB. The serialized site has a 160 KiB limit. Every record follows the field limits in `server/storefront/schema.js`. Required fields are present even when their allowed empty value is an empty string. Lists default to at most 50 entries. Home is a single object. Navigation allows 1–6 items and banners allow up to three. Each fixed listing, search and contact path has one heading. The CMS keeps these field groups separate.

- Home, headings, navigation, banners and sections control plain copy, order, approved paths, media and SEO. Sections use placement for an existing public page.
- Products reference industries by slug. Plans reference a product. Annual INR requires positive integer paise up to 12 digits. Free and Annual quote require null paise. Display values cannot authorize a charge or modify accepted quotes, packages, bookings, refunds, subscriptions or entitlements.
- Pages and policies use plain text. Paragraphs are separated by blank lines. Media references resolve to bundled assets or operator-approved raster objects. See [media setup](PHASE_2_OPERATIONS.md#media).
- Tool launchers come from the installed registry. The only installed launcher at this baseline is resume. No editor-controlled script, executable upload, custom HTML, CSS, arbitrary URL, origin, role, secret or payment field is accepted.

Invalid content, time or fields return 400. Missing authentication returns 401. A missing role, independent reviewer, step-up or CSRF fails with 403. Missing revisions return 404. A stale base, expired approval or invalid state transition returns 409. Oversize requests return 413. Throttling returns 429. Unavailable dependencies return 503. API errors use the existing `error.code` contract with the global message form for parser and origin errors. Never retry a write blindly after a connection failure. Check history and the live pointer first.
