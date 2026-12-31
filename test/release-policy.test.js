'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SettingsStore = require('../settings-store');

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

test('release metadata keeps the noncommercial license and tracker disclosure', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.license, 'PolyForm-Noncommercial-1.0.0');

  for (const file of ['SECURITY.md', 'docs/CONFIGURATION.md']) {
    const contents = read(file);
    assert.match(contents, /Umami/);
    assert.match(contents, /analyticsEnabled/);
  }
  assert.doesNotMatch(read('README.md'), /Anonymous usage analytics|analyticsEnabled|Installed builds contact GitHub Releases/);
  assert.doesNotMatch(read('README.md'), /no-telemetry|no telemetry/i);
  assert.doesNotMatch(read('README.md'), /What's new in v0\.4\.8/);
});

test('existing Umami tracker remains enabled and wired for release events', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sitstandgo-release-'));
  try {
    const settings = new SettingsStore(tempDir);
    assert.equal(settings.get('analyticsEnabled'), true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  const html = read('index.html');
  assert.match(html, /https:\/\/git\.s99corp\.com\/stats\.js/);
  assert.match(html, /d9a6910f-abb6-4ed0-87a3-69c31b36766c/);
  assert.match(html, /let analyticsEnabled = true/);
  assert.match(html, /safeTrack\('app-launch'/);
  assert.match(html, /safeTrack\('heartbeat'/);
  assert.match(html, /safeTrack\('phase-transition'/);
});

test('release workflow keeps secrets out of if conditions and uses detailed release notes', () => {
  const workflow = read('.github/workflows/release-build.yml');
  assert.doesNotMatch(workflow, /^\s*if:.*secrets\./m);
  assert.match(workflow, /--notes-file "releases\/v\$\{VERSION\}\.md"/);
  assert.doesNotMatch(workflow, /--generate-notes/);
  assert.ok((workflow.match(/actions\/checkout@v4/g) || []).length >= 2);
  assert.equal((workflow.match(/--publish never/g) || []).length, 4);
});
