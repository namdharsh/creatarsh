# Client API compatibility

170 caller/method/path rows, 77 unmatched rows, 52 distinct unmatched method/path pairs.

Browser calls were reviewed manually, expanding modes and CMS keys. Dart request literals come from the service files plus the admin screen. Query strings are omitted, placeholders are normalized and repeated calls in a file are collapsed. Includes dormant clients and the opt-in preview. corporate.js is the current public client. Refresh the reviewed list in scripts/inventory.js when the UI changes. MATCH describes registration only. MISSING falls through to JSON 404.

## Phase 5 portal and studio

- MATCH GET `/api/v1/businesses/:businessId/portal/studio`
- MATCH POST `/api/v1/businesses/:businessId/portal/studio/draft`
- MATCH POST `/api/v1/businesses/:businessId/portal/studio/preview`
- MATCH POST `/api/v1/businesses/:businessId/portal/studio/publish`
- MATCH POST `/api/v1/businesses/:businessId/portal/studio/rollback`
- MATCH GET `/api/v1/platform/businesses/:businessId/portal/studio`
- MATCH POST `/api/v1/platform/businesses/:businessId/portal/studio/draft`
- MATCH POST `/api/v1/platform/businesses/:businessId/portal/studio/preview`
- MATCH POST `/api/v1/platform/businesses/:businessId/portal/studio/publish`
- MATCH POST `/api/v1/platform/businesses/:businessId/portal/studio/rollback`
- MATCH GET `/api/v1/businesses/:businessId/portal`
- MATCH POST `/api/v1/businesses/:businessId/portal/invite`
- MATCH POST `/api/v1/businesses/:businessId/portal/revoke`
- MATCH POST `/api/v1/businesses/:businessId/portal/transition`
- MATCH POST `/api/v1/businesses/:businessId/portal/notify`
- MATCH GET `/api/v1/personal/files/:id`
- MATCH POST `/api/v1/customer-links/preview`
- MATCH GET `/api/v1/personal/relationships`
- MATCH GET `/api/v1/personal/relationships/:businessId/:linkId`
- MATCH POST `/api/v1/personal/relationships/:businessId/:linkId/requests`
- MATCH POST `/api/v1/personal/relationships/:businessId/:linkId/consent`
- MATCH POST `/api/v1/customer-links/claim`

## Phase 4 operations pilot

- MATCH GET `/api/v1/businesses/:businessId/operations`
- MATCH GET `/api/v1/businesses/:businessId/operations/export`
- MATCH POST `/api/v1/businesses/:businessId/operations/modules`
- MATCH POST `/api/v1/businesses/:businessId/operations/validate`
- MATCH POST `/api/v1/businesses/:businessId/operations/import`
- MATCH POST `/api/v1/businesses/:businessId/operations/records`
- MATCH POST `/api/v1/businesses/:businessId/operations/revise`
- MATCH POST `/api/v1/businesses/:businessId/operations/stock`
- MATCH POST `/api/v1/businesses/:businessId/operations/invoices`
- MATCH POST `/api/v1/businesses/:businessId/operations/payments`
- MATCH POST `/api/v1/businesses/:businessId/operations/expenses`
- MATCH POST `/api/v1/businesses/:businessId/operations/reverse`

## Phase 3 workspace in test mode

- MATCH GET `/api/v1/businesses/:businessId/annual`
- MATCH POST `/api/v1/businesses/:businessId/annual/request`
- MATCH POST `/api/v1/businesses/:businessId/annual/accept`
- MATCH POST `/api/v1/businesses/:businessId/annual/checkout`
- MATCH POST `/api/v1/businesses/:businessId/annual/reconcile`
- MATCH POST `/api/v1/businesses/:businessId/annual/launch`
- MATCH POST `/api/v1/businesses/:businessId/annual/renewal`
- MATCH GET `/api/v1/businesses/:businessId/annual/projects`
- MATCH POST `/api/v1/businesses/:businessId/annual/projects`
- MATCH GET `/api/v1/businesses/:businessId/annual/projects/export`
- MATCH GET `/api/v1/platform/businesses/:businessId/annual`
- MATCH POST `/api/v1/platform/businesses/:businessId/annual/quote`
- MATCH POST `/api/v1/platform/businesses/:businessId/annual/reconcile`
- MATCH POST `/api/v1/platform/businesses/:businessId/annual/implement`
- MATCH POST `/api/v1/platform/businesses/:businessId/annual/ready`

## Phase 2 storefront

8 additional calls match in storefront mode. The public pages are rendered server-side. Phase 1 account calls also remain active.

| Caller | Method | API path | Result |
|---|---|---|---|
| `customer/js/storefront.js` | POST | `/api/public/leads` | MATCH · public |
| `customer/js/workspace.js` | GET | `/api/v1/storefront` | MATCH · published only |
| `customer/js/content-admin.js` | GET | `/api/v1/session` | MATCH · optional session |
| `customer/js/content-admin.js` | GET | `/api/v1/cms` | MATCH · CMS editor |
| `customer/js/content-admin.js` | GET | `/api/v1/cms/revisions/:number` | MATCH · CMS editor |
| `customer/js/content-admin.js` | POST | `/api/v1/cms/revisions` | MATCH · CMS editor |
| `customer/js/content-admin.js` | POST | `/api/v1/cms/revisions/:number/:operation` | MATCH · CMS action + step-up where required |
| `customer/js/content-admin.js` | POST | `/api/v1/platform/challenge` | MATCH · platform access |

## Phase 1 workspace

45 additional workspace calls match with IDENTITY_ENABLED=1. This list is separate from the historical matrix below. Legacy preview and workspace mode cannot run together.

| Caller | Method | API path | Result |
|---|---|---|---|
| `customer/js/workspace.js` | GET | `/api/v1/session` | MATCH · optional session |
| `customer/js/workspace.js` | POST | `/api/v1/auth/register` | MATCH · CSRF + throttle |
| `customer/js/workspace.js` | POST | `/api/v1/auth/verify` | MATCH · CSRF + one-time link |
| `customer/js/workspace.js` | POST | `/api/v1/auth/recover` | MATCH · CSRF + throttle |
| `customer/js/workspace.js` | POST | `/api/v1/auth/reset` | MATCH · CSRF + one-time link |
| `customer/js/workspace.js` | POST | `/api/v1/auth/login` | MATCH · CSRF + credentials |
| `customer/js/workspace.js` | POST | `/api/v1/auth/logout` | MATCH · session |
| `customer/js/workspace.js` | GET | `/api/v1/sessions` | MATCH · session |
| `customer/js/workspace.js` | DELETE | `/api/v1/sessions/:id` | MATCH · session |
| `customer/js/workspace.js` | POST | `/api/v1/businesses` | MATCH · session |
| `customer/js/workspace.js` | POST | `/api/v1/workspaces/switch` | MATCH · session + membership |
| `customer/js/workspace.js` | POST | `/api/v1/invitations/preview` | MATCH · session + recipient |
| `customer/js/workspace.js` | POST | `/api/v1/invitations/accept` | MATCH · session + recipient |
| `customer/js/workspace.js` | POST | `/api/v1/platform/challenge` | MATCH · platform access |
| `customer/js/workspace.js` | POST | `/api/v1/platform/confirm` | MATCH · platform access + email |
| `customer/js/workspace.js` | GET | `/api/v1/platform/audit` | MATCH · platform admin + step-up |
| `customer/js/workspace.js` | GET | `/api/v1/businesses/:businessId/members` | MATCH · member · team |
| `customer/js/workspace.js` | POST | `/api/v1/businesses/:businessId/invitations` | MATCH · member · team |
| `customer/js/workspace.js` | DELETE | `/api/v1/businesses/:businessId/invitations/:id` | MATCH · member · team |
| `customer/js/workspace.js` | PATCH | `/api/v1/businesses/:businessId/members/:id` | MATCH · member · team |
| `customer/js/workspace.js` | DELETE | `/api/v1/businesses/:businessId/members/:id` | MATCH · member · team |
| `customer/js/workspace.js` | GET | `/api/v1/businesses/:businessId/audit` | MATCH · member · audit |
| `customer/js/workspace.js` | GET | `/api/v1/personal/notes` | MATCH · personal owner |
| `customer/js/workspace.js` | POST | `/api/v1/personal/notes` | MATCH · personal owner |
| `customer/js/workspace.js` | PATCH | `/api/v1/personal/notes/:id` | MATCH · personal owner |
| `customer/js/workspace.js` | DELETE | `/api/v1/personal/notes/:id` | MATCH · personal owner |
| `customer/js/workspace.js` | POST | `/api/v1/personal/notes/:id/comments` | MATCH · personal owner |
| `customer/js/workspace.js` | GET | `/api/v1/personal/export` | MATCH · personal owner |
| `customer/js/workspace.js` | GET | `/api/v1/businesses/:businessId/notes` | MATCH · member · read |
| `customer/js/workspace.js` | POST | `/api/v1/businesses/:businessId/notes` | MATCH · member · write |
| `customer/js/workspace.js` | PATCH | `/api/v1/businesses/:businessId/notes/:id` | MATCH · member · write |
| `customer/js/workspace.js` | DELETE | `/api/v1/businesses/:businessId/notes/:id` | MATCH · member · write |
| `customer/js/workspace.js` | POST | `/api/v1/businesses/:businessId/notes/:id/comments` | MATCH · member · write |
| `customer/js/workspace.js` | GET | `/api/v1/businesses/:businessId/export` | MATCH · member · export |
| `customer/js/care.js` | GET | `/api/v1/personal/care` | MATCH · personal owner |
| `customer/js/care.js` | POST | `/api/v1/personal/care` | MATCH · personal owner |
| `customer/js/care.js` | GET | `/api/v1/personal/care/export` | MATCH · personal owner |
| `customer/js/care.js` | GET | `/api/v1/businesses/:businessId/care` | MATCH · selected owner |
| `customer/js/care.js` | POST | `/api/v1/businesses/:businessId/care` | MATCH · selected owner |
| `customer/js/care.js` | GET | `/api/v1/businesses/:businessId/care/export` | MATCH · selected owner |
| `customer/js/care.js` | GET | `/api/v1/platform/reliability` | MATCH · platform admin + step-up |
| `customer/js/care.js` | GET | `/api/v1/platform/care` | MATCH · platform admin + step-up |
| `customer/js/care.js` | POST | `/api/v1/platform/care/:id` | MATCH · platform admin + step-up |
| `customer/js/care.js` | GET | `/api/v1/platform/businesses/:businessId/care` | MATCH · platform admin + step-up |
| `customer/js/care.js` | POST | `/api/v1/platform/businesses/:businessId/care/:id` | MATCH · platform admin + step-up |

## Corporate and legacy clients

| Caller | Method | API path | Result |
|---|---|---|---|
| `customer/js/site.js` | GET | `/api/customer/orders` | **MISSING** |
| `customer/js/site.js` | GET | `/api/customer/tickets` | **MISSING** |
| `customer/forgot-password.html` | POST | `/api/customer/password/forgot` | **MISSING** |
| `customer/reset-password.html` | POST | `/api/customer/password/reset` | **MISSING** |
| `customer/verify-email.html` | POST | `/api/customer/verify-email` | **MISSING** |
| `customer/js/saas-storefront.js` | GET | `/api/public/products` | **MISSING** |
| `customer/js/saas-storefront.js` | GET | `/api/public/products/:slug` | **MISSING** |
| `customer/discovery/js/app.js` | GET | `/api/public/businesses` | **MISSING** |
| `customer/discovery/js/app.js` | GET | `/api/public/business-categories` | **MISSING** |
| `customer/discovery/js/app.js` | GET | `/api/public/businesses/:slug` | **MISSING** |
| `customer/discovery/js/app.js` | POST | `/api/public/business-enquiries` | **MISSING** |
| `customer/discovery/js/app.js` | POST | `/api/public/business-events` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/mine` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/dashboard` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/profile` | **MISSING** |
| `customer/business-dashboard.js` | PATCH | `/api/v1/businesses/:id/profile` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/analytics` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/enquiries` | **MISSING** |
| `customer/business-dashboard.js` | PATCH | `/api/v1/businesses/:id/enquiries/:enquiryId` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/store/products` | **MISSING** |
| `customer/business-dashboard.js` | POST | `/api/v1/businesses/:id/store/products` | **MISSING** |
| `customer/business-dashboard.js` | GET | `/api/v1/businesses/:id/store/orders` | **MISSING** |
| `manager/saas-catalogue.js` | GET | `/api/manager/saas-products` | **MISSING** |
| `manager/saas-catalogue.js` | POST | `/api/manager/saas-products` | **MISSING** |
| `manager/saas-catalogue.js` | PUT | `/api/manager/saas-products/:id` | **MISSING** |
| `manager/saas-catalogue.js` | DELETE | `/api/manager/saas-products/:id` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/overview` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/business-requests` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/business-claims` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/business-requests/:id` | **MISSING** |
| `manager/admin.js` | POST | `/api/v1/admin/businesses/:id/claims/:claimId/review` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/businesses` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/businesses/:id/moderation` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/users` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/users/managers/:id` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/publisher/businesses` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/publisher/businesses/:id/deployments` | **MISSING** |
| `manager/admin.js` | POST | `/api/v1/admin/publisher/businesses/:id/deployments` | **MISSING** |
| `manager/admin.js` | POST | `/api/v1/admin/publisher/deployments/:id/publish` | **MISSING** |
| `manager/admin.js` | POST | `/api/v1/admin/publisher/deployments/:id/rollback` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/publisher/deployments/:id/logs` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/templates` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/templates/:id` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/plans` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/plans/:id` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/finance` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/ads` | **MISSING** |
| `manager/admin.js` | POST | `/api/v1/admin/ads` | **MISSING** |
| `manager/admin.js` | PATCH | `/api/v1/admin/ads/:id` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/deployments` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/audit` | **MISSING** |
| `manager/admin.js` | GET | `/api/v1/admin/health` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/overview` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/businesses` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | PATCH | `/api/v1/admin/businesses/:id/moderation` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/deployments` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | POST | `/api/v1/admin/publisher/deployments/:id/publish` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | POST | `/api/v1/admin/publisher/deployments/:id/rollback` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/health` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/business-requests` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | PATCH | `/api/v1/admin/business-requests/:id` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/business-claims` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | POST | `/api/v1/admin/businesses/:businessId/claims/:claimId/review` | **MISSING** |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/v1/admin/audit` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/mine` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/dashboard` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/profile` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | PATCH | `/api/v1/businesses/:id/profile` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/analytics` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/enquiries` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | PATCH | `/api/v1/businesses/:id/enquiries/:enquiryId` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/store/products` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | POST | `/api/v1/businesses/:id/store/products` | **MISSING** |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/v1/businesses/:id/store/orders` | **MISSING** |
| `apps/customer_flutter/lib/services/api_client.dart` | GET | `/api/public/business-categories` | **MISSING** |
| `apps/customer_flutter/lib/services/api_client.dart` | GET | `/api/public/businesses` | **MISSING** |
| `apps/customer_flutter/lib/services/api_client.dart` | GET | `/api/public/businesses/:slug` | **MISSING** |
| `customer/js/corporate.js` | GET | `/api/public/content` | MATCH · public |
| `customer/js/corporate.js` | POST | `/api/public/leads` | MATCH · public |
| `customer/js/site.js` | GET | `/api/public/content` | MATCH · public |
| `customer/js/site.js` | GET | `/api/public/pricing` | MATCH · public |
| `customer/js/site.js` | GET | `/api/public/payment-config` | MATCH · public |
| `customer/js/site.js` | POST | `/api/public/leads` | MATCH · public |
| `customer/js/site.js` | POST | `/api/customer/register` | MATCH · public, throttled |
| `customer/js/site.js` | POST | `/api/customer/login` | MATCH · public, throttled |
| `customer/js/site.js` | GET | `/api/customer/me` | MATCH · customer |
| `customer/js/site.js` | PUT | `/api/customer/me` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/projects` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/quotes` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/invoices` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/approvals` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/documents` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/privacy/requests` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/consents` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/contracts` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/tickets` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/contracts/:id/accept` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/privacy/requests` | MATCH · customer |
| `customer/js/site.js` | GET | `/api/customer/profile/export` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/quotes/:id/respond` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/approvals/:id/respond` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/payments/razorpay/order` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/payments/razorpay/verify` | MATCH · customer |
| `customer/js/site.js` | POST | `/api/customer/bookings` | MATCH · customer |
| `customer/login.html` | POST | `/api/customer/login` | MATCH · public, throttled |
| `customer/register.html` | POST | `/api/customer/register` | MATCH · public, throttled |
| `customer/js/saas-storefront.js` | GET | `/api/public/content` | MATCH · public |
| `customer/tools/tools.js` | GET | `/api/public/tools` | MATCH · public |
| `manager/js/manager.js` | POST | `/api/manager/login` | MATCH · public, throttled |
| `manager/js/manager.js` | GET | `/api/manager/dashboard` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/workflow` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/customers` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/leads` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/leads/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/leads/:id/convert` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/projects` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/projects` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/projects/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/quotes` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/quotes` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/invoices` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/invoices` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/payments` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/payments` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/orders` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/orders/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/contracts/templates` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/contracts/templates/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/contracts` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/contracts` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/tickets` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/tickets/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/approvals` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/approvals` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/privacy/requests` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | PUT | `/api/manager/privacy/requests/:id` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/activity` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/documents` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | POST | `/api/manager/documents` | MATCH · legacy admin + step-up |
| `manager/js/manager.js` | GET | `/api/manager/catalogue` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/catalogue` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/catalogue/:id` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/site` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/site` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/services` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/services` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/services/:id` | MATCH · manager |
| `manager/js/manager.js` | DELETE | `/api/manager/services/:id` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/portfolio` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/portfolio` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/portfolio/:id` | MATCH · manager |
| `manager/js/manager.js` | DELETE | `/api/manager/portfolio/:id` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/testimonials` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/testimonials` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/testimonials/:id` | MATCH · manager |
| `manager/js/manager.js` | DELETE | `/api/manager/testimonials/:id` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/faq` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/faq` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/faq/:id` | MATCH · manager |
| `manager/js/manager.js` | DELETE | `/api/manager/faq/:id` | MATCH · manager |
| `manager/js/manager.js` | GET | `/api/manager/banners` | MATCH · manager |
| `manager/js/manager.js` | POST | `/api/manager/banners` | MATCH · manager |
| `manager/js/manager.js` | PUT | `/api/manager/banners/:id` | MATCH · manager |
| `manager/js/manager.js` | DELETE | `/api/manager/banners/:id` | MATCH · manager |
| `manager/admin.js` | POST | `/api/manager/login` | MATCH · public, throttled |
| `apps/admin_flutter/lib/services/admin_api.dart` | POST | `/api/manager/login` | MATCH · public, throttled |
| `apps/admin_flutter/lib/services/admin_api.dart` | GET | `/api/manager/me` | MATCH · manager |
| `apps/business_flutter/lib/services/business_api.dart` | POST | `/api/customer/login` | MATCH · public, throttled |
| `apps/business_flutter/lib/services/business_api.dart` | GET | `/api/customer/me` | MATCH · customer |
| `apps/admin_flutter/lib/screens/admin_app.dart` | GET | `/api/manager/me` | MATCH · manager |
