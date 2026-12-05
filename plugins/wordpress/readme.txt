=== SlotWire Headless Companion ===
Contributors: bmoelk, slotwire
Tags: headless, astro, rest api, preview, webhooks
Requires at least: 5.8
Tested up to: 6.6
Requires PHP: 7.4
Stable tag: 0.3.2
License: MIT
License URI: https://opensource.org/licenses/MIT

Headless CMS companion plugin for SlotWire & Astro. 1-click live preview with signed HMAC tokens, clean REST APIs, Gutenberg block AST, and on-demand ISR revalidation webhooks.

== Description ==

SlotWire Headless Companion transforms WordPress into a first-class headless CMS backend for modern Astro web applications:

* **1-Click Live Preview**: Rewrites WordPress preview links with cryptographically signed HMAC-SHA256 JWT tokens. Allows authorized content authors to preview live draft posts and pages in real time on Astro staging environments.
* **Clean REST API**: Exposes `/wp-json/slotwire/v1/content/:post_type` with clean, flattened data structures (no `.rendered` nesting), Gutenberg block AST parsing (`blocks`), and Advanced Custom Fields (`acf`) support.
* **On-Demand ISR Revalidation**: Automatically dispatches non-blocking, HMAC-signed webhooks to `/api/slotwire/revalidate` whenever content is published, updated, or deleted, purging caches instantaneously.
* **Permissive CORS & Headless Routing**: Automatic CORS headers for Astro content loaders and optional redirection of public WordPress visitors to your Astro frontend.
* **Zero Runtime Dependencies**: Written in pure native PHP 7.4+ and 8.x. No Composer or external runtime packages required.

== Installation ==

1. Upload the `slotwire-headless.zip` file to your WordPress Plugins screen (`Plugins > Add New > Upload Plugin`), or upload the `slotwire-headless` folder directly into `/wp-content/plugins/`.
2. Activate the plugin through the 'Plugins' menu in WordPress.
3. Navigate to **Settings > SlotWire Headless** in your WordPress admin bar.
4. Enter your Astro Frontend URL (e.g. `https://staging.mysite.com` or `http://localhost:4321`).
5. Click **Generate** to create a cryptographically secure preview secret.
6. Copy the generated Astro configuration code snippet into your Astro project's `slotwire.config.ts`.
7. Click **Save Settings**.

== Changelog ==

= 0.3.2 =
* Added `nav_menu_link_attributes` filter to rewrite WP-origin header/footer nav links to `slotwire_public_url` (preserving `/cart`, `/checkout`, `/my-account`, `/wp-admin`).
* Added `et_html_logo_container` and `get_custom_logo` filters to point the site logo link to `slotwire_public_url`.
* Added `woocommerce_cart_item_permalink` filter to point cart product links to `{slotwire_public_url}/shop/{slug}`.

= 0.3.1 =
* Added optional `Public Site URL` (`slotwire_public_url` / `SLOTWIRE_PUBLIC_URL`) setting distinct from Preview/Edit URL.
* Added `woocommerce_return_to_shop_redirect` filter to route WooCommerce "Return to shop" links to `{public_site_url}/shop` when configured.

= 0.3.0 =
* Added `[slotwire_slot]` shortcode with `headless_only="true"` frontend suppression gate.
* Added Gutenberg Slot Container block and editor boundary styling.
* Added REST API slot extraction (`slots` map), `/navigation/:location`, `/routes`, and authenticated `POST /content/:post_type/:id` endpoints.
* Exposed `pluginVersion` in `GET /wp-json/slotwire/v1/site` for live deployment verification.
* Added automated version syncing and versioned distribution zip artifacts.

= 0.2.0 =
* Initial release of SlotWire Headless Companion for WordPress.
* HMAC-SHA256 preview token signing compatible with `@slotwire/core`.
* Clean `/wp-json/slotwire/v1/*` REST endpoints with Gutenberg block AST.
* On-demand ISR revalidation webhooks with non-blocking dispatch.
* Gutenberg and Classic Editor sidebar slot assignment.
