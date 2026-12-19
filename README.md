# ORRION

A mobile-first shopping app for discovering products trending across social media. Built with standard HTML, CSS and modular JavaScript. The UI uses the supplied ORRION reference artwork.

## Run locally

With Node.js 18 or newer installed, extract the archive and run:

```sh
cd ORRION
npm start
```

Open http://localhost:4173. If you are already inside the extracted ORRION folder, run `npm start` there. There are no dependencies to install. The included server listens on port 4173 by default and accepts a `PORT` environment override.

To test on a phone, open `http://YOUR_COMPUTER_LAN_IP:4173` while connected to the same local network.

## Project structure

```text
ORRION/
  index.html           Browser entry point
  package.json         Start script
  server.mjs           Local static server
  assets/              Reference artwork, brand mark and motion previews
  data/products.json   Sample product catalog
  src/
    app.js             Navigation, interactions and local persistence
    icons.js           SVG icon definitions
    views.js           Onboarding, discovery and detail components
    styles.css         Responsive styles and design tokens
```

Favorites, the starter cart, onboarding and demo orders persist in the current browser. The catalog, checkout, product-code lookup and video previews use demo data and assets. The scan icon opens a typed product-code lookup. The product gallery uses reference images and alternate crops. Clear the site's browser data to replay onboarding and restore the two sample cart items.

## Customer accounts

`/account/` serves ORRION's account interface. ORRION's Sites access policy still controls who can reach the storefront.

Connect a Supabase Auth project by setting `url` and `publishableKey` in `dist/data/account-config.json`. This file is delivered to browsers. Use a publishable key beginning with `sb_publishable_`. Keep secret keys and provider credentials in Supabase.

In the project's Auth URL settings, set the Site URL to the storefront origin and add its exact `/account/` URL to the redirect allowlist. Add a separate development URL for local verification if needed. Enable email and confirmation, configure SMTP for delivery, and use the confirmation and recovery links from the same browser that requested them. Set `phone` and `google` to true once the respective Auth providers are enabled and tested.

- [Email/password](https://supabase.com/docs/guides/auth/passwords) and [SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [SMS phone authentication](https://supabase.com/docs/guides/auth/phone-login)
- [Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google)

Create test accounts in the provider or through the normal registration flow. Never commit demo credentials or a privileged service key. The existing storefront's saved items, cart and demo orders remain device-local.

The browser vendor bundle was built from `@supabase/supabase-js@2.120.0` using `esbuild@0.28.2`. To rebuild it, install those exact versions in a scratch directory, make an entry that re-exports `createClient` from `@supabase/supabase-js`, then bundle for browser ESM with minification and linked legal comments into `dist/vendor/supabase-auth.js`.
