# Public website

These viewport captures show the [default corporate pages](../PUBLIC_WEBSITE.md) with local content at 1440 × 960 and 390 × 844. Run `npm run test:public:browser` to refresh them. The earlier phase references below show previous designs or other feature configurations.

| Page | Desktop | Mobile |
|---|---|---|
| Home | [Desktop](public/desktop-home.jpg) | [Mobile](public/mobile-home.jpg) |
| Services | [Desktop](public/desktop-services.jpg) | [Mobile](public/mobile-services.jpg) |
| Products | [Desktop](public/desktop-products.jpg) | [Mobile](public/mobile-products.jpg) |
| About | [Desktop](public/desktop-about.jpg) | [Mobile](public/mobile-about.jpg) |
| Contact | [Desktop](public/desktop-contact.jpg) | [Mobile](public/mobile-contact.jpg) |

# Phase 2 design references

Chromium full-page screenshots of synthetic local sessions. Viewport sizes are 1440 × 960 and 390 × 844. Regenerate them with the [storefront browser suite](../PHASE_2_OPERATIONS.md). The mobile admin shows version 3 after the desktop test restored the original release.

| Screen | Desktop | Mobile |
|---|---|---|
| Home | [Desktop](phase2/desktop-home.png) | [Mobile](phase2/mobile-home.png) |
| Products | [Desktop](phase2/desktop-products.png) | [Mobile](phase2/mobile-products.png) |
| Industries | [Desktop](phase2/desktop-industries.png) | [Mobile](phase2/mobile-industries.png) |
| Pricing | [Desktop](phase2/desktop-pricing.png) | [Mobile](phase2/mobile-pricing.png) |
| Tools | [Desktop](phase2/desktop-tools.png) | [Mobile](phase2/mobile-tools.png) |
| Search | [Desktop](phase2/desktop-search.png) | [Mobile](phase2/mobile-search.png) |
| Resume Studio | [Desktop](phase2/desktop-resume.png) | [Mobile](phase2/mobile-resume.png) |
| Personal dashboard | [Desktop](phase2/desktop-dashboard.png) | [Mobile](phase2/mobile-dashboard.png) |
| Content studio | [Desktop](phase2/desktop-admin.png) | [Mobile](phase2/mobile-admin.png) |

Additional mobile views show the [plan editor](phase2/mobile-plans.png) and [revision history](phase2/mobile-history.png).

# Workspace design references

Synthetic local accounts in Chromium. Regenerate these full-page captures using the [browser test](../PHASE_1_OPERATIONS.md). The existing logo and corporate green and white palette are shared. The invitation screenshot records a test inbox handoff.

| Screen | 1440 × 960 viewport | 390 × 844 viewport |
|---|---|---|
| Sign in | [Desktop](phase1/desktop-login.png) | [Mobile](phase1/mobile-login.png) |
| Personal notes | [Desktop](phase1/desktop-personal.png) | [Mobile](phase1/mobile-personal.png) |
| Business workspace | [Desktop](phase1/desktop-business.png) | [Mobile](phase1/mobile-business.png) |
| Team and pending invitation | [Desktop](phase1/desktop-team.png) | [Mobile](phase1/mobile-team.png) |

# Current corporate main

| Screen | Desktop | Mobile |
|---|---|---|
| Corporate homepage | [PNG](corporate/home-desktop.png) | [PNG](corporate/home-mobile.png) |
| Manager login | [PNG](corporate/login-desktop.png) | [PNG](corporate/login-mobile.png) |
| Manager dashboard | [PNG](corporate/dashboard-desktop.png) | [PNG](corporate/dashboard-mobile.png) |

The following evidence is for the uploaded baseline, before integration with the later corporate site.

# Design evidence

These are actual viewport captures of the supplied website and the Phase 0 working tree, on a new local MongoDB with only built-in seeds and synthetic identities. Click a capture for full resolution. Never use the prices, dashboard totals or sample account as operational evidence.

Chromium 156.0.8078.79 with Playwright 1.62.0, 1440 × 960 desktop and 390 × 844 mobile CSS pixels, scale 1, reduced motion. Third-party requests and service workers were blocked to isolate the test. Fonts and external media can differ online. The browser received genuine tokens from local login. No API responses were mocked.

| Page | URL | Original desktop | Original mobile | Phase 0 desktop | Phase 0 mobile |
|---|---|---|---|---|---|
| Home | `/` | [PNG](before/home-desktop.png) | [PNG](before/home-mobile.png) | [PNG](after/home-desktop.png) | [PNG](after/home-mobile.png) |
| Login | `/login` | [PNG](before/login-desktop.png) | [PNG](before/login-mobile.png) | [PNG](after/login-desktop.png) | [PNG](after/login-mobile.png) |
| Service catalogue | `/services` | [PNG](before/catalogue-desktop.png) | [PNG](before/catalogue-mobile.png) | [PNG](after/catalogue-desktop.png) | [PNG](after/catalogue-mobile.png) |
| Plan catalogue | `/buy` | [PNG](before/plans-desktop.png) | [PNG](before/plans-mobile.png) | [PNG](after/plans-desktop.png) | [PNG](after/plans-mobile.png) |
| Alternate products | `/customer/products.html` | [PNG](before/products-desktop.png) | [PNG](before/products-mobile.png) | [PNG](after/products-desktop.png) | [PNG](after/products-mobile.png) |
| Tools | `/tools` | [PNG](before/tools-desktop.png) | [PNG](before/tools-mobile.png) | [PNG](after/tools-desktop.png) | [PNG](after/tools-mobile.png) |
| Resume Studio | `/tools/resume/` | [PNG](before/resume-desktop.png) | [PNG](before/resume-mobile.png) | [PNG](after/resume-desktop.png) | [PNG](after/resume-mobile.png) |
| Customer account | `/account` | [PNG](before/account-desktop.png) | [PNG](before/account-mobile.png) | [PNG](after/account-desktop.png) | [PNG](after/account-mobile.png) |
| Business dashboard shell | `/customer/business-dashboard.html` | [PNG](before/business-desktop.png) | [PNG](before/business-mobile.png) | [PNG](after/business-desktop.png) | [PNG](after/business-mobile.png) |
| Manager overview | `/manager/` | [PNG](before/dashboard-desktop.png) | [PNG](before/dashboard-mobile.png) | [PNG](after/dashboard-desktop.png) | [PNG](after/dashboard-mobile.png) |

## Reading the captures

- The original tools listing requested missing root JS and CSS. Phase 0 serves both. The manager overview and account use a local demo identity. The account still masks some missing requests as empty.
- The business shell originally requested missing resources. Corrected links now show the real API error. There is no successful tenant dashboard to capture. The alternate products API also returns 404.
- Resume Studio measured a 534 px document width at a 390 px mobile viewport. Manager controls wrap tightly. These remain design backlog items. No visual redesign or changes to colors, logos, fonts or shared stylesheets were made.
- To repeat, use the disposable setup, keep service workers disabled in a clean profile, use the viewports above, visit the listed paths and wait for network idle. Sign in as the synthetic customer for account/business and the synthetic manager for overview. Do not capture credentials.

## Phase 4

Local Chromium captures with synthetic data and external browser traffic blocked. Run `npm run test:operations:browser` to regenerate.

| View | Desktop 1440 × 960 | Mobile 390 × 844 |
|---|---|---|
| Corporate home with identity enabled | [Desktop](phase4/desktop-home.png) | [Mobile](phase4/mobile-home.png) |
| Business dashboard | [Desktop](phase4/desktop-dashboard.png) | [Mobile](phase4/mobile-dashboard.png) |
| Invoice and payment | [Desktop](phase4/desktop-sales.png) | [Mobile](phase4/mobile-sales.png) |
| Reconciliation | [Desktop](phase4/desktop-reports.png) | [Mobile](phase4/mobile-reports.png) |

## Phase 5

Local Chromium captures from the isolated pilot using synthetic records and two browser sessions. Run `npm run test:portal:browser` to regenerate.

| Screen | Desktop 1440 × 960 | Mobile 390 × 844 |
|---|---|---|
| Published tenant page | [Desktop](phase5/desktop-public.png) | [Mobile](phase5/mobile-public.png) |
| Linked customer | [Desktop](phase5/desktop-customer.png) | [Mobile](phase5/mobile-customer.png) |
| Customization and preview | [Desktop](phase5/desktop-studio.png) | [Mobile](phase5/mobile-studio.png) |
| Customer desk | [Desktop](phase5/desktop-desk.png) | [Mobile](phase5/mobile-desk.png) |

## Phase 6

Run `npm run test:care:browser` on a disposable replica with Playwright and Chromium. Synthetic desktop and mobile evidence covers labelled controls, keyboard submission, focus visibility, announcements, role-dependent navigation and queue responses. This is targeted testing, not an accessibility certification.

| View | 1440 × 960 | 390 × 844 |
|---|---|---|
| Support and data | [Desktop](phase6/desktop-requests.png) | [Mobile](phase6/mobile-requests.png) |
| Elevated support queue | [Desktop](phase6/desktop-queue.png) | [Mobile](phase6/mobile-queue.png) |
| Manager content overview | [Desktop](phase6/desktop-manager.png) | [Mobile](phase6/mobile-manager.png) |
