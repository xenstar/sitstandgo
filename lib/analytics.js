'use strict';

/**
 * Minimal Umami analytics for the SitStandGo desktop app.
 *
 * Design goals:
 *   - Track app launches (one event per start). Counts as "active users"
 *     in your Umami dashboard without needing the browser tracker
 *     script or any CSP changes in the renderer.
 *   - Fire-and-forget, fully non-blocking. Network failures or offline
 *     mode never affect app startup, the timer, or the UI.
 *   - Zero PII. The event payload contains app version, locale, and
 *     OS/arch only — no IP storage beyond Umami's own server logs.
 *   - Privacy-respecting: if no Website ID is configured, this module
 *     is a no-op and the app makes no analytics requests.
 *
 * Architecture:
 *   - Runs in the Electron main process (no CSP, no renderer access
 *     restrictions, no script injection).
 *   - Uses Umami's public `/api/collect` endpoint with a single
 *     `event` payload. No auth token required (the Website ID itself
 *     is the destination tag).
 *   - The renderer never sees or knows about analytics. There is
 *     nothing to disable from a "telemetry" toggle for v1; v1 is
 *     opt-out via build flag (set UMAMI_WEBSITE_ID='' to disable).
 *
 * To enable:
 *   1. Login at https://git.s99corp.com/login
 *   2. Settings → Websites → Add Website
 *      - Name:   SitStandGo
 *      - Domain: app    (any string works — desktop apps have no DNS)
 *   3. Save → copy the Website ID (UUID)
 *   4. Paste the UUID into UMAMI_WEBSITE_ID below
 *   5. Rebuild: npm run dist
 *
 * To disable in a build:
 *   Set UMAMI_WEBSITE_ID = '' before packaging. The `trackAppLaunch`
 *   call becomes a no-op and no requests are made.
 */

const https = require('https');
const { URL } = require('url');

// ---- CONFIGURATION ------------------------------------------------------

const UMAMI_HOST_URL = 'https://git.s99corp.com';
// Paste the UUID Umami gave you for the SitStandGo website entry.
// Leave empty to disable analytics entirely.
const UMAMI_WEBSITE_ID = '';
const APP_TAG = 'sitstandgo-app';
const COLLECT_PATH = '/api/collect';

// ---- INTERNAL -----------------------------------------------------------

let appVersionCache = null;

function getAppVersion() {
  if (appVersionCache !== null) return appVersionCache;
  try {
    // Lazy require so the analytics module doesn't pull Electron
    // unless actually used (keeps require-graph minimal in tests).
    appVersionCache = require('electron').app.getVersion();
  } catch (_) {
    appVersionCache = 'unknown';
  }
  return appVersionCache;
}

/**
 * POST a single event to Umami's collect endpoint. Returns a promise
 * that resolves to `true` if the server accepted (2xx), `false` on
 * any error, network failure, timeout, or disabled config.
 *
 * Never throws. Never blocks the caller beyond the optional `await`.
 */
function postEvent(eventName, data) {
  if (!UMAMI_WEBSITE_ID) return Promise.resolve(false);

  const payload = {
    type: 'event',
    payload: {
      website: UMAMI_WEBSITE_ID,
      name: eventName,
      data: data && typeof data === 'object' ? data : {},
      // Synthetic URL so the dashboard "URL" column shows clean rows
      // per event, instead of empty `file://` from Electron.
      url: `app://${APP_TAG}/${eventName}`,
      referrer: '',
      hostname: APP_TAG,
      language: (data && data.locale) || 'en',
      screen: '380x540',
    },
  };

  return new Promise((resolve) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(COLLECT_PATH, UMAMI_HOST_URL);
    } catch (_) {
      resolve(false);
      return;
    }

    let body;
    try {
      body = JSON.stringify(payload);
    } catch (_) {
      resolve(false);
      return;
    }

    try {
      const req = https.request({
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': `SitStandGo/${getAppVersion()}`,
        },
        timeout: 4000,
      }, (res) => {
        // Drain the response so the socket can be reused / closed cleanly.
        res.on('data', () => {});
        res.on('end', () => resolve(res.statusCode >= 200 && res.statusCode < 400));
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        try { req.destroy(); } catch (_) {}
        resolve(false);
      });
      req.write(body);
      req.end();
    } catch (_) {
      resolve(false);
    }
  });
}

/**
 * Fire the canonical "app-launch" event with version + locale + OS
 * metadata. Intended to be called once from main.js when the app is
 * ready. The promise is intentionally not awaited at the call site —
 * analytics must never block startup.
 */
function trackAppLaunch(metadata) {
  const m = metadata || {};
  return postEvent('app-launch', {
    version: m.version || getAppVersion(),
    locale:  m.locale  || 'en',
    os:      m.os      || `${process.platform}-${process.arch}`,
  });
}

module.exports = {
  postEvent,
  trackAppLaunch,
  UMAMI_HOST_URL,
  UMAMI_WEBSITE_ID,
  APP_TAG,
};
