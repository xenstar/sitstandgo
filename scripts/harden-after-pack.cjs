'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const asar = require('@electron/asar');
const JavaScriptObfuscator = require('javascript-obfuscator');

const ROOT = path.resolve(__dirname, '..');
const BUILD_TMP = path.join(ROOT, '.build-tmp');

const commonOptions = Object.freeze({
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.35,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.08,
  debugProtection: false,
  disableConsoleOutput: false,
  identifierNamesGenerator: 'hexadecimal',
  numbersToExpressions: true,
  renameGlobals: false,
  renameProperties: false,
  selfDefending: false,
  simplify: true,
  splitStrings: true,
  splitStringsChunkLength: 8,
  stringArray: true,
  stringArrayCallsTransform: true,
  stringArrayCallsTransformThreshold: 0.5,
  stringArrayEncoding: ['base64'],
  stringArrayIndexesType: ['hexadecimal-number'],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayThreshold: 0.75,
  transformObjectKeys: true,
  unicodeEscapeSequence: false,
});

function obfuscateJavaScript(source, target, renameGlobals = false) {
  return JavaScriptObfuscator.obfuscate(source, {
    ...commonOptions,
    renameGlobals,
    target,
  }).getObfuscatedCode();
}

function obfuscateFile(filePath, target, renameGlobals = false) {
  const source = fs.readFileSync(filePath, 'utf8');
  fs.writeFileSync(filePath, obfuscateJavaScript(source, target, renameGlobals), 'utf8');
}

function obfuscateInlineScripts(htmlPath) {
  const source = fs.readFileSync(htmlPath, 'utf8');
  const output = source.replace(/<script>([\s\S]*?)<\/script>/g, (match, script) => {
    const trimmed = script.trim();
    if (!trimmed) return match;
    const obfuscated = obfuscateJavaScript(trimmed, 'browser');
    return `<script>\n${obfuscated}\n</script>`;
  });
  fs.writeFileSync(htmlPath, output, 'utf8');
}

exports.default = async function hardenAfterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const appAsar = path.join(context.appOutDir, 'resources', 'app.asar');
  if (!fs.existsSync(appAsar)) {
    console.warn('[harden] app.asar not found; skipping obfuscation');
    return;
  }

  fs.rmSync(BUILD_TMP, { recursive: true, force: true });
  fs.mkdirSync(BUILD_TMP, { recursive: true });

  const extractDir = path.join(BUILD_TMP, `app-${Date.now()}-${process.pid}`);
  await asar.extractAll(appAsar, extractDir);

  obfuscateFile(path.join(extractDir, 'main.js'), 'node', true);
  obfuscateFile(path.join(extractDir, 'preload.js'), 'browser', true);
  obfuscateFile(path.join(extractDir, 'settings-store.js'), 'node', true);
  obfuscateInlineScripts(path.join(extractDir, 'index.html'));
  obfuscateInlineScripts(path.join(extractDir, 'popup.html'));

  const hardenedAsar = path.join(os.tmpdir(), `sitstandgo-hardened-${Date.now()}-${process.pid}.asar`);
  await asar.createPackage(extractDir, hardenedAsar);
  fs.copyFileSync(hardenedAsar, appAsar);
  fs.rmSync(hardenedAsar, { force: true });
  fs.rmSync(BUILD_TMP, { recursive: true, force: true });

  console.log('[harden] obfuscated JavaScript and inline renderer scripts inside app.asar');
};
