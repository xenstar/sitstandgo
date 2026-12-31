'use strict';

/**
 * i18n module — main-process locale loader and translator.
 *
 * Responsibilities:
 *   - Load JSON locale files from ./locales/<code>.json synchronously.
 *   - Resolve dot-path keys against the current locale dictionary, with
 *     English fallback for missing keys (so a partial translation never
 *     surfaces as `undefined`).
 *   - Detect the user's system locale and map it to a supported code.
 *   - Cache the active locale's strings + English fallback + resolved
 *     code so IPC handlers can read them without a roundtrip.
 *
 * Designed to be called from main.js (Electron main process). The
 * renderer side gets the resolved strings via the IPC bridge and the
 * `i18n:changed` event.
 *
 * Lookup contract:
 *   t('settings.theme.label')          -> 'Theme'
 *   t('popup.sit.title')               -> 'Time to stand'
 *   t('cycles.today', { count: 5 })    -> 'Cycles today: 5'
 *   t('does.not.exist', fallback='Hi') -> 'Hi'
 *
 * Variable interpolation uses double-curly tokens: `{{name}}`. Unknown
 * tokens are left in place rather than throwing — this keeps the UI
 * stable if a translator forgets a key.
 */

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'locales');
const FALLBACK_LOCALE = 'en';

/**
 * Supported locales. `code` is the canonical short code used in
 * settings.json and on disk; `aliases` are system-locale strings that
 * should map to this code (lowercase, BCP-47 region tags allowed).
 *
 * Aliases are matched on the primary subtag (everything before the
 * first `-`), so `zh-CN`, `zh-TW`, `zh-HK`, `zh-SG` all collapse to
 * `zh`. Region-specific variants (zh-CN vs zh-TW) are not split for
 * v1 — a future PR can add `zh-CN` / `zh-TW` as distinct codes if
 * translators want to differentiate.
 */
const LOCALES = Object.freeze([
  { code: 'en', aliases: ['en'] },
  { code: 'zh', aliases: ['zh'] },
  { code: 'es', aliases: ['es'] },
  { code: 'ko', aliases: ['ko'] },
  { code: 'ja', aliases: ['ja'] },
  { code: 'pt', aliases: ['pt'] },
  { code: 'ru', aliases: ['ru'] },
  { code: 'tr', aliases: ['tr'] },
  { code: 'vi', aliases: ['vi'] },
]);

// Build an O(1) primary-subtag lookup once at module load.
const ALIAS_INDEX = (() => {
  const idx = Object.create(null);
  for (const loc of LOCALES) {
    for (const a of loc.aliases) idx[a.toLowerCase()] = loc.code;
  }
  return idx;
})();

/**
 * Cached dictionaries.
 *   - `current`  : the active locale's raw dictionary.
 *   - `currentCode` : the resolved code (one of LOCALES[].code).
 *   - `fallback` : the FALLBACK_LOCALE dictionary (always English).
 */
let current = null;
let currentCode = FALLBACK_LOCALE;
let fallback = null;

/**
 * Read a JSON file synchronously and return the parsed object. Returns
 * `null` on any failure — the caller treats this as "use fallback".
 */
function readJsonSync(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

/**
 * Load a locale dictionary by code, returning the parsed object. Falls
 * back to `en` if the requested code's file is missing or unparseable.
 * Caches in `cache` so subsequent calls for the same code are free.
 */
const cache = Object.create(null);

function loadLocale(code) {
  if (!code) return null;
  const key = String(code).toLowerCase();
  if (cache[key]) return cache[key];
  const filePath = path.join(LOCALES_DIR, `${key}.json`);
  const dict = readJsonSync(filePath);
  cache[key] = dict;
  return dict;
}

/**
 * Map a system locale string (e.g. `en-US`, `zh-CN`) to a supported
 * locale code. Returns `FALLBACK_LOCALE` if no match.
 *
 * Matching strategy:
 *   1. Exact alias lookup against `ALIAS_INDEX`.
 *   2. Primary subtag fallback (everything before the first `-`).
 *   3. Default to `en`.
 */
function resolveSystemLocale(systemLocale) {
  if (typeof systemLocale !== 'string' || !systemLocale) {
    return FALLBACK_LOCALE;
  }
  const lower = systemLocale.toLowerCase();
  if (ALIAS_INDEX[lower]) return ALIAS_INDEX[lower];
  const primary = lower.split('-')[0];
  if (ALIAS_INDEX[primary]) return ALIAS_INDEX[primary];
  return FALLBACK_LOCALE;
}

/**
 * Initialize the i18n subsystem.
 *
 *   - `systemLocale` should be `app.getLocale()` from Electron (passed
 *     in so this module has no Electron dependency — keeps it testable).
 *   - `preferredCode` is the user's persisted choice from settings.json.
 *     Empty string / null / undefined means "follow system".
 *   - Returns the resolved locale code so callers can persist it.
 */
function init({ systemLocale = '', preferredCode = '' } = {}) {
  fallback = loadLocale(FALLBACK_LOCALE) || {};
  let resolved;
  if (preferredCode && ALIAS_INDEX[String(preferredCode).toLowerCase()]) {
    resolved = String(preferredCode).toLowerCase();
  } else if (preferredCode && loadLocale(preferredCode)) {
    // Allow a preferred code we don't know about, if a file exists.
    resolved = String(preferredCode).toLowerCase();
  } else {
    resolved = resolveSystemLocale(systemLocale);
  }
  current = loadLocale(resolved) || fallback;
  currentCode = resolved;
  return currentCode;
}

/**
 * Resolve a dot-path against a dictionary. Returns `undefined` if any
 * segment is missing.
 */
function getPath(dict, keyPath) {
  if (!dict || typeof keyPath !== 'string' || !keyPath) return undefined;
  const parts = keyPath.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}

/**
 * Translate a key, with optional variable interpolation. Falls back to
 * English, then to the provided fallback, then to the key itself.
 *
 *   t('settings.theme.label')               -> 'Theme'
 *   t('cycles.today', { count: 5 })         -> 'Cycles today: 5'
 *   t('missing.key', { }, 'Hello')          -> 'Hello'
 *   t('totally.absent')                     -> 'totally.absent'
 *
 * Variable tokens in the resolved string are replaced from `vars`.
 * Unknown tokens are left in place so missing data is visible.
 */
function t(keyPath, vars, fallbackValue) {
  let value = getPath(current, keyPath);
  if (value === undefined && fallback) {
    value = getPath(fallback, keyPath);
  }
  if (value === undefined) {
    if (arguments.length >= 3) return interpolate(fallbackValue, vars);
    return keyPath;
  }
  if (typeof value !== 'string') return String(value);
  return interpolate(value, vars);
}

/**
 * Replace `{{name}}` tokens with values from `vars`.
 * Non-string values are coerced via String().
 * Unknown tokens are left as `{{name}}` so missing data is debuggable.
 */
function interpolate(template, vars) {
  if (!vars || typeof template !== 'string') return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, name) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      return String(vars[name]);
    }
    return m;
  });
}

/**
 * Return a shallow copy of the resolved strings for the current
 * locale. Used by the IPC bridge to push strings to renderers.
 *
 * The returned object includes `_meta.code` so the renderer can read
 * its own active locale without an extra roundtrip.
 */
function getStrings() {
  return JSON.parse(JSON.stringify(mergeLocaleStrings(fallback || {}, current || {})));
}

// Keep newly added UI strings usable in partial translations while preserving
// every translated value that already exists.
function mergeLocaleStrings(base, localized) {
  if (!base || typeof base !== 'object' || Array.isArray(base)) return localized;
  const merged = { ...base };
  if (!localized || typeof localized !== 'object' || Array.isArray(localized)) return merged;
  for (const [key, value] of Object.entries(localized)) {
    merged[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? mergeLocaleStrings(merged[key] || {}, value)
      : value;
  }
  return merged;
}

/** Return the active locale code (e.g. `zh`). */
function getCode() {
  return currentCode;
}

/**
 * Switch to a new locale at runtime. Reloads the dictionary, swaps
 * `current`, returns the new code. Returns `null` on failure (the
 * previous locale stays active).
 */
function setCode(code) {
  if (!code) return null;
  const key = String(code).toLowerCase();
  const dict = loadLocale(key);
  if (!dict) return null;
  current = dict;
  currentCode = key;
  return currentCode;
}

/**
 * List the supported locale codes (used to populate the language
 * dropdown in Settings).
 */
function listCodes() {
  return LOCALES.map((l) => l.code);
}

/** Human-readable label for a locale code, e.g. `zh` -> `中文`. */
function labelFor(code) {
  const v = getPath(fallback, `language.names.${code}`);
  return typeof v === 'string' ? v : code;
}

/**
 * Try to load a language name from the *current* locale's dictionary
 * first, then fall back to English. This lets the language picker show
 * labels in the user's chosen language.
 */
function labelForInCurrent(code) {
  const cur = getPath(current, `language.names.${code}`);
  if (typeof cur === 'string') return cur;
  return labelFor(code);
}

module.exports = {
  init,
  t,
  getStrings,
  getCode,
  setCode,
  listCodes,
  labelFor,
  labelForInCurrent,
  resolveSystemLocale,
  FALLBACK_LOCALE,
};
