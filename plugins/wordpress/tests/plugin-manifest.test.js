import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pluginRoot = resolve(__dirname, '..');

const pkg = JSON.parse(readFileSync(resolve(pluginRoot, 'package.json'), 'utf8'));
const expectedVersion = pkg.version;
const escapedVersion = expectedVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('WordPress Manifest: package.json defines valid semver version', () => {
  assert.match(expectedVersion, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
});

test('WordPress Manifest: slotwire-headless.php header and constant match package.json version', () => {
  const mainFile = resolve(pluginRoot, 'slotwire-headless.php');
  assert.ok(existsSync(mainFile), 'slotwire-headless.php exists');

  const content = readFileSync(mainFile, 'utf8');

  assert.match(content, /Plugin Name:\s*SlotWire Headless Companion/i);
  assert.match(content, new RegExp(`Version:\\s*${escapedVersion}`, 'i'));
  assert.match(content, /Requires at least:\s*5\.8/i);
  assert.match(content, /Requires PHP:\s*7\.4/i);
  assert.match(content, /License:\s*MIT/i);
  assert.match(content, new RegExp(`define\\('SLOTWIRE_VERSION',\\s*'${escapedVersion}'\\)`, 'i'));
});

test('WordPress Manifest: readme.txt standard WP format and Stable tag match package.json version', () => {
  const readmeFile = resolve(pluginRoot, 'readme.txt');
  assert.ok(existsSync(readmeFile), 'readme.txt exists');

  const content = readFileSync(readmeFile, 'utf8');

  assert.match(content, /===\s*SlotWire Headless Companion\s*===/i);
  assert.match(content, new RegExp(`Stable tag:\\s*${escapedVersion}`, 'i'));
  assert.match(content, new RegExp(`=\\s*${escapedVersion}\\s*=`));
  assert.match(content, /== Description ==/i);
  assert.match(content, /== Installation ==/i);
});

test('WordPress Manifest: REST site endpoint exposes SLOTWIRE_VERSION', () => {
  const restFile = resolve(pluginRoot, 'includes/class-slotwire-rest.php');
  assert.ok(existsSync(restFile), 'class-slotwire-rest.php exists');

  const content = readFileSync(restFile, 'utf8');
  assert.match(content, /'pluginVersion'\s*=>\s*SLOTWIRE_VERSION/);
});

test('WordPress Manifest: versioned and latest distribution zip packages exist and are valid', () => {
  const versionedZip = resolve(pluginRoot, `dist/slotwire-headless-${expectedVersion}.zip`);
  const latestZip = resolve(pluginRoot, 'dist/slotwire-headless.zip');

  for (const zipFile of [versionedZip, latestZip]) {
    assert.ok(existsSync(zipFile), `${zipFile} exists`);
    const stats = statSync(zipFile);
    assert.ok(stats.size > 5000, `Zip file has reasonable size (${stats.size} bytes > 5KB)`);
  }
});
