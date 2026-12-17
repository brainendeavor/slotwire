#!/usr/bin/env node
/**
 * SlotWire Versioning & Release Script
 *
 * Usage (JS monorepo packages: @slotwire/core, @slotwire/astro, @slotwire/cli):
 *   npm run release -- <patch|minor|major|X.Y.Z> [--dry-run] [--push] [--skip-checks]
 *   npm run release:patch
 *   npm run release:minor
 *   npm run release:major
 *
 * Usage (WordPress companion plugin, independently versioned):
 *   npm run release:wp -- <patch|minor|major|X.Y.Z> [--dry-run] [--push] [--skip-checks]
 *
 * Keeps monorepo package.json versions, internal @slotwire/core semver ranges,
 * packages/core/src/version.ts, and CHANGELOG.md in sync, runs build & tests,
 * creates a release commit, and creates an annotated Git tag (vX.Y.Z or wp-plugin-vX.Y.Z).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const JS_PACKAGES = [
  'packages/core',
  'packages/astro',
  'packages/cli',
  'packages/sonicjs',
];

function run(cmd, args, opts = {}) {
  const out = execFileSync(cmd, args, {
    cwd: opts.cwd || ROOT,
    encoding: 'utf8',
    stdio: opts.stdio || ['ignore', 'pipe', 'pipe'],
  });
  return (out || '').trim();
}

function parseSemver(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function computeNextVersion(current, arg) {
  const parsed = parseSemver(current);
  if (!parsed) {
    throw new Error(`Current package.json version "${current}" is not valid SemVer (X.Y.Z).`);
  }
  const [major, minor, patch] = parsed;
  if (arg === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (arg === 'minor') return `${major}.${minor + 1}.0`;
  if (arg === 'major') return `${major + 1}.0.0`;
  if (parseSemver(arg)) return arg;
  throw new Error(`Invalid version target "${arg}". Expected patch, minor, major, or X.Y.Z.`);
}

function getLatestTag(pattern) {
  try {
    return run('git', ['describe', '--tags', '--abbrev=0', '--match', pattern]);
  } catch {
    return null;
  }
}

function buildChangelogSection(nextVersion, lastTag, { isWp = false } = {}) {
  const date = new Date().toISOString().slice(0, 10);
  const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
  let rawLog = '';
  try {
    rawLog = run('git', ['log', range, '--pretty=format:%h|%s']);
  } catch {
    rawLog = '';
  }

  const groups = {
    feat: [],
    fix: [],
    perf: [],
    refactor: [],
    other: [],
  };

  for (const line of rawLog.split('\n').filter(Boolean)) {
    const [sha, ...rest] = line.split('|');
    const subject = rest.join('|').trim();
    if (!subject || subject.startsWith('chore(release):')) continue;

    const isWpCommit = /\(wordpress\):/i.test(subject) || /wp-plugin-v/i.test(subject);
    if (isWp && !isWpCommit) continue;
    if (!isWp && isWpCommit) continue;

    if (/^feat(\(.+\))?:/.test(subject)) groups.feat.push(`- ${subject} (${sha})`);
    else if (/^fix(\(.+\))?:/.test(subject)) groups.fix.push(`- ${subject} (${sha})`);
    else if (/^perf(\(.+\))?:/.test(subject)) groups.perf.push(`- ${subject} (${sha})`);
    else if (/^refactor(\(.+\))?:/.test(subject)) groups.refactor.push(`- ${subject} (${sha})`);
    else groups.other.push(`- ${subject} (${sha})`);
  }

  const heading = isWp ? `## [wp-plugin-v${nextVersion}] - ${date}` : `## [v${nextVersion}] - ${date}`;
  const lines = [heading, ''];
  if (groups.feat.length) lines.push('### Features', ...groups.feat, '');
  if (groups.fix.length) lines.push('### Fixes', ...groups.fix, '');
  if (groups.perf.length) lines.push('### Performance', ...groups.perf, '');
  if (groups.refactor.length) lines.push('### Refactors', ...groups.refactor, '');
  if (groups.other.length) lines.push('### Other Changes', ...groups.other, '');
  if (lines.length === 2) lines.push('- Maintenance release.', '');

  return lines.join('\n');
}

function prependChangelog(changelogPath, header, section) {
  if (fs.existsSync(changelogPath)) {
    const existing = fs.readFileSync(changelogPath, 'utf8');
    const body = existing.replace(/^# Changelog[\s\S]*?(?=\n## \[|$)/, '').trimStart();
    fs.writeFileSync(changelogPath, `${header}${section}\n${body}`, 'utf8');
  } else {
    fs.writeFileSync(changelogPath, `${header}${section}`, 'utf8');
  }
}

function ensureCleanAndTagFree(tagName, dryRun) {
  const existingTags = run('git', ['tag', '-l', tagName]);
  if (existingTags === tagName) {
    console.error(`Error: Git tag ${tagName} already exists.`);
    process.exit(1);
  }
  if (!dryRun) {
    const status = run('git', ['status', '--porcelain']);
    if (status) {
      console.error('Error: Working tree is not clean. Commit or stash changes before releasing.\n' + status);
      process.exit(1);
    }
  }
}

function releaseJs(targetArg, { dryRun, shouldPush, skipChecks }) {
  const rootPkgPath = path.join(ROOT, 'package.json');
  const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));
  const currentVersion = rootPkg.version;
  const nextVersion = computeNextVersion(currentVersion, targetArg);
  const tagName = `v${nextVersion}`;

  ensureCleanAndTagFree(tagName, dryRun);

  const lastTag = getLatestTag('v[0-9]*');
  const changelogSection = buildChangelogSection(nextVersion, lastTag, { isWp: false });

  console.log(`\nSlotWire JS Release: ${currentVersion} -> ${nextVersion} (tag: ${tagName})`);
  if (lastTag) console.log(`Changes since: ${lastTag}`);
  console.log('\n' + changelogSection);

  if (dryRun) {
    console.log('[dry-run] No files modified, no commit or tag created.');
    return;
  }

  const updatedFiles = ['package.json', 'packages/core/src/version.ts', 'CHANGELOG.md'];

  // 1. Update root package.json
  rootPkg.version = nextVersion;
  fs.writeFileSync(rootPkgPath, JSON.stringify(rootPkg, null, 2) + '\n', 'utf8');

  // 2. Update workspace package.json files + internal @slotwire/core ranges
  for (const relDir of JS_PACKAGES) {
    const pkgPath = path.join(ROOT, relDir, 'package.json');
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.version = nextVersion;
    if (pkg.dependencies && pkg.dependencies['@slotwire/core']) {
      pkg.dependencies['@slotwire/core'] = `^${nextVersion}`;
    }
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
    updatedFiles.push(path.join(relDir, 'package.json'));
  }

  // 3. Update packages/core/src/version.ts
  const versionTsPath = path.join(ROOT, 'packages', 'core', 'src', 'version.ts');
  fs.writeFileSync(
    versionTsPath,
    `// Auto-managed by scripts/release.mjs — do not edit manually.\nexport const SLOTWIRE_VERSION = '${nextVersion}';\n`,
    'utf8'
  );

  // 4. Prepend to root CHANGELOG.md
  const changelogPath = path.join(ROOT, 'CHANGELOG.md');
  const header =
    '# Changelog\n\nAll notable changes to **SlotWire** (`@slotwire/core`, `@slotwire/astro`, `@slotwire/cli`) are documented in this file.\n\n> WordPress companion plugin releases are tracked independently under `wp-plugin-v*` tags and `plugins/wordpress/CHANGELOG.md`.\n\n';
  prependChangelog(changelogPath, header, changelogSection);

  // 5. Build and test before committing
  if (!skipChecks) {
    console.log('Running workspace build and tests...');
    run('npm', ['run', 'build'], { stdio: 'inherit' });
    run('npm', ['test'], { stdio: 'inherit' });
  }

  // 6. Commit and create annotated tag
  run('git', ['add', ...updatedFiles]);
  run('git', ['commit', '-m', `chore(release): ${tagName}`]);
  run('git', ['tag', '-a', tagName, '-m', `Release ${tagName}\n\n${changelogSection}`]);

  console.log(`\nCreated release commit and annotated tag ${tagName}.`);

  if (shouldPush) {
    const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
    console.log(`Pushing ${branch} and ${tagName} to origin...`);
    run('git', ['push', 'origin', branch, '--follow-tags'], { stdio: 'inherit' });
  } else {
    console.log('Push when ready with: git push origin main --follow-tags');
  }
}

function releaseWp(targetArg, { dryRun, shouldPush, skipChecks }) {
  const wpDir = path.join(ROOT, 'plugins', 'wordpress');
  const wpPkgPath = path.join(wpDir, 'package.json');
  const wpPkg = JSON.parse(fs.readFileSync(wpPkgPath, 'utf8'));
  const currentVersion = wpPkg.version;
  const nextVersion = computeNextVersion(currentVersion, targetArg);
  const tagName = `wp-plugin-v${nextVersion}`;

  ensureCleanAndTagFree(tagName, dryRun);

  const lastTag = getLatestTag('wp-plugin-v*');
  const changelogSection = buildChangelogSection(nextVersion, lastTag, { isWp: true });

  console.log(`\nSlotWire WordPress Plugin Release: ${currentVersion} -> ${nextVersion} (tag: ${tagName})`);
  if (lastTag) console.log(`Changes since: ${lastTag}`);
  console.log('\n' + changelogSection);

  if (dryRun) {
    console.log('[dry-run] No files modified, no commit or tag created.');
    return;
  }

  // 1. Update plugins/wordpress/package.json
  wpPkg.version = nextVersion;
  fs.writeFileSync(wpPkgPath, JSON.stringify(wpPkg, null, 2) + '\n', 'utf8');

  // 2. Sync PHP header/constant/readme.txt & build distribution zip
  run('npm', ['run', 'build'], { cwd: wpDir, stdio: 'inherit' });

  // 3. Prepend to plugins/wordpress/CHANGELOG.md
  const wpChangelogPath = path.join(wpDir, 'CHANGELOG.md');
  const header = '# Changelog — SlotWire Headless WordPress Plugin\n\nAll notable changes to the WordPress companion plugin are documented in this file.\n\n';
  prependChangelog(wpChangelogPath, header, changelogSection);

  // 4. Run WordPress plugin tests
  if (!skipChecks) {
    console.log('Running WordPress plugin tests...');
    run('npm', ['test'], { cwd: wpDir, stdio: 'inherit' });
  }

  // 5. Commit and create annotated tag
  run('git', ['add', 'plugins/wordpress']);
  run('git', ['commit', '-m', `chore(wordpress): release ${tagName}`]);
  run('git', ['tag', '-a', tagName, '-m', `Release ${tagName}\n\n${changelogSection}`]);

  console.log(`\nCreated release commit and annotated tag ${tagName}.`);

  if (shouldPush) {
    const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
    console.log(`Pushing ${branch} and ${tagName} to origin...`);
    run('git', ['push', 'origin', branch, '--follow-tags'], { stdio: 'inherit' });
  } else {
    console.log('Push when ready with: git push origin main --follow-tags');
  }
}

function main() {
  const args = process.argv.slice(2);
  const isWp = args.includes('--wp');
  const targetArg = args.find((a) => !a.startsWith('--'));
  const dryRun = args.includes('--dry-run');
  const shouldPush = args.includes('--push');
  const skipChecks = args.includes('--skip-checks');

  if (!targetArg || args.includes('--help') || args.includes('-h')) {
    console.log('Usage:');
    console.log('  npm run release -- <patch|minor|major|X.Y.Z> [--dry-run] [--push] [--skip-checks]');
    console.log('  npm run release:wp -- <patch|minor|major|X.Y.Z> [--dry-run] [--push] [--skip-checks]');
    process.exit(targetArg ? 0 : 1);
  }

  if (isWp) {
    releaseWp(targetArg, { dryRun, shouldPush, skipChecks });
  } else {
    releaseJs(targetArg, { dryRun, shouldPush, skipChecks });
  }
}

main();
