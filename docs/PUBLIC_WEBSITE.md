# Creatarsh public website

The redesign starts from commit ff6897c. [Compare desktop and mobile views](design/README.md) or see the [CMS editing guide](WEBSITE_CMS_MANAGER.md).

## Routes and content

| URL | What it shows |
|---|---|
| `/` | Studio introduction, selected services and products, and a labelled interactive workspace example |
| `/services`, `/services/:slug` | Active services and their individual descriptions and features |
| `/products`, `/products/:slug` | Corporate products, status, details and optional product links |
| `/about`, `/ecosystem` | Company introduction, principles, divisions and capabilities |
| `/tools` | Resume Studio and its installed template selector |
| `/pricing`, `/faq` | Personal tools, annual quote requests and questions |
| `/portfolio`, `/portfolio/:slug` | Published work, with an empty state when no projects are listed |
| `/contact` | Enquiries through the existing POST /api/public/leads endpoint |

The server renders `customer/index.html` using the escaped templates and public records in `server/corporate`. Open the website through Express. A file preview cannot populate the template. Page links and the sitemap use https://creatarsh.in. Older homepage fragments such as #about, #products and #contact move to the corresponding pages with JavaScript. Singular service links, /catalogue and /work have HTTP redirects. Unknown detail URLs return 404.

Use Manager for the default corporate site. An existing saved headline, catalogue, custom navigation and branding can change what visitors see compared with the local screenshots. The previous stock navigation is recognized by its exact set of links. Product names supply fallback slugs. Give products unique explicit slugs before renaming or reordering duplicate titles. Service, FAQ and portfolio queries each load up to 100 active records. Successful Manager edits invalidate the in-process cache. Other instances refresh within 15 seconds. A configured but unavailable database returns 503. Local setups without a database use built-in content and cannot save enquiries.

When enabled, the versioned storefront continues to control its home, catalogue, contact page, published About page, policies, search and editor previews. The public Services pages use the corporate records. Identity, account, billing, permissions and production feature flags retain their existing gates.

## Design and runtime

The shared glass stylesheet and script apply floating artwork, pointer tilt and scroll entrances. Reduced motion disables these effects. The pre-rendered WebP uses the Creatarsh mark and loads without a 3D runtime. The local Manrope variable and Instrument Serif italic fonts include their SIL Open Font Licenses in `customer/assets/fonts`. No runtime dependencies were added.

Follow the [root setup](../README.md#run-locally) with Node 24.22.3 and npm 11.19.1. Use `npm start` and open http://127.0.0.1:5000/ with the default flags. No extra environment settings or data migration are required. Existing site records stay in place. To roll back, revert the redesign commit on a review branch, run the existing tests and release through the approved workflow. No database restore is needed for the code change. Review any custom links edited separately in Manager.

## Local test evidence

The browser runs used Playwright 1.62.1, Chromium and isolated MongoDB 8.0.16 databases. Make mongod available on PATH and Playwright available to Node. Set CHROMIUM_PATH if Chromium is outside /usr/bin/chromium. Use test databases only. The public browser script refreshes the screenshots under docs/design/public. Other browser suites write to their own historical capture directories, so run those in a separate checkout.

| Command | Result | Observed outcome |
|---|---|---|
| `npm ci --ignore-scripts --no-audit --no-fund` | PASS | 108 packages installed from the lockfile in a clean checkout |
| `npm run inventory` | PASS | 137 method and path pairs in default mode, 98 API pairs, 25 models. The [client matrix](CLIENT_API_MATRIX.md) still has 77 unmatched legacy rows |
| `npm run test:public:browser` | PASS | Desktop and mobile navigation, Escape and keyboard focus, animation preferences, detail links, demo controls, Resume Studio, 503 retry, one saved enquiry per visitor, Manager updates and hidden products |
| `npm run test:mongo` and `npm run test:storefront` | PASS | Role separation, catalogue, private drafts, publication, withdrawal and rollback |
| `npm run test:storefront:browser` | PASS | Keyboard, search, Resume Studio, public and editorial workflows at both widths |
| `npm run test:identity:browser` and `npm run test:operations:browser` | PASS | Workspace access, recovery, switching, invitations, sales and reporting at both widths |
| `npm run test:care:browser` | PASS | Support, accessible controls, step-up and limited Manager navigation |
| `npm run verify` | FAIL | 125 JS files checked. Tool and resume smoke tests passed. Phase 0 and corporate tests 14 passed, identity 3, storefront 5, reliability 7. Server tests 38 passed and 34 failed out of 72. Sorted failure names matched the [previous report](PHASE_6_TESTS.md) |
| Production database changes, checkout and pilot launch | NOT RUN | Outside the website redesign |

During review, full-page transitions triggered a Chromium error when leaving for another application view. Removing those transitions kept the individual entrance and pointer animations. Constraining the decorative glow corrected mobile storefront overflow. The affected browser suites passed on rerun.
