# npm Publishing & Organization Scope Strategy (`@brainendeavor` vs. `@slotwire`)

**Status**: Reference Guide & Decision Doc (Ready to Pick Up Later)  
**Reference Title for Future Conversations**: `npm Publishing & Organization Scope Strategy` (`docs/NPM_PUBLISHING_AND_SCOPE_STRATEGY.md`)  
**Applies To**: `slotwire` (`@slotwire/core`, `astro-slotwire`, `@slotwire/cli`, `@slotwire/sonicjs`) and broader BrainEndeavor portfolio (`slottd`, `freeformer`, `spectragql`/`flux`/`pg`, `heretic`)

---

## 1. Organization Scope Analysis: `@brainendeavor` vs. Product-Specific Orgs (`@slotwire`, etc.)

When publishing multiple independent tools across domains (CMS enhancements like `slotwire`/`slottd`/`freeformer`, backend infra like `spectragql`/`flux`/`pg`, hardware/minimalist phone like `heretic`), choosing between a single umbrella npm org (`@brainendeavor`) vs. per-product orgs (`@slotwire`, `@spectragql`, etc.) has meaningful operational and branding tradeoffs.

### Option A: Single Umbrella Org (`@brainendeavor/*`)
*Examples*: `@brainendeavor/slotwire-core`, `@brainendeavor/slotwire-astro`, `@brainendeavor/freeformer`, `@brainendeavor/spectragql-flux`

| Pros | Cons |
| :--- | :--- |
| **Zero org sprawl**: One npm org to manage billing, teams, 2FA policies, and Trusted Publisher OIDC rules. | **Longer package names**: `@brainendeavor/slotwire-astro` is more verbose than `@slotwire/astro` or `astro-slotwire`. |
| **No namespace squatting risk per project**: You immediately own every package under `@brainendeavor/*` without fighting for taken top-level names (`flux`, `pg`, `heretic` are already taken on npm). | **Couples product identity to parent studio**: If you ever spin out, open-source with external maintainers, or sell a single product (e.g., SlotWire), its package scope is tied to BrainEndeavor. |
| **Cohesive engineering brand**: Signals a unified suite of well-engineered tools (similar to `@cloudflare/*`, `@vercel/*`, `@stripe/*`). | **Existing imports in `slotwire` would need a rename**: Currently `@slotwire/core` and `astro-slotwire` are referenced across repos/docs. |
| **Ideal for internal/cross-cutting infra**: Shared utilities (`flux`, `pg`, auth helpers, schemas) naturally belong under `@brainendeavor/*`. | — |

### Option B: Product-Specific Orgs (`@slotwire/*`, `@slottd/*`, etc.)
*Examples*: `@slotwire/core`, `@slotwire/astro`, `@slotwire/cli`, `@slotwire/sonicjs`

| Pros | Cons |
| :--- | :--- |
| **Clean, idiomatic OSS ergonomics**: `npm i @slotwire/core @slotwire/astro` reads like a standalone framework (`@astrojs/*`, `@tanstack/*`, `@prisma/*`). | **Multi-org admin overhead**: Separate npm orgs, separate team/token management, and separate name-reservation checks for every new project. |
| **Easy spin-out / community adoption**: External contributors and users adopt a tool brand without wondering what the parent org is. | **Overkill for smaller infra libraries**: Creating a dedicated npm org for every small backend utility (`flux`, `pg` helpers) adds friction. |
| **Zero refactor for `slotwire`**: Matches existing package names (`@slotwire/core`, `@slotwire/cli`, `@slotwire/sonicjs`) already in this monorepo. | — |

### Recommended Strategy: **Hybrid (Umbrella `@brainendeavor` + Selective Product Orgs)**
1. **Claim `@brainendeavor` on npmjs.org immediately** (free for public packages) as your **default home** for all backend infrastructure, internal libraries, and early-stage experiments (`@brainendeavor/flux`, `@brainendeavor/spectragql`, `@brainendeavor/freeformer`, etc.)—zero friction, never blocked by taken top-level names.
2. **Reserve `@slotwire` separately** (also free for public packages) **only for flagship standalone multi-package ecosystems** where clean public DX matters (`@slotwire/core`, `@slotwire/astro` / `astro-slotwire`, `@slotwire/cli`, `@slotwire/sonicjs`).
3. **Rule of thumb**: Start every new project under `@brainendeavor/<pkg>`. Graduate a project to its own `@<product>/*` org only once it has 2+ packages and a public ecosystem identity.

---

## 2. Step-by-Step Guide: Publishing `slotwire` Packages to npmjs.org

### Step 1: Claim npm Organization(s) & Verify Names
1. Create a free public org on [npmjs.com](https://www.npmjs.com/) for **`brainendeavor`** (and **`slotwire`** if keeping `@slotwire/*`).
2. Decide whether `astro-slotwire` stays unscoped (matches Astro's ecosystem convention like `astro-icon`, `astro-seo`) or becomes `@slotwire/astro`.

### Step 2: Prepare `package.json` Publish Metadata
For each publishable package (`packages/core/package.json`, `packages/astro/package.json`, and optionally `packages/cli`, `packages/sonicjs`):
1. Add public access config (required for scoped packages on free npm orgs):
   ```json
   "publishConfig": {
     "access": "public"
   }
   ```
2. Add `"files"` allowlist so `tests/` and raw `src/` aren't bloated into published tarballs:
   - For `@slotwire/core`: `"files": ["dist", "assets", "README.md"]`
   - For `astro-slotwire`: update `.astro` exports in `packages/astro/package.json` from `./src/*.astro` &rarr; `./dist/*.astro` (since `npm run build` already runs `cp src/*.astro dist/`), then set `"files": ["dist", "README.md"]`.
3. Add repository and homepage metadata (required for npm provenance):
   ```json
   "repository": {
     "type": "git",
     "url": "https://github.com/brainendeavor/slotwire.git",
     "directory": "packages/core"
   },
   "homepage": "https://github.com/brainendeavor/slotwire#readme"
   ```

### Step 3: Switch Internal Dependency from GitHub `.tgz` to Semver
In `packages/astro/package.json`:
```json
"dependencies": {
  "@slotwire/core": "^0.3.0"
}
```
*(Publish `@slotwire/core` first so `astro-slotwire` resolves `@slotwire/core@^0.3.0` from npmjs.org.)*

### Step 4: Configure Automated Publishing (GitHub Actions OIDC / Trusted Publishing)
Prefer **npm Trusted Publishing (OIDC)** over long-lived `NPM_TOKEN` secrets:
1. On npmjs.com (for each package after an initial manual publish, or org-level settings), link `brainendeavor/slotwire` workflow `.github/workflows/publish-npm.yml`.
2. Create `.github/workflows/publish-npm.yml` triggered on `v*` tags (excluding `wp-plugin-v*`):
   ```yaml
   name: Publish npm Packages
   on:
     push:
       tags:
         - 'v[0-9]+.[0-9]+.[0-9]+*'
   permissions:
     contents: read
     id-token: write
   jobs:
     publish:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
             registry-url: 'https://registry.npmjs.org'
         - run: npm ci
         - run: npm run build
         - run: npm test
         - run: npm publish -w packages/core --provenance --access public
         - run: npm publish -w packages/astro --provenance --access public
   ```
   *(For the very first publish of a brand-new package before OIDC is linked, run `npm login` locally with 2FA and `npm publish -w packages/core --access public && npm publish -w packages/astro --access public` once.)*

### Step 5: Migrate Consuming Sites (`cadynorth.com/astro`)
Replace the GitHub Release `.tgz` URLs in `cadynorth.com/astro/package.json` with semver ranges:
```json
"@slotwire/core": "^0.3.0",
"astro-slotwire": "^0.3.0"
```
Then run `npm install` to refresh `package-lock.json` and commit.
