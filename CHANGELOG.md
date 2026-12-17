# Changelog

All notable changes to **SlotWire** (`@slotwire/core`, `@slotwire/astro`, `@slotwire/cli`) are documented in this file.

> WordPress companion plugin releases are tracked independently under `wp-plugin-v*` tags and `plugins/wordpress/CHANGELOG.md`.

## [v0.4.0] - 2026-12-17

### Fixes
- fix(astro): prefer process.env and SlotWireConfig over import.meta.env for CMS URLs (4c008fe)

### Performance
- perf(astro): split editing CSS/JS into lazy-loaded tier for production builds (8b319c2)

## [v0.3.0] - 2026-12-06

### Features
- Added modular Divi builder support, visibility filtering, and headless shortcode gate in `@slotwire/core`.
- Added WordPress dry-run validation through slot transformers and purged silent fallback defaults.

### Fixes
- Disabled Quick Edit by default for WordPress provider in `@slotwire/astro`.

## [v0.2.0] - 2026-09-12

### Features
- Initial multi-package release of `@slotwire/core`, `@slotwire/astro`, and `@slotwire/cli` with schema contracts, visual in-situ Dev Toolbar, Ghost slots, and build-time validator.
