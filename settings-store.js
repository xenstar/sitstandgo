'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULTS = Object.freeze({
  theme: 'dark',
  audioChimes: true,
  autoStart: false,
  launchOnBoot: true,
  debugTimer: false,
  sitDurationMinutes: 20,
  standDurationMinutes: 8,
  moveDurationMinutes: 2,
  selectedSound: 'chimes',
  miniMode: false,
  // Mini widget shape: 'box' (rounded card with always-visible controls) or
  // 'circle' (round widget that reveals controls on hover and can be dragged).
  miniShape: 'box',
  pinMiniOnTop: true,
  windowOpacity: 100,
  floatingPopup: true,
  // Analytics (Umami). User can disable in a future Settings UI by
  // editing settings.json directly; for now it's a build-time + setting
  // key with default-on behaviour.
  analyticsEnabled: true,
  // Master switch for every popup channel (floating popup, native toast,
  // in-app popover). When false the timer still enters the pending state
  // and the mini widget / tray stay actionable, but nothing pops up.
  popupNotifications: true,
  reminderRepeatsEnabled: true,
  followUpSitMinutes: 5,
  followUpStandMinutes: 2,
  followUpMoveMinutes: 5,
  // Empty string means "follow system locale". When the user picks a
  // specific language in Settings, this gets set to the resolved code
  // (e.g. 'zh') so we don't re-detect on every launch.
  language: '',
  totalCompletedCycles: 0,
  cyclesDate: '',
  confirmations: [],
  snoozes: [],
  // Persisted timer/session snapshot. null means a fresh session or a
  // pre-persistence upgrade, which keeps the historical startup behavior.
  timerSession: null,
});

function defaultSettings() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}

class SettingsStore {
  /**
   * @param {string} userDataPath - Electron app.getPath('userData') directory
   */
  constructor(userDataPath) {
    this._filePath = path.join(userDataPath, 'settings.json');
    this._data = defaultSettings();
    this._load();
  }

  // -- private ---------------------------------------------------------------

  _load() {
    try {
      let raw = fs.readFileSync(this._filePath, 'utf-8');
      // Strip UTF-8 BOM if present (PowerShell Set-Content -Encoding UTF8 writes one).
      if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // Merge saved values over defaults so new keys always exist.
        const defaults = defaultSettings();
        const hadAllKeys = Object.keys(defaults).every((key) => Object.prototype.hasOwnProperty.call(parsed, key));
        this._data = { ...defaults, ...parsed };
        if (!hadAllKeys) {
          this._save();
        }
      }
    } catch (err) {
      // File missing or corrupt — fall back to defaults and persist them.
      this._save();
    }
  }

  _save() {
    try {
      const dir = path.dirname(this._filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this._filePath, JSON.stringify(this._data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[SettingsStore] Failed to persist settings:', err);
    }
  }

  // -- public ----------------------------------------------------------------

  /** Return a single setting by key, or undefined if the key doesn't exist. */
  get(key) {
    return this._data[key];
  }

  /** Set a single setting and persist the store. */
  set(key, val) {
    this._data[key] = val;
    this._save();
  }

  /** Return a shallow copy of every setting. */
  getAll() {
    return { ...this._data };
  }
}

module.exports = SettingsStore;
