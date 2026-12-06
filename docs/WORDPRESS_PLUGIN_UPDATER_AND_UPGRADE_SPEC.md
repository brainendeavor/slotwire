# WordPress Plugin Native Updater & Content Upgrade Compatibility Spec

**Target Release**: `wp-plugin-v0.4.0` (`@slotwire/wordpress-plugin`)  
**Status**: Proposed Specification (Ready for Implementation)  
**Scope**: `plugins/wordpress/` and `@slotwire/core` boundary readers  
**Reference Title for Future Conversations**: `WordPress Plugin Native Updater & Content Upgrade Compatibility Spec` (`docs/WORDPRESS_PLUGIN_UPDATER_AND_UPGRADE_SPEC.md`)

---

## 1. Goals & Operating Directives

1. **1-Click Native WordPress Updates**: Allow WordPress sites running `slotwire-headless` to discover, inspect changelogs for, and install new plugin releases directly inside **WP Admin > Plugins** without manual delete/re-upload cycles.
2. **Zero Runtime Dependencies**: Pure native PHP 7.4+/8.x using WordPress core HTTP, transient, and upgrader APIs (no Composer or third-party updater libraries).
3. **Contract-Safe Content Upgrades**: Preserve full compatibility with `[slotwire_slot ...]` shortcodes and `<!-- wp:slotwire/slot {...} -->` Gutenberg blocks persisted in `wp_posts.post_content` across versions—**without** violating SlotWire's *Fail Fast & Hard* directive (no silent guesswork fallbacks or unrequested silent rewrites of user content).

---

## 2. Part A: Native WordPress Plugin Auto-Updater

### 2.1 Repository Transfer Prerequisite (`bmoelk` &rarr; `brainendeavor`)
Before shipping `v0.4.0`, transfer the public repository from `https://github.com/bmoelk/slotwire` to `https://github.com/brainendeavor/slotwire` (or use a stable custom domain such as `https://updates.slotwire.dev` backed by GitHub Releases / Cloudflare).  
While GitHub redirects transferred repos, pinning the canonical `brainendeavor/slotwire` org URL (or custom domain) in `Update URI:` from day one avoids URL drift across installed sites.

### 2.2 Plugin Header (`slotwire-headless.php`)
Add the WordPress 5.8+ `Update URI:` header so WordPress isolates update checks from WordPress.org slugs and routes them to the `update_plugins_{$hostname}` filter:

```php
 * Plugin URI:        https://github.com/brainendeavor/slotwire
 * Update URI:        https://github.com/brainendeavor/slotwire
```

### 2.3 Release Manifest (`manifest.json`)
Extend `plugins/wordpress/scripts/build-zip.js` to emit a lightweight `dist/manifest.json` alongside `dist/slotwire-headless-<version>.zip` for attachment to each GitHub Release (`wp-plugin-v<version>`):

```json
{
  "slug": "slotwire-headless",
  "name": "SlotWire Headless Companion",
  "version": "0.4.0",
  "requires": "5.8",
  "tested": "6.7",
  "requires_php": "7.4",
  "download_url": "https://github.com/brainendeavor/slotwire/releases/download/wp-plugin-v0.4.0/slotwire-headless-0.4.0.zip",
  "homepage": "https://github.com/brainendeavor/slotwire",
  "sections": {
    "description": "Headless CMS companion plugin for SlotWire and Astro.",
    "changelog": "<h4>0.4.0</h4><ul><li>Native WordPress plugin updater...</li></ul>"
  },
  "sha256": "<hex-digest-of-zip>"
}
```

Fetch URL (always points to the latest release asset without needing GitHub API rate-limited calls):
```text
https://github.com/brainendeavor/slotwire/releases/latest/download/manifest.json
```
*(Note: If the repo contains non-WP releases, either use a dedicated release tag pattern via the GitHub Releases API filtered by `wp-plugin-v*` or host `manifest.json` on GitHub Pages / Cloudflare R2 so `/latest` never collides with monorepo tags.)*

### 2.4 Native Updater Class (`includes/class-slotwire-updater.php`)
Implement a ~100-line zero-dependency class registered from `Slotwire_Plugin::init()`:

1. **Update Check Filter (`update_plugins_github.com`)**:
   - Guard on `$plugin_file === SLOTWIRE_PLUGIN_BASENAME`.
   - Fetch `manifest.json` using `wp_remote_get()` with a 5-second timeout and cache the decoded payload in a transient (`slotwire_update_manifest`, TTL = `6 * HOUR_IN_SECONDS`).
   - On HTTP error or invalid JSON, return `$update` untouched (never crash WP Admin) and cache a short failure sentinel (`15 * MINUTE_IN_SECONDS`) to avoid repeated blocking calls.
   - Compare `version_compare(SLOTWIRE_VERSION, $manifest['version'], '<')`.
   - When an update is available, return:
     ```php
     return [
         'slug'    => 'slotwire-headless',
         'version' => $manifest['version'],
         'url'     => $manifest['homepage'],
         'package' => $manifest['download_url'],
         'tested'  => $manifest['tested'],
         'requires_php' => $manifest['requires_php'],
     ];
     ```
2. **Plugin Details Modal (`plugins_api`)**:
   - Intercept `$action === 'plugin_information'` when `$args->slug === 'slotwire-headless'`.
   - Return a `stdClass` populated from the cached `manifest.json` so clicking **"View version X.Y.Z details"** displays the changelog inside WP Admin.
3. **Cache Invalidation (`upgrader_process_complete`)**:
   - Delete `slotwire_update_manifest` transient when `slotwire-headless` finishes upgrading, plus expose a "Check for Updates" button on **Settings > SlotWire Headless** that clears the transient on demand.
4. **Folder Name Invariant**:
   - `build-zip.js` must continue packaging the top-level directory inside the zip as `slotwire-headless/` (never `slotwire-headless-0.4.0/`) so WordPress upgrades in-place without deactivating the plugin or losing `wp_options`.

---

## 3. Part B: Content & Schema Upgrade Compatibility Strategy

### 3.1 Persisted Artifacts Requiring Compatibility
SlotWire writes two kinds of persistent state inside WordPress:
1. **Plugin Configuration (`wp_options`)**: `slotwire_preview_secret`, `slotwire_frontend_url`, `slotwire_cors_origins`, etc.
2. **Content Boundaries (`wp_posts.post_content`)**:
   - **Shortcode syntax** (`includes/class-slotwire-shortcode.php`):
     ```text
     [slotwire_slot key="homepage_hero" archetype="hero" title="Homepage Hero Banner" headless_only="true"]
     ...
     [/slotwire_slot]
     ```
   - **Gutenberg container block** (`assets/js/blocks/slot-container.js`):
     ```html
     <!-- wp:slotwire/slot {"key":"homepage_hero","title":"Homepage Hero Banner","archetype":"hero"} -->
     ...
     <!-- /wp:slotwire/slot -->
     ```

### 3.2 The 4-Layer Compatibility Model

#### Layer 1: Explicit Version Tracking (`slotwire_db_version` & Boundary Schema Version `v`)
- Persist `slotwire_db_version` in `wp_options` (initialized on activation and updated after upgrade routines complete).
- Keep the existing `v1` boundary attributes (`key`, `archetype`, `title`, `headless_only`) **strictly additive and backwards-compatible** across minor releases.
- Introduce an optional `v` (schema version) attribute when grammar changes are ever introduced:
  - Missing `v` attribute = explicitly **`v="1"`** (the `0.3.0` canonical grammar).
  - Unknown/future `v` (e.g., `v="99"` read by an older plugin or `@slotwire/core`) = **FAIL FAST** with an explicit, actionable error message stating the required plugin/`@slotwire/core` version.

#### Layer 2: Deterministic Versioned Readers (PHP & `@slotwire/core`)
- In `Slotwire_Rest::extract_composite_slots()` (`includes/class-slotwire-rest.php`) and `extractSlotBoundaries()` (`packages/core/src/transformers.ts`):
  - Parse boundaries into a normalized internal representation via explicit version normalizers (`normalizeBoundaryV1`, `normalizeBoundaryV2`, etc.) rather than loose fallback regexes.
  - Keep `hidden="true"` as an explicit documented alias for `headless_only="true"` in `v1` (already present in `class-slotwire-shortcode.php`), and document any future aliases in the normalizer table rather than scattering ad-hoc checks.

#### Layer 3: Update-on-Modify (Canonical Write-Back)
- **Gutenberg Block Deprecations**: Add WordPress's native `deprecated: [...]` array to `registerBlockType('slotwire/slot', ...)` in `assets/js/blocks/slot-container.js` whenever block attributes or `save()` markup evolve. When an author opens a post containing an older block version, Gutenberg automatically validates against `deprecated`, migrates attributes in memory, and saves the latest canonical markup without showing *"This block contains unexpected or invalid content"*.
- **Quick Save / Programmatic Write-Back**: Whenever `POST /wp-json/slotwire/v1/content/:post_type/:id` or a SlotWire provisioning script writes a boundary back to WordPress, serialize it using the latest canonical attribute set.

#### Layer 4: Safe Upgrade Hooks & Opt-In Dry-Run Content Migrator
- **Automatic Option Migrations (`plugins_loaded` / `upgrader_process_complete`)**:
  - Compare `get_option('slotwire_db_version')` vs `SLOTWIRE_VERSION`.
  - Automatically run idempotent `wp_options` / rewrite-rule migrations and update `slotwire_db_version`.
- **Never Silently Bulk-Rewrite `post_content` on Plugin Upgrade**:
  - If a future major release introduces a breaking boundary change that requires updating existing posts:
    1. Set a pending migration flag (`slotwire_pending_content_migration`) and show an actionable Admin Notice on **Settings > SlotWire Headless**.
    2. Provide a **dry-run-first migrator** (accessible via WP-CLI `wp slotwire migrate --dry-run` / `--apply` and an authenticated REST/Admin action) that previews exact diffs per post ID.
    3. Apply updates exclusively through `wp_update_post()` so WordPress automatically records a **native Post Revision** for every modified post, guaranteeing 1-click rollback.

---

## 4. Part C: Settings UI Cleanup (Public Site URL vs. Preview / Edit URL)

To eliminate ambiguity between the existing `Astro Frontend URL` (`slotwire_frontend_url`) and `Public Site URL` (`slotwire_public_url`) fields:

1. **Primary Field — `Public Site URL` (`slotwire_public_url` / `SLOTWIRE_PUBLIC_URL`)**:
   - The visitor-facing production frontend URL (e.g., `https://cadynorth.com`).
   - Paired with an explicit opt-in checkbox: **`slotwire_rewrite_public_links`** (*"Rewrite visitor-facing links to Public Site URL"* — controls nav menu, logo, WooCommerce "Return to shop", and cart product link rewrites rather than enabling them implicitly).
2. **Optional Override — `Preview / Edit URL (Optional)` (`slotwire_preview_url`, migrated from `slotwire_frontend_url`)**:
   - Replaces the ambiguous `"Astro Frontend URL"` label (e.g., `https://edit.cadynorth.com` or `http://localhost:4321`).
   - Used for 1-click signed draft previews; when left blank on single-domain SSR sites, cleanly defaults to `slotwire_public_url`.
   - On upgrade to `0.4.0` (`slotwire_db_version`), automatically migrate existing `slotwire_frontend_url` &rarr; `slotwire_preview_url` (and set `slotwire_rewrite_public_links = true` if `slotwire_public_url` was already populated).

---

## 5. Verification Checklist for `wp-plugin-v0.4.0` Implementation

- [ ] Unit test: `build-zip.js` emits valid `dist/manifest.json` matching `package.json` version and zip `sha256`.
- [ ] Unit test: `Slotwire_Updater` returns update payload when remote version > `SLOTWIRE_VERSION`, returns unchanged when equal/older, and fails gracefully on network error.
- [ ] Unit test: `extract_composite_slots()` and `@slotwire/core` `extractSlotBoundaries()` normalize `v1` (untagged) and explicit `v="1"` identically and throw an explicit error on unsupported `v="99"`.
- [ ] Manual E2E test: Install `v0.3.0` on a staging WP instance, publish `v0.4.0` release, verify WP Admin shows **"Update now"** + changelog modal, click update, and confirm `wp_options` (`slotwire_preview_secret`, `slotwire_frontend_url`) and existing `[slotwire_slot]` posts remain intact.
