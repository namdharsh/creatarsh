# Current main changes

GitHub main d744830 added customer/css/corporate.css, customer/js/corporate.js, manager/motion.js and docs/WEBSITE_CMS_MANAGER.md. The corporate homepage and CMS are the current entry points. The homepage uses GET /api/public/content and POST /api/public/leads. The Site schema and manager allowlist include navigation, SEO, theme and collections. Public legacy routes redirect to the homepage. Local opt-in preview restores the older customer paths. The following inventory describes the original upload.

# Source and feature inventory

## Provenance

The input website.zip SHA-256 was `73b56af782ed06ad5e383fdda5f743deb0c81eb56ea1ffad2cb714baa5ad7711`. It had 1,089 entries including directory records and Git metadata. The inspected main tree at `0d2df6fa8dfb3facfcac96b6d93b979d3cfd31e4` had 191 tracked files and clean status. An ignored server/.env was present outside Git. It was excluded before local startup. Only the local index, objects and refs needed for inspection were used. No hooks or remote configuration were imported.

docs/CREATARSH_MASTER_PLAN.md was absent from the upload and reachable history. The founder's chat checklist defines this Phase 0. No prior phase gate applies. References in older deployment, identity, publisher, advertising, payment and audit documents were checked against server/server.js. They do not establish feature availability.

## Directory map

| Location | Contents and role |
|---|---|
| Root, .github/workflows | npm entry point, locks, runtime pins, CI, Render descriptor, sitemap, robots and historical notes. patch_admin.py is a historical source patcher and was not run. |
| customer | Public HTML, auth pages, customer account, business dashboard shell, manifest and service worker. |
| customer/assets, css, js | Existing logo, styles, site.js primary client and separate saas-storefront.js product client. |
| customer/legal | Terms, privacy, refunds, cookies, AI, acceptable use, IP and service agreement static pages. |
| customer/discovery/{css,js}, discovery HTML | Directory and business page templates including unavailable and not-found states. API and template substitution routes absent. |
| customer/portfolio | Index plus car-dealership, clinic-hospital, coaching-institute, corporate-company, ecommerce, fitness-gym, luxury-hotel, real-estate and saas-business-software examples. Pretty URLs redirect to services. |
| customer/service-routes | app-development, branding-design, custom-systems, e-commerce, ui-ux-design and web-development HTML. Service detail aliases redirect to services. |
| customer/tools, tools/resume/{assets,tests} | Digital tools listing and standalone client-side resume editor, templates gallery, logo, print/export, local storage and smoke checks. |
| manager, manager/{assets,css,js} | Legacy /manager/ dashboard and CMS, separate admin and SaaS catalogue shells, assets and theme. |
| server | server.js registers all active models and business routes inline. Separate compatible npm entry point. |
| server/config | Active env parsing/startup and a separate database helper. Actual DB connection is still inline. |
| server/middleware | Security, health and auth throttling wired. Standalone validation and error helpers are not applied globally. |
| server/lib | Business directory filters, logger/redaction, payment signatures, publisher security, private storage and static ZIP inspection. Helpers are not proof of mounted routes. privateObjectStorage requires undeclared @aws-sdk/client-s3. Left inactive pending approved storage work. |
| server/test, tests, scripts | Twelve inherited server test files, digital tools smoke, Phase 0 tests, disposable integration, syntax, template, inventory, test reporting and packaging tools. |
| apps/admin_flutter | lib/main, screens/admin_app, services/admin_api, test. Uses secure storage and manager login/me. Moderation, claims, deployments, audit and health depend on absent v1 admin APIs. |
| apps/business_flutter | lib/main, models/business_workspace, screens/business_app, services/business_api, test and Android scaffold. Secure storage and customer identity, then unsupported memberships, dashboard, profile, analytics, enquiries and store. |
| apps/customer_flutter | lib/main, models/business, screens/home_screen and business_screen, services/api_client, test and Android scaffold. Public discovery, geolocation, links and favourites need directory endpoints. |
| apps/{business,customer}_flutter/android | Gradle settings, app/src/main manifest, kotlin/in/creatarsh/{business,customer} activities and res/values styles. No full build verification. |
| shared, docs, uploads | Architecture notes, runbooks and evidence. uploads contains only a placeholder. No private files included. |

Use git ls-files for the integrated tree.

## Observed capabilities and gaps

- **Website and CMS.** / and /services load Site, Service, Banner, FAQ and related legacy content. /buy uses ServicePackage. The manager supports services including digital tools, portfolio, testimonials, FAQ, banners, site and catalogue operations. Navigation, legal HTML, portions of copy and page layouts remain static. There is no comprehensive role-aware CMS, schema-versioned studio or publishing lifecycle. /products and /products/:slug are unregistered despite the alternate pages under /customer. /admin and /business-dashboard are unregistered. Static /manager/admin.html and /customer/business-dashboard.html do not confer authority.
- **Identity.** Manager and Customer are independent bcrypt-backed identities with typed bearer JWTs stored in browser localStorage. JWT defaults now use 12 hours and 7 days respectively. Verification checks active records and denies DB outages. Legacy managers still have broad global permissions, including finance and privacy. No universal principal, tenant membership, customer relationship authorization, MFA, sensitive-operation step-up or comprehensive auditing. Browser storage, token revocation, input validation, async error handling, CSRF strategy, CSP and trusted proxy assumptions need further review. The limiter covers three credential endpoints only and is process-local.
- **Customer area.** Registration, login and profile access were exercised. Projects, quotes, invoices, contracts, approvals, documents, consent, privacy, notification and payment routes exist. Customer GET orders and GET tickets are missing. The account panel catches optional errors and can display misleading empty lists. Its Promise.all destructuring also drops the contracts result. Password recovery, email verification, alternate product, directory, v1 business and admin APIs have client code without matching registrations. See the matrix for each method.
- **Money.** Booking enquiries record zero paid and create related entries without an atomic transaction. Razorpay order amounts use database package data. Verification checks checkout HMAC, provider order, amount and capture status. The webhook uses raw bytes for the exact registered URL, HMAC and amount/currency checks. Payment.transactionId is indexed but not unique. No complete persisted replay ledger, transactional reconciliation, accepted-quote pricing, annual entitlement, refund or renewal lifecycle. Mutable manager order and payment paths remain. Existing seeds contain legacy offers and billing language. Do not treat them as approved commercial policy.
- **Data boundaries.** The 24 registered schemas use global identifiers or individual customer references. There are no business membership models or tenant indexes. Some reads constrain customer IDs. No evidence supports blanket record or field isolation. No versioned product, ad, publishing or tenant API is implemented. Keep incomplete clients and the entire snapshot out of production.
