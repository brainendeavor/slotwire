import { mkdirSync, cpSync, copyFileSync, rmSync, existsSync, statSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const pluginRoot = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(pluginRoot, 'package.json'), 'utf8'));
const version = pkg.version;

if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`❌ Invalid semver version in package.json: "${version}"`);
  process.exit(1);
}

const distDir = resolve(pluginRoot, 'dist');
const stagingDir = resolve(distDir, 'slotwire-headless');
const versionedZipName = `slotwire-headless-${version}.zip`;
const versionedZipFile = resolve(distDir, versionedZipName);
const latestZipFile = resolve(distDir, 'slotwire-headless.zip');

console.log(`📦 Building SlotWire WordPress distribution package v${version}...`);

// 1. Prepare dist & staging directories
if (existsSync(distDir)) {
  try {
    rmSync(distDir, { recursive: true, force: true });
  } catch {
    // ignore if locked
  }
}
mkdirSync(stagingDir, { recursive: true });

// 2. Copy production plugin files
const filesToCopy = [
  'slotwire-headless.php',
  'readme.txt',
  'includes',
  'assets',
];

for (const item of filesToCopy) {
  const src = resolve(pluginRoot, item);
  const dest = resolve(stagingDir, item);
  if (existsSync(src)) {
    cpSync(src, dest, { recursive: true });
  }
}

// 3. Create versioned zip file and latest copy using native zip CLI
try {
  execSync(`cd "${distDir}" && zip -r -q "${versionedZipName}" "slotwire-headless"`, {
    stdio: 'inherit',
  });
  copyFileSync(versionedZipFile, latestZipFile);

  // Clean staging directory
  rmSync(stagingDir, { recursive: true, force: true });

  const stats = statSync(versionedZipFile);
  const sizeKb = (stats.size / 1024).toFixed(1);
  console.log(`✓ Successfully created ${versionedZipFile} (${sizeKb} KB)`);
  console.log(`✓ Copied latest archive to ${latestZipFile}`);
} catch (err) {
  console.error('Failed to create zip package:', err);
  process.exit(1);
}
