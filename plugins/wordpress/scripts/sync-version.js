import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pluginRoot = resolve(__dirname, '..');

const pkgPath = resolve(pluginRoot, 'package.json');
const phpPath = resolve(pluginRoot, 'slotwire-headless.php');
const readmePath = resolve(pluginRoot, 'readme.txt');

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const version = pkg.version;

if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`❌ Invalid semver version in package.json: "${version}"`);
  process.exit(1);
}

// 1. Sync slotwire-headless.php
let phpContent = readFileSync(phpPath, 'utf8');
const headerPattern = /^(\s*\*\s*Version:\s*).+$/m;
const definePattern = /^(define\('SLOTWIRE_VERSION',\s*')[^']+('\);)$/m;

if (!headerPattern.test(phpContent)) {
  console.error('❌ Could not find "Version:" plugin header in slotwire-headless.php');
  process.exit(1);
}
if (!definePattern.test(phpContent)) {
  console.error("❌ Could not find define('SLOTWIRE_VERSION', ...) in slotwire-headless.php");
  process.exit(1);
}

phpContent = phpContent
  .replace(headerPattern, `$1${version}`)
  .replace(definePattern, `$1${version}$2`);
writeFileSync(phpPath, phpContent, 'utf8');

// 2. Sync readme.txt
let readmeContent = readFileSync(readmePath, 'utf8');
const stableTagPattern = /^(Stable tag:\s*).+$/m;

if (!stableTagPattern.test(readmeContent)) {
  console.error('❌ Could not find "Stable tag:" in readme.txt');
  process.exit(1);
}

readmeContent = readmeContent.replace(stableTagPattern, `$1${version}`);
writeFileSync(readmePath, readmeContent, 'utf8');

console.log(`✓ Synced WordPress plugin files to version ${version}`);
