'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // -- Settings --------------------------------------------------------------

  /**
   * Fetch every setting.
   * @returns {Promise<Record<string, unknown>>}
   */
  getAllSettings: () => ipcRenderer.invoke('settings:getAll'),

  /**
   * Read a single setting by key.
   * @param {string} key
   * @returns {Promise<unknown>}
   */
  getSettings: (key) => ipcRenderer.invoke('settings:get', key),

  /**
   * Write a single setting and receive the updated full store back.
   * @param {string} key
   * @param {*} value
   * @returns {Promise<Record<string, unknown>>}
   */
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),

  // -- Timer -----------------------------------------------------------------

  /**
   * Subscribe to timer tick broadcasts from the main process.
   * @param {(state: {activePhase: string, secondsRemaining: number, phaseDurationSeconds: number, isRunning: boolean, totalCompletedCycles: number, pendingTransition: null | {id: number, from: string, to: string, startedAt: number}}) => void} callback
   * @returns {() => void} unsubscribe function
   */
  onTimerTick: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('timer:tick', handler);
    return () => ipcRenderer.removeListener('timer:tick', handler);
  },

  /** Toggle play / pause. */
  playPause: () => ipcRenderer.invoke('timer:playPause'),

  /** Skip immediately to the next phase. */
  skip: (transitionId) => ipcRenderer.invoke('timer:skip', transitionId),

  /** Reset the current phase countdown to its initial duration. */
  reset: () => ipcRenderer.invoke('timer:reset'),

  /** Request the current timer snapshot (non-subscription). */
  getTimerState: () => ipcRenderer.invoke('timer:getState'),

  /**
   * Subscribe to phase-transition events from main. The payload has the
    * shape `{ id, from, to, title, body, confirmLabel, snoozeLabel, snoozeSeconds }`.

   * Returns an unsubscribe function.
   */
  onTransition: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('phase:transition', handler);
    return () => ipcRenderer.removeListener('phase:transition', handler);
  },

  /**
   * Confirm the destination phase (logs the confirmation in settings and
   * advances the timer).
   */
  confirm: (transitionId) => ipcRenderer.invoke('timer:confirm', transitionId),

  /**
   * Snooze the current phase by N seconds (added to the countdown).
   */
  snooze: (seconds, transitionId) => ipcRenderer.invoke('timer:snooze', seconds, transitionId),

  /**
   * Dismiss the currently presented reminder without answering it. Main
   * keeps the transition pending and schedules the next follow-up.
   * @param {number} transitionId
   */
  dismissTransition: (transitionId) => ipcRenderer.invoke('timer:dismissTransition', transitionId),

  /** Play the system notification/beep sound if audio chimes are enabled. */
  playSystemSound: () => ipcRenderer.invoke('system:playSound'),

  /** Subscribe to main-process requests to play a bundled transition sound. */
  onPlaySound: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('system:playSound', handler);
    return () => ipcRenderer.removeListener('system:playSound', handler);
  },

  /** Quit the app explicitly. */
  quit: () => ipcRenderer.invoke('app:quit'),

  /** Return the running app's version string (from package.json). */
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),

  /** Return platform feature availability for this build. */
  getAppCapabilities: () => ipcRenderer.invoke('app:getCapabilities'),

  /**
   * Open an external http(s) URL in the user's default browser via the
   * main process. Returns `{ ok: true }` on success or `{ ok: false, error }`.
   * @param {string} url
   */
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),

  // -- Updates ---------------------------------------------------------------

  /** Manually check for updates. Auto-update works for NSIS-installed builds only. */
  checkForUpdates: () => ipcRenderer.invoke('update:checkNow'),

  /** Return auto-update status metadata for the current build. */
  getUpdateStatus: () => ipcRenderer.invoke('update:getStatus'),

  /** Subscribe to update download progress. */
  onUpdateProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('update:download-progress', handler);
    return () => ipcRenderer.removeListener('update:download-progress', handler);
  },

  // -- Window mode -----------------------------------------------------------

   /**
     * Toggle the main window between full (380x540) and mini (130x110) sizes.
    * @param {boolean} on - true to enter mini mode, false to leave
    * @returns {Promise<{ok: boolean, mini: boolean}>}
    */
  setMiniMode: (on) => ipcRenderer.invoke('window:setMiniMode', !!on),

  /**
   * Force the main window's always-on-top flag. Used by the renderer
   * when the user flips the `pinMiniOnTop` setting while in mini mode
   * so the change takes effect instantly.
   * @param {boolean} on
   * @returns {Promise<{ok: boolean, alwaysOnTop: boolean}>}
   */
  setAlwaysOnTop: (on) => ipcRenderer.invoke('window:setAlwaysOnTop', !!on),

   /**
    * Minimize the main window. Triggered by the minimize dot in the
    * mini widget's right-side dot column. The timer keeps running in the
    * background; the user can restore the window from the taskbar.
    * @returns {Promise<{ok: boolean}>}
    */
  minimize: () => ipcRenderer.invoke('window:minimize'),

   /**
    * Circle-mode drag-to-move. startWindowDrag captures the system cursor and
    * window position in the main process; moveWindowDrag repositions the
    * window from the current cursor; endWindowDrag clears the drag state.
    */
  startWindowDrag: () => ipcRenderer.invoke('window:dragStart'),
  moveWindowDrag: () => ipcRenderer.invoke('window:dragMove'),
  endWindowDrag: () => ipcRenderer.invoke('window:dragEnd'),

  // -- Floating popup -------------------------------------------------------

  /**
   * Show the floating transition popup window. Used by the popup window
   * itself (re-show on user demand) and as a generic escape hatch.
   */
  showPopup: (payload) => ipcRenderer.invoke('transition:showPopup', payload),

  /** Close any open floating popup window. */
  closePopup: () => ipcRenderer.invoke('transition:closePopup'),

  // -- Assets ---------------------------------------------------------------

  /**
   * Resolve a bundled sound asset by short name (e.g. "chimes") to the
   * absolute path of its .mp3 file. Returns `null` if the name is not
   * in the allowlist or the file is missing.
   * @param {string} name
   * @returns {Promise<string | null>}
   */
  resolveSound: (name) => ipcRenderer.invoke('assets:resolveSound', name),

  // -- i18n -----------------------------------------------------------------

  /**
   * Fetch the active locale code, the resolved string dictionary, and
   * the list of supported codes (plus their human-readable labels).
   * Used at startup to hydrate the renderer DOM and again whenever the
   * main process pushes a hot-swap.
   * @returns {Promise<{code: string, strings: object, codes: string[], labels: Record<string,string>}>}
   */
  getI18n: () => ipcRenderer.invoke('i18n:get'),

  /**
   * Change the active locale at runtime. The main process persists the
   * choice and broadcasts `i18n:changed` to all live renderers so they
   * re-apply strings without a restart.
   * @param {string} code  - one of the supported locale codes, or '' for system default
   * @returns {Promise<{ok: boolean, code: string}>}
   */
  setLocale: (code) => ipcRenderer.invoke('i18n:set', code),

  /**
   * Subscribe to locale-change events from main. The payload shape
   * matches `getI18n()`'s return value. Returns an unsubscribe function.
   * @param {(payload: {code: string, strings: object, labels: Record<string,string>}) => void} callback
   * @returns {() => void}
   */
  onLocaleChanged: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('i18n:changed', handler);
    return () => ipcRenderer.removeListener('i18n:changed', handler);
  },
});
