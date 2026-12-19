> The public domain currently serves pre-rendered HTML. Editing Manager does not refresh that static copy. Follow the [static publishing notes](PUBLIC_WEBSITE.md) for changes there. This page describes the default Express corporate CMS. When STOREFRONT_ENABLED=1, use the [Phase 2 content studio](PHASE_2_OPERATIONS.md) at /admin for the public storefront. Legacy manager changes do not publish a storefront revision.

# Creatarsh Website CMS

## Manager
- Open `/manager/` and sign in using the existing Manager credentials.
- Navigate to Website → Website Control Centre.
- Edit Brand & copy, Website collections, Visual identity, and SEO & visibility.
- Division, product, capability, principle and navigation collections are JSON arrays. Preserve valid JSON syntax.
- Publish website changes. The server renders the [public pages](PUBLIC_WEBSITE.md) from the same corporate records. Successful Manager updates invalidate the local cache.

## API
- `GET /api/manager/site` — authenticated CMS document.
- `PUT /api/manager/site` — authenticated update; only allow-listed CMS fields are persisted.
- `GET /api/public/content` — compatibility endpoint for corporate content.

## Editing the new pages

Use separate lines in the hero headline to put the final line in italic. Prefer direct page URLs in Navigation. The old default set of five fragment links is recognized and replaced on display. To keep product URLs stable, supply a unique slug containing lowercase letters, digits and hyphens when editing a product. The hero artwork uses the original Creatarsh logo. The logo URL controls the header and footer.

## Content fields
- Brand: heroTitle, heroText, heroEyebrow, hero CTA, aboutText, logoUrl.
- Section copy: ecosystemTitle/Text, capabilitiesTitle/Text, roadmapTitle/Text, principlesTitle, productsTitle/Text, contactTitle/Text, footerText.
- Collections: divisions, products, capabilities, principles, navigation.
- Design: theme accent, secondary, surface, background, text, glassBlur.
- Publishing: sectionVisibility, seo title and description.
- Contact: email, WhatsApp, phone and social URLs.

## Operational notes
- MongoDB must be connected for live CMS persistence.
- Logo URLs must be HTTPS or site-relative paths.
- Keep environment secrets in deployment environment variables, never in the CMS.
- Existing manager authentication and bearer-token checks are retained.
