# ORRION UI baseline

Preserve the approved ORRION look and shopping flow during feature, data, and maintenance work. Changes to the approved UI or UX require an explicit user request. Treat `ui-baseline.json` as a record of the approved screen templates, shared styles, icons, and display assets. Run `npm run check:ui` before publishing. Do not change the baseline to make an unrelated change pass.

When editing runtime behavior, preserve onboarding, search and category browsing, product detail and variants, favorites, cart, and demo checkout. Verify the affected flows, including their empty states when applicable. For an explicitly approved design change, review the UI at phone widths and refresh the hashes for the intentionally changed files.

Run `npm run build` after changes to the catalogue, storefront views, or metadata. Commit the generated homepage, product pages and sitemap from `dist/` with the source changes so landing pages always match the live app.

## Catalogue imports

Add new products as ORRION storefront listings, preserving the supplied names, SKUs, prices, and compatible gallery assets. Keep retailer research and media provenance in sourcing records. Render required photo credits when a licence requires attribution. Retain accurate product branding and avoid claims that ORRION made a third-party product.

Include a ratings chart for every listing. Use real customer review data with its original attribution when available and authorized. Clearly label generated scores and star counts as demo data, including on product cards. Keep comparable products’ reviews out of ORRION customer reviews and never assign invented reviewer names to real feedback.
