'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  nativeTheme,
  powerMonitor,
  Tray,
  Menu,
  nativeImage,
  Notification,
  screen,
  shell,
  dialog,
} = require('electron');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');
const path = require('path');
const SettingsStore = require('./settings-store');
const i18n = require('./lib/i18n');

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

let settings; // initialised once app is ready
let mainWindow = null;
let popupWindow = null;
let tray = null;
let appIsQuitting = false;
let lastTrayToggleAt = 0;
let updateDownloadedVersion = null;
let updatePromptedVersion = null;
let updateSkippedVersion = null;
let updateInstallAfterDownload = false;
let updateCheckInProgress = false;
let lastUpdateCheckReason = 'scheduled';
/** True when the main window is currently visible to the user (not hidden
 *  to tray, not minimised). Drives the in-app popover vs OS-toast branch. */
let isWindowVisible = false;
// The persisted miniMode preference is not the same as the window's current
// mode: startup intentionally opens the main window in full mode.
let currentMiniMode = false;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// ---------------------------------------------------------------------------
// Auto-update (NSIS installer only; portable builds cannot self-update)
// ---------------------------------------------------------------------------

log.transports.file.level = 'info';
autoUpdater.logger = log;
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;

function getUpdateParentWindow() {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
}

function checkForUpdates(reason = 'scheduled') {
  if (!app.isPackaged) {
    log.info(`[updater] skipped ${reason} update check in development`);
    return Promise.resolve({ ok: false, skipped: 'development' });
  }
  if (updateCheckInProgress) {
    return Promise.resolve({ ok: false, skipped: 'already-checking' });
  }
  lastUpdateCheckReason = reason;
  updateCheckInProgress = true;
  log.info(`[updater] checking for updates (${reason})`);
  return autoUpdater.checkForUpdates()
    .then(() => ({ ok: true }))
    .catch((err) => {
      log.warn(`[updater] ${reason} check failed:`, err && err.message ? err.message : err);
      if (reason === 'manual') {
        dialog.showMessageBox(getUpdateParentWindow(), {
          type: 'error',
          title: i18n.t('updater.failed.titleCheck'),
          message: i18n.t('updater.failed.messageCheck'),
          detail: err && err.message ? err.message : String(err),
          buttons: [i18n.t('updater.failed.okButton')],
        }).catch(() => {});
      }
      return { ok: false, error: err && err.message ? err.message : String(err) };
    })
    .finally(() => {
      updateCheckInProgress = false;
    });
}

function scheduleUpdateChecks() {
  setTimeout(() => {
    checkForUpdates('initial');
  }, 5_000);
  // Periodic update check. Was 4h; user requested once-per-day so the
  // app isn't chatting with GitHub more than necessary. App-launch
  // already triggers an `initial` check via the 5 s timeout above.
  setInterval(() => {
    checkForUpdates('periodic');
  }, 24 * 60 * 60 * 1000);
}

function registerUpdaterEvents() {
  autoUpdater.on('update-available', (info) => {
    log.info(`[updater] update available: v${info.version}`);
    if (updateDownloadedVersion === info.version) return;
    if (updateSkippedVersion === info.version && lastUpdateCheckReason !== 'manual') return;
    if (updatePromptedVersion === info.version && lastUpdateCheckReason !== 'manual') return;
    updatePromptedVersion = info.version;

    dialog.showMessageBox(getUpdateParentWindow(), {
      type: 'info',
      title: i18n.t('updater.available.title'),
      message: i18n.t('updater.available.message', { version: info.version }),
      detail: i18n.t('updater.available.detail'),
      buttons: [i18n.t('updater.available.nowButton'), i18n.t('updater.available.laterButton')],
      defaultId: 0,
      cancelId: 1,
    }).then(({ response }) => {
      if (response === 0) {
        updateInstallAfterDownload = true;
        autoUpdater.downloadUpdate().catch((err) => {
          updateInstallAfterDownload = false;
          log.warn('[updater] download failed:', err && err.message ? err.message : err);
          dialog.showMessageBox(getUpdateParentWindow(), {
            type: 'error',
            title: i18n.t('updater.failed.titleDownload'),
            message: i18n.t('updater.failed.messageDownload'),
            detail: err && err.message ? err.message : String(err),
            buttons: [i18n.t('updater.failed.okButton')],
          }).catch(() => {});
        });
      } else {
        updateSkippedVersion = info.version;
      }
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    log.info(`[updater] download ${Math.round(progress.percent)}%`);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update:download-progress', {
        percent: progress.percent,
        bytesPerSecond: progress.bytesPerSecond,
      });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    log.info(`[updater] update downloaded: v${info.version}`);
    updateDownloadedVersion = info.version;

    if (updateInstallAfterDownload) {
      updateInstallAfterDownload = false;
      dialog.showMessageBox(getUpdateParentWindow(), {
        type: 'info',
        title: i18n.t('updater.installing.title'),
        message: i18n.t('updater.installing.message', { version: info.version }),
        detail: i18n.t('updater.installing.detail'),
        buttons: [i18n.t('updater.installing.button')],
        defaultId: 0,
      }).finally(() => {
        autoUpdater.quitAndInstall(false, true);
      });
      return;
    }

    dialog.showMessageBox(getUpdateParentWindow(), {
      type: 'info',
      title: i18n.t('updater.downloaded.title'),
      message: i18n.t('updater.downloaded.message', { version: info.version }),
      detail: i18n.t('updater.downloaded.detail'),
      buttons: [i18n.t('updater.downloaded.nowButton'), i18n.t('updater.downloaded.laterButton')],
      defaultId: 0,
      cancelId: 1,
    }).then(({ response }) => {
      if (response === 0) {
        autoUpdater.quitAndInstall(false, true);
      }
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    log.info(`[updater] no update available (current latest: v${info.version})`);
    if (lastUpdateCheckReason === 'manual') {
      dialog.showMessageBox(getUpdateParentWindow(), {
        type: 'info',
        title: i18n.t('updater.notAvailable.title'),
        message: i18n.t('updater.notAvailable.message'),
        detail: i18n.t('updater.notAvailable.detail', { version: app.getVersion() }),
        buttons: [i18n.t('updater.notAvailable.okButton')],
      }).catch(() => {});
    }
  });

  autoUpdater.on('error', (err) => {
    log.error('[updater] error:', err && err.message ? err.message : err);
  });
}

registerUpdaterEvents();

// ---------------------------------------------------------------------------
// Timer — 20-8-2 State Machine
// ---------------------------------------------------------------------------

/** @readonly @enum {string} */
const PHASES = ['sit', 'stand', 'move'];

/** Default durations in seconds (production). */
const DEFAULT_DURATIONS = Object.freeze({
  sit:   1200, // 20 min
  stand:  480, // 8 min
  move:   120, // 2 min
});

/** Debug durations in seconds (fast cycling for dev). */
const DEBUG_DURATIONS = Object.freeze({
  sit:   20,
  stand:  8,
  move:   2,
});

/** @type {{ activePhase: string, secondsRemaining: number, phaseDurationSeconds?: number, isRunning: boolean, totalCompletedCycles: number, pendingTransition: null | { id: number, from: string, to: string, startedAt: number } }} */
let timerState = {
  activePhase: 'sit',
  secondsRemaining: DEFAULT_DURATIONS.sit,
  isRunning: false,
  totalCompletedCycles: 0,
  pendingTransition: null,
};

let nextTransitionId = 0;

let tickInterval = null;       // setInterval handle
let targetEpochTime = null;    // Date.now() target for drift correction
let wasRunningBeforeSuspend = false; // powerMonitor suspend flag

/**
 * Return the duration table currently in effect based on the debugTimer setting.
 * @returns {{ sit: number, stand: number, move: number }}
 */
function getDurations() {
  return settings.get('debugTimer') ? DEBUG_DURATIONS : DEFAULT_DURATIONS;
}

/** Seconds remaining for a given phase at the current debug/prod setting. */
function phaseDuration(phase) {
  return getDurations()[phase];
}

/** Build a plain-object snapshot suitable for IPC transport. */
function buildSnapshot() {
  return {
    activePhase:        timerState.activePhase,
    secondsRemaining:   timerState.secondsRemaining,
    phaseDurationSeconds: phaseDuration(timerState.activePhase),
    isRunning:          timerState.isRunning,
    totalCompletedCycles: timerState.totalCompletedCycles,
    pendingTransition: timerState.pendingTransition ? { ...timerState.pendingTransition } : null,
  };
}

/** Send the current state to the renderer. */
function broadcast() {
  const snapshot = buildSnapshot();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('timer:tick', snapshot);
  }
  updateTray(snapshot);
}

// -- Tick engine -----------------------------------------------------------

function clearTickInterval() {
  if (tickInterval !== null) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

function startTick() {
  clearTickInterval();
  tickInterval = setInterval(tick, 1000);
}

function stopTick() {
  clearTickInterval();
  targetEpochTime = null;
}

/** Single tick — called every 1 s while running. */
function tick() {
  if (!timerState.isRunning) return;

  // Drift-correct against wall clock.
  const now = Date.now();
  const target = targetEpochTime;
  if (target !== null) {
    timerState.secondsRemaining = Math.max(0, Math.ceil((target - now) / 1000));
  } else {
    timerState.secondsRemaining -= 1;
  }

  if (timerState.secondsRemaining <= 0) {
    triggerTransition(timerState.activePhase);
    return;
  }

  broadcast();
}

// -- Always-on-top for mini mode ------------------------------------------

/**
 * Recompute whether the main window should be always-on-top based on
 * the current `miniMode` and `pinMiniOnTop` settings. Mini mode + pin
 * enabled = on top; anything else = normal z-order. Safe to call when
 * the window doesn't exist yet.
 */
function applyAlwaysOnTopForCurrentMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const mini = currentMiniMode;
  const pin  = !!settings.get('pinMiniOnTop');
  const desired = mini && pin;
  if (mainWindow.isAlwaysOnTop() !== desired) {
    mainWindow.setAlwaysOnTop(desired);
  }
}

// -- Phase transitions -----------------------------------------------------

/**
 * Copy strings for the in-app popover and the OS toast. The popover reads
 * `body` and action labels directly; the toast reads title/body and the
 * `actions` array. Strings come from the active locale dictionary so a
 * language switch hot-swaps future toasts/popovers in real time.
 *
 * @param {string} fromPhase
 * @returns {{ title: string, body: string, confirmLabel: string, snoozeLabel: string, snoozeSeconds: number } | null}
 */
function buildTransitionCopy(fromPhase) {
  if (fromPhase === 'sit') {
    return {
      title:         i18n.t('popup.sit.title'),
      body:          i18n.t('popup.sit.body'),
      confirmLabel:  i18n.t('popup.sit.confirm'),
      snoozeLabel:   i18n.t('popup.sit.snooze'),
      snoozeSeconds: 300,
    };
  }
  if (fromPhase === 'stand') {
    return {
      title:         i18n.t('popup.stand.title'),
      body:          i18n.t('popup.stand.body'),
      confirmLabel:  i18n.t('popup.stand.confirm'),
      snoozeLabel:   i18n.t('popup.stand.snooze'),
      snoozeSeconds: 60,
    };
  }
  if (fromPhase === 'move') {
    return {
      title:         i18n.t('popup.move.title'),
      body:          i18n.t('popup.move.body'),
      confirmLabel:  i18n.t('popup.move.confirm'),
      snoozeLabel:   i18n.t('popup.move.snooze'),
      snoozeSeconds: 300,
    };
  }
  return null;
}

/**
 * Append to a ring buffer setting and persist. If the buffer would exceed
 * `cap` entries, the oldest entries are dropped.
 *
 * @param {string} key
 * @param {{ phase?: string, ts: number, [k: string]: unknown }} entry
 * @param {number} cap
 */
function appendRingBuffer(key, entry, cap) {
  const current = Array.isArray(settings.get(key)) ? settings.get(key) : [];
  current.push(entry);
  while (current.length > cap) current.shift();
  settings.set(key, current);
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function loadCyclesFromSettings() {
  const saved = Number(settings.get('totalCompletedCycles')) || 0;
  const savedDate = settings.get('cyclesDate') || '';
  const today = todayIsoDate();

  if (savedDate === today) {
    timerState.totalCompletedCycles = saved;
  } else {
    timerState.totalCompletedCycles = 0;
    settings.set('totalCompletedCycles', 0);
    settings.set('cyclesDate', today);
  }
}

function incrementCompletedCycles() {
  timerState.totalCompletedCycles += 1;
  settings.set('totalCompletedCycles', timerState.totalCompletedCycles);
  settings.set('cyclesDate', todayIsoDate());
}

function playSystemSound() {
  try {
    shell.beep();
  } catch (_) {
    // Best-effort fallback only; OS notification sound may still play.
  }
}

function playBundledTransitionSound() {
  if (!settings || !settings.get('audioChimes')) return;

  const soundName = settings.get('selectedSound') || 'chimes';
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:playSound', { soundName });
    } else {
      playSystemSound();
    }
  } catch (e) {
    console.error('[transition] sound playback failed:', e);
    playSystemSound();
  }
}

/**
 * Visible-window branch: tell the renderer to show its in-app popover.
 */
function broadcastTransitionPopover(fromPhase, nextPhase, transitionId) {
  const copy = buildTransitionCopy(fromPhase);
  if (!copy) return;

  const payload = {
    id:             transitionId,
    from:           fromPhase,
    to:             nextPhase,
    title:          copy.title,
    body:           copy.body,
    confirmLabel:   copy.confirmLabel,
    snoozeLabel:    copy.snoozeLabel,
    snoozeSeconds:  copy.snoozeSeconds,
  };

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('phase:transition', payload);
  }
}

/**
 * Hidden-window branch: fire an OS toast with action buttons.
 * Routes the user's action back through the normal transition handlers.
 */
function fireOsTransitionToast(fromPhase, transitionId) {
  if (!Notification.isSupported()) return;

  const copy = buildTransitionCopy(fromPhase);
  if (!copy) return;

  const audioChimes = !!settings.get('audioChimes');

  const notif = new Notification({
    title:  copy.title,
    body:   copy.body,
    urgency: 'normal',
    silent: audioChimes ? false : true,
    actions: [
      { type: 'button', text: copy.confirmLabel },
      { type: 'button', text: copy.snoozeLabel  },
      { type: 'button', text: i18n.t('popup.skip') },
    ],
    closeButtonText: i18n.t('popup.dismiss'),
  });

  // Action button clicks: route to confirm / snooze / skip.
  notif.on('action', (_event, index) => {
    if (index === 0) {
      confirmTransition(transitionId);
    } else if (index === 1) {
      snoozeTimer(copy.snoozeSeconds, transitionId);
    } else if (index === 2) {
      skipPhase(transitionId);
    }
  });

  // Fallback: a generic click on the toast body advances without logging.
  notif.on('click', () => {
    advancePhase(transitionId);
  });

  if (audioChimes) {
    playSystemSound();
  }

  notif.show();
}

/**
 * Top-level transition dispatcher. Called from `triggerTransition()` with the
 * phase we just left.
 */
function handlePhaseTransition(fromPhase, nextPhase, transitionId) {
  // Play the selected bundled chime before choosing popup/toast/popover,
  // so floating popups do not bypass transition audio.
  playBundledTransitionSound();

  // 1. If the floating popup is enabled, always show it. This is the most
  //    reliable channel because OS notifications can be silenced by Focus
  //    Assist / Do Not Disturb, and the popup should fire even when the
  //    main window is currently visible.
  if (settings.get('floatingPopup')) {
    showTransitionPopup(fromPhase, transitionId);
    return;
  }

  // In mini mode the in-app popover would cover the small UI, so always
  // route transitions to the OS toast regardless of window visibility.
  if (settings.get('miniMode')) {
    fireOsTransitionToast(fromPhase, transitionId);
    return;
  }

  // Try the in-app popover first if the window is currently visible.
  // `isWindowVisible` flips on show/hide/minimize/restore — see createWindow.
  if (isWindowVisible && mainWindow && !mainWindow.isDestroyed()) {
    broadcastTransitionPopover(fromPhase, nextPhase, transitionId);
    return;
  }

  fireOsTransitionToast(fromPhase, transitionId);
}

/**
 * Snooze the current phase by adding seconds to its countdown. The next
 * tick will pick up the new target epoch automatically.
 */
function transitionIdMatches(transitionId) {
  if (transitionId !== undefined && transitionId !== null) {
    return !!timerState.pendingTransition && timerState.pendingTransition.id === transitionId;
  }
  return true;
}

function triggerTransition(fromPhase) {
  const idx = PHASES.indexOf(fromPhase);
  if (idx === -1 || timerState.pendingTransition) return;

  const nextPhase = PHASES[(idx + 1) % PHASES.length];
  timerState.secondsRemaining = 0;
  timerState.isRunning = false;
  stopTick();

  if (fromPhase === 'move') {
    incrementCompletedCycles();
  }

  const transitionId = ++nextTransitionId;
  timerState.pendingTransition = {
    id: transitionId,
    from: fromPhase,
    to: nextPhase,
    startedAt: Date.now(),
  };

  handlePhaseTransition(fromPhase, nextPhase, transitionId);
  broadcast();
}

function snoozeTimer(seconds, transitionId) {
  if (!Number.isFinite(seconds) || seconds <= 0) return false;
  if (timerState.pendingTransition && !transitionIdMatches(transitionId)) return false;

  const phase = timerState.pendingTransition ? timerState.pendingTransition.from : timerState.activePhase;
  if (timerState.pendingTransition) {
    timerState.pendingTransition = null;
    timerState.activePhase = phase;
    timerState.isRunning = false;
  }

  timerState.secondsRemaining += seconds;
  appendRingBuffer('snoozes', { ts: Date.now(), seconds, phase }, 200);
  if (timerState.isRunning) {
    targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
    broadcast();
  } else {
    playTimer();
  }
  return true;
}

/**
 * Record that the user explicitly confirmed the current phase (the "I'm
 * standing/moving/sitting" button). The transition itself still needs to
 * run so the timer advances.
 */
function logConfirmation(phase) {
  appendRingBuffer('confirmations', { phase, ts: Date.now() }, 200);
}

function advancePhase(transitionId) {
  if (!transitionIdMatches(transitionId)) return;

  const pending = timerState.pendingTransition;
  const from = pending ? pending.from : timerState.activePhase;
  const nextPhase = pending
    ? pending.to
    : PHASES[(PHASES.indexOf(timerState.activePhase) + 1) % PHASES.length];

  if (!pending && from === 'move') {
    incrementCompletedCycles();
  }

  timerState.pendingTransition = null;
  timerState.activePhase = nextPhase;
  timerState.secondsRemaining = phaseDuration(timerState.activePhase);
  timerState.isRunning = false;
  stopTick();
  playTimer();
}

// -- Public controls -------------------------------------------------------

function playTimer() {
  if (timerState.isRunning) return;
  timerState.isRunning = true;
  targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
  startTick();
  broadcast();
}

function pauseTimer() {
  if (!timerState.isRunning) return;
  timerState.isRunning = false;
  stopTick();
  broadcast();
}

function togglePlayPause() {
  if (timerState.isRunning) {
    pauseTimer();
  } else {
    playTimer();
  }
}

function confirmTransition(transitionId) {
  const hasPending = !!timerState.pendingTransition;
  if (hasPending && !transitionIdMatches(transitionId)) return false;
  const phase = hasPending ? timerState.pendingTransition.to : timerState.activePhase;
  logConfirmation(phase);
  if (hasPending) {
    advancePhase(transitionId);
  } else {
    broadcast();
  }
  return true;
}

function skipPhase(transitionId) {
  advancePhase(transitionId);
}

function resetPhase() {
  // Reset ALWAYS restarts the countdown — even when the timer was paused.
  // `stopTick()` only clears the interval/target; it intentionally does not
  // flip `isRunning`. Force the state to stopped before `playTimer()` so a
  // reset from an already-running timer can start a fresh interval instead of
  // returning early because `isRunning` was still true.
  timerState.pendingTransition = null;
  stopTick();
  timerState.isRunning = false;
  timerState.secondsRemaining = phaseDuration(timerState.activePhase);
  playTimer();
}

/**
 * Apply a (potentially new) debugTimer setting at runtime without
 * losing the current phase or cycle count — just resets the countdown.
 */
function applyDurationSetting() {
  timerState.secondsRemaining = phaseDuration(timerState.activePhase);
  if (timerState.isRunning) {
    targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
  }
  broadcast();
}

// ---------------------------------------------------------------------------
// Power-monitor hooks (suspend / resume)
// ---------------------------------------------------------------------------

function registerPowerHandlers() {
  powerMonitor.on('suspend', () => {
    if (timerState.isRunning) {
      wasRunningBeforeSuspend = true;
      // Keep the absolute target so elapsed sleep time is consumed on resume.
      // Chromium timers stop during suspend, but Date.now() continues.
      clearTickInterval();
    }
  });

  powerMonitor.on('resume', () => {
    const shouldResume = wasRunningBeforeSuspend;
    wasRunningBeforeSuspend = false;
    if (shouldResume) {
      // Reconcile immediately. This may trigger a transition that elapsed
      // while the machine was asleep; otherwise restart the one-second tick.
      tick();
      if (timerState.isRunning) startTick();
    }
  });
}

// ---------------------------------------------------------------------------
// Floating popup window
// ---------------------------------------------------------------------------

/** Hard-coded sizing for the floating transition popup. */
const POPUP_WIDTH  = 340;
const POPUP_HEIGHT = 180;
const POPUP_MARGIN = 24;

function popupPayloadFor(fromPhase, transitionId) {
  const copy = buildTransitionCopy(fromPhase);
  if (!copy) return null;
  const idx = PHASES.indexOf(fromPhase);
  const nextPhase = PHASES[(idx + 1) % PHASES.length];
  return {
    id:            transitionId,
    from:          fromPhase,
    to:            nextPhase,
    title:         copy.title,
    body:          copy.body,
    confirmLabel:  copy.confirmLabel,
    snoozeLabel:   copy.snoozeLabel,
    snoozeSeconds: copy.snoozeSeconds,
  };
}

function positionPopupAtBottomRight(win) {
  try {
    const display = screen.getPrimaryDisplay();
    const wa = display.workArea; // work area excludes taskbar
    const x = wa.x + wa.width  - POPUP_WIDTH  - POPUP_MARGIN;
    const y = wa.y + wa.height - POPUP_HEIGHT - POPUP_MARGIN;
    win.setPosition(x, y, false);
  } catch (_) {
    // best-effort; default position is fine if screen API unavailable
  }
}

/**
 * Create (or focus + reposition) the floating popup window and load the
 * payload into it. If a popup is already open, dismiss it first to
 * avoid stacking duplicates on rapid back-to-back transitions.
 */
function showTransitionPopup(fromPhase, transitionId) {
  const payload = popupPayloadFor(fromPhase, transitionId);
  if (!payload) return;

  // Close any existing popup so we always show exactly one at a time.
  if (popupWindow && !popupWindow.isDestroyed()) {
    try { popupWindow.removeAllListeners('closed'); } catch (_) {}
    popupWindow.close();
    popupWindow = null;
  }

  popupWindow = new BrowserWindow({
    width:  POPUP_WIDTH,
    height: POPUP_HEIGHT,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  popupWindow.setAlwaysOnTop(true, 'floating');
  popupWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  popupWindow.loadFile(path.join(__dirname, 'popup.html'));

  popupWindow.once('ready-to-show', () => {
    positionPopupAtBottomRight(popupWindow);
    popupWindow.showInactive(); // don't steal focus from the user's current app
    popupWindow.webContents.send('phase:transition', payload);
  });

  popupWindow.on('closed', () => {
    popupWindow = null;
  });
}

function closeTransitionPopup() {
  if (popupWindow && !popupWindow.isDestroyed()) {
    popupWindow.close();
  }
  popupWindow = null;
}

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

function getLoginItemPath() {
  if (process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_FILE) {
    return process.env.PORTABLE_EXECUTABLE_FILE;
  }
  return process.execPath;
}

function cleanupLegacyLoginItemEntries(loginItemPath) {
  if (process.platform !== 'win32') return;

  try {
    app.setLoginItemSettings({
      openAtLogin: false,
      path: loginItemPath,
      args: [],
      name: 'com.sitstandgo.app',
      enabled: false,
    });
  } catch (err) {
    log.warn('[startup] failed to clean legacy login item:', err && err.message ? err.message : err);
  }
}

function applyLaunchOnBootSetting() {
  const enabled = !!settings.get('launchOnBoot');
  const loginItemPath = getLoginItemPath();

  try {
    cleanupLegacyLoginItemEntries(loginItemPath);

    const options = {
      openAtLogin: enabled,
      openAsHidden: false,
      args: ['--launched-at-login'],
    };

    if (process.platform === 'win32') {
      options.path = loginItemPath;
      options.enabled = enabled;
      options.name = 'SitStandGo';
    }

    app.setLoginItemSettings(options);

    const statusOptions = process.platform === 'win32'
      ? { path: loginItemPath, args: ['--launched-at-login'] }
      : undefined;
    const status = app.getLoginItemSettings(statusOptions);
    log.info('[startup] login item updated', {
      enabled,
      path: loginItemPath,
      openAtLogin: status.openAtLogin,
      executableWillLaunchAtLogin: status.executableWillLaunchAtLogin,
      launchItems: status.launchItems,
    });
  } catch (err) {
    log.warn('[startup] failed to update login item:', err && err.message ? err.message : err);
  }
}

/**
 * Switch the active i18n locale at runtime. Falls back to the current
 * system locale if `code` is empty / null / 'auto'. Persists the
 * resolved code back to settings, rebuilds locale-dependent surfaces
 * (tray menu, tooltip), and pushes the new dictionary to every live
 * renderer via the `i18n:changed` event.
 *
 * @param {string|null|undefined} code  locale code or null to re-resolve
 * @returns {string} the resolved code that became active
 */
function applyLanguageSetting(code) {
  const preferred = (typeof code === 'string' && code) ? code : settings.get('language');
  const resolved = i18n.setCode(preferred) || i18n.init({
    systemLocale: app.getLocale(),
    preferredCode: '',
  });
  // Persist the resolved code so we can re-load it deterministically
  // on next launch (avoids re-detecting on every boot).
  if (settings.get('language') !== resolved) {
    settings.set('language', resolved);
  }

  // Rebuild the tray menu so the Play/Pause/Skip/Reset/Quit labels
  // pick up the new locale immediately, and refresh the tooltip.
  updateTray();

  // Push the new strings to every renderer that exists right now.
  // Renderers also subscribe so they can re-apply text on the fly.
  const payload = {
    code: i18n.getCode(),
    strings: i18n.getStrings(),
    labels: i18n.listCodes().reduce((acc, c) => {
      acc[c] = i18n.labelForInCurrent(c);
      return acc;
    }, {}),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('i18n:changed', payload);
  }
  if (popupWindow && !popupWindow.isDestroyed()) {
    popupWindow.webContents.send('i18n:changed', payload);
  }

  return resolved;
}

function registerIpcHandlers() {
  // -- Settings ---------------------------------------------------------------

  ipcMain.handle('settings:getAll', () => {
    return settings.getAll();
  });

  ipcMain.handle('settings:get', (_event, key) => {
    return settings.get(key);
  });

  ipcMain.handle('settings:set', (_event, key, value) => {
    settings.set(key, value);

    // React to theme changes immediately.
    if (key === 'theme') {
      nativeTheme.themeSource = value;
      if (mainWindow) {
        mainWindow.setBackgroundColor(value === 'dark' ? '#1e1e1e' : '#ffffff');
      }
    }

    // React to debug timer toggle — update durations instantly.
    if (key === 'debugTimer') {
      applyDurationSetting();
    }

    // React to mini-mode toggle or the pin-mini-on-top toggle by
    // recomputing always-on-top from the current settings.
    if (key === 'miniMode' || key === 'pinMiniOnTop') {
      applyAlwaysOnTopForCurrentMode();
    }

    // Keep OS login-item state in sync with the persisted setting.
    if (key === 'launchOnBoot') {
      applyLaunchOnBootSetting();
    }

    // Language change: switch the active i18n dictionary, rebuild
    // locale-dependent surfaces (tray menu, tooltips), and broadcast
    // the new strings to every live renderer so the UI hot-swaps
    // without a restart.
    if (key === 'language') {
      applyLanguageSetting();
    }

    return settings.getAll();
  });

  // -- i18n -----------------------------------------------------------------

  /**
   * Return the active locale code (e.g. `zh`) and the resolved string
   * dictionary. The renderer hydrates its DOM from these on init and
   * again every time the main process broadcasts `i18n:changed`.
   */
  ipcMain.handle('i18n:get', () => {
    return {
      code: i18n.getCode(),
      strings: i18n.getStrings(),
      codes: i18n.listCodes(),
      labels: i18n.listCodes().reduce((acc, c) => {
        acc[c] = i18n.labelForInCurrent(c);
        return acc;
      }, {}),
    };
  });

  /**
   * Change the active locale at runtime. The renderer fires this when
   * the user picks a language from the Settings dropdown; the IPC
   * persists it (already done by `settings:set` upstream) and pushes
   * the new dictionary to all live renderers.
   */
  ipcMain.handle('i18n:set', (_event, code) => {
    const next = applyLanguageSetting(code);
    return { ok: !!next, code: next };
  });

  // -- Timer ------------------------------------------------------------------

  ipcMain.handle('timer:getState', () => {
    return buildSnapshot();
  });

  ipcMain.handle('timer:playPause', () => {
    togglePlayPause();
    return buildSnapshot();
  });

  ipcMain.handle('timer:skip', (_event, transitionId) => {
    skipPhase(transitionId);
    return buildSnapshot();
  });

  ipcMain.handle('timer:reset', () => {
    resetPhase();
    return buildSnapshot();
  });

  // -- Phase transition (popover actions) -----------------------------------

  /**
   * Renderer confirms the destination phase. We log the confirmation and
   * advance. Returns the updated snapshot so the renderer can re-sync.
   * v0.2.4: returns { ok, snapshot } so renderers can distinguish a
   * successful confirm from a stale-transitionId no-op.
   */
  ipcMain.handle('timer:confirm', (_event, transitionId) => {
    const ok = confirmTransition(transitionId);
    return { ok, snapshot: buildSnapshot() };
  });

  /**
   * Renderer snoozes the current phase by N seconds. Cap to one minute of
   * merit-time to prevent runaway stacks.
   * v0.2.4: returns { ok, snapshot } for stale-ID detection.
   */
  ipcMain.handle('timer:snooze', (_event, seconds, transitionId) => {
    const ok = snoozeTimer(seconds, transitionId);
    return { ok, snapshot: buildSnapshot() };
  });

  /**
   * Renderer asks main to drop any pending OS toast. No-op if nothing is
   * pending (toasts auto-dismiss on the OS side, but this lets the
   * renderer tear down popover UI immediately without waiting).
   */
  ipcMain.handle('timer:dismissTransition', () => {
    const pending = timerState.pendingTransition;
    if (!pending) return { ok: true, snoozed: false };
    const copy = buildTransitionCopy(pending.from);
    const seconds = copy && copy.snoozeSeconds ? copy.snoozeSeconds : 300;
    return { ok: snoozeTimer(seconds, pending.id), snoozed: true };
  });

  // -- System sound ----------------------------------------------------------

  ipcMain.handle('system:playSound', () => {
    playSystemSound();
    return { ok: true };
  });

  // -- App --------------------------------------------------------------------

  ipcMain.handle('app:quit', () => {
    appIsQuitting = true;
    app.quit();
  });

  /** Return the running app's version (from package.json via Electron). */
  ipcMain.handle('app:getVersion', () => {
    return app.getVersion();
  });

  /** Manually check for app updates (NSIS-installed builds only). */
  ipcMain.handle('update:checkNow', () => {
    return checkForUpdates('manual');
  });

  /** Report whether the current process can self-update. Portable builds cannot. */
  ipcMain.handle('update:getStatus', () => {
    return {
      ok: true,
      version: app.getVersion(),
      packaged: app.isPackaged,
      checking: updateCheckInProgress,
      downloadedVersion: updateDownloadedVersion,
      skippedVersion: updateSkippedVersion,
      provider: 'github',
      owner: 'xenstar',
      repo: 'sitstandgo',
      note: 'Auto-update works only for NSIS-installed builds. Portable builds must be updated manually.',
    };
  });

  /**
   * Open an external URL in the user's default browser.
   * @param {string} url - must be http(s); everything else is rejected.
   */
  ipcMain.handle('app:openExternal', (_event, url) => {
    if (typeof url !== 'string') return { ok: false, error: 'invalid url' };
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, error: 'unsupported protocol' };
      }
      shell.openExternal(parsed.toString());
      return { ok: true };
    } catch (_) {
      return { ok: false, error: 'invalid url' };
    }
  });

  // -- Window mode ---------------------------------------------------------

  /**
   * Resize the main window between full (380x540) and mini (130x110) layouts.
   * The mini widget is a compact horizontal pill: 88px ring on the left,
   * a vertical column of four 24px window-control buttons on the right, with
   * an 8px horizontal gutter between them. The shallow height (110px) is the
   * tightest form factor that still keeps the time text readable, and the
   * narrow width (130px) collapses the dead zone that used to sit between
   * the ring and the dot column.
   *
   * Because the window is created with `resizable: false`, we must briefly
   * flip it to `resizable: true` before calling `setSize` + `setMinimumSize`,
   * then restore the original value.
   *
   * Also re-applies the always-on-top setting so the mini widget can float
   * above other apps (when `pinMiniOnTop` is enabled).
   */
  ipcMain.handle('window:setMiniMode', (_event, on) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    const mini = !!on;
    const target = mini
      ? { width: 130, height: 110 }
      : { width: 380, height: 540 };

    mainWindow.setResizable(true);
    mainWindow.setMinimumSize(target.width, target.height);
    mainWindow.setSize(target.width, target.height, { animate: false });
    mainWindow.setResizable(false);
    currentMiniMode = mini;

    // Re-evaluate always-on-top after the mini/full transition.
    applyAlwaysOnTopForCurrentMode();

    return { ok: true, mini };
  });

  /**
   * Minimize the main window. Triggered by the third dot in the mini
   * widget's right-side column — leaves the timer running in the
   * background and lets the user restore the window from the taskbar.
   */
  ipcMain.handle('window:minimize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    mainWindow.minimize();
    return { ok: true };
  });

  /**
   * Explicit always-on-top toggle. Used by the renderer when the user
   * flips the `pinMiniOnTop` setting while in mini mode — we apply it
   * immediately rather than waiting for a `settings:set` roundtrip.
   */
  ipcMain.handle('window:setAlwaysOnTop', (_event, on) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    mainWindow.setAlwaysOnTop(currentMiniMode && !!on);
    return { ok: true, alwaysOnTop: mainWindow.isAlwaysOnTop() };
  });

  // -- Floating popup ------------------------------------------------------

  /**
   * Show the floating transition popup with the given payload. The
   * caller (main process) usually invokes this directly from
   * `handlePhaseTransition` — this IPC exists so a renderer could
   * also trigger it explicitly if needed.
   */
  ipcMain.handle('transition:showPopup', (_event, payload) => {
    if (!payload || !payload.from) return { ok: false };
    showTransitionPopup(payload.from, payload.id);
    return { ok: true };
  });

  /** Close any open floating popup window. */
  ipcMain.handle('transition:closePopup', () => {
    closeTransitionPopup();
    return { ok: true };
  });

  // -- Assets ---------------------------------------------------------------

  /**
   * Allowlist of bundled chime sounds. Keep this in lockstep with the files
   * shipped under `assets/sounds/` — the renderer-side dropdown is sourced
   * from this same list.
   * @type {ReadonlyArray<string>}
   */
  const BUNDLED_SOUNDS = Object.freeze([
    'africa', 'beep', 'blocks', 'chimes', 'crystal', 'harp',
    'ladder', 'lattice', 'leap', 'matrix', 'music_box', 'pulse',
  ]);

  /**
   * Resolve a short sound name to the absolute path of its bundled .mp3.
   * Returns `null` for unknown names or missing files so the renderer can
   * fail silently (audio is best-effort).
   * @param {string} name
   * @returns {string | null}
   */
  function resolveSoundPath(name) {
    if (typeof name !== 'string') return null;
    // Allowlist check — defence against path traversal in the renderer.
    if (!BUNDLED_SOUNDS.includes(name)) return null;
    const fs = require('fs');
    const filePath = path.join(__dirname, 'assets', 'sounds', `${name}.mp3`);
    try {
      if (!fs.existsSync(filePath)) return null;
      return filePath;
    } catch (_) {
      return null;
    }
  }

  ipcMain.handle('assets:resolveSound', (_event, name) => {
    return resolveSoundPath(name);
  });
}

// ---------------------------------------------------------------------------
// Tray
// ---------------------------------------------------------------------------

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function toggleMainWindow() {
  const now = Date.now();
  if (now - lastTrayToggleAt < 250) return;
  lastTrayToggleAt = now;

  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    showMainWindow();
  }
}

function buildTrayMenu() {
  const playPauseLabel = timerState.isRunning
    ? i18n.t('tray.pause')
    : i18n.t('tray.play');

  return Menu.buildFromTemplate([
    {
      label: i18n.t('tray.open'),
      click: showMainWindow,
    },
    {
      label: playPauseLabel,
      click: () => togglePlayPause(),
    },
    {
      label: i18n.t('tray.skipPhase'),
      click: () => skipPhase(),
    },
    {
      label: i18n.t('tray.resetPhase'),
      click: () => resetPhase(),
    },
    { type: 'separator' },
    {
      label: i18n.t('tray.quit'),
      click: () => {
        appIsQuitting = true;
        app.quit();
      },
    },
  ]);
}

function updateTray(snapshot = buildSnapshot()) {
  if (!tray) return;

  const phaseKey = `phase.${snapshot.activePhase}`;
  const phase = i18n.t(phaseKey);
  const status = snapshot.isRunning ? i18n.t('status.running') : i18n.t('status.paused');
  tray.setToolTip(i18n.t('tray.tooltip', { phase, status }));
  tray.setContextMenu(buildTrayMenu());
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon);
  tray.setToolTip(i18n.t('app.brand'));
  tray.on('click', toggleMainWindow);
  tray.on('right-click', () => tray.popUpContextMenu());
  updateTray();
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------

function createWindow() {
  // Always start in full mode. The user can switch to mini mode via the
  // in-window button after launch. The miniMode setting is preserved so
  // that if the user toggles mini mode during the session and then closes
  // and re-opens via the tray, their preference is remembered — but the
  // initial app launch is always full mode.
  const isMini = false;
  currentMiniMode = isMini;
  const winW = isMini ? 130 : 380;
  const winH = isMini ? 110 : 540;

  // Both modes are frameless. The OS title bar was ~30px tall and pushed
  // the ring content down + added ~30px to the OS window dimensions (so a
  // 130×110 mini player was rendering as 220×160 on screen).
  //
  // Instead, the renderer draws a custom in-window title bar (the existing
  // `.topbar` element) in full mode only. The bar is a drag region via
  // `-webkit-app-region: drag`. The mini mode is pure content — no title
  // bar, no chrome, no OS frame.
  //
  // `transparent: true` lets the rounded corners + drop shadow on the
  // card render correctly. `backgroundColor: '#00000000'` avoids the
  // white flash before the page paints (the page body itself fills with
  // the theme background on first frame).
  mainWindow = new BrowserWindow({
    width: winW,
    height: winH,
    minWidth: winW,
    minHeight: winH,
    resizable: false,
    show: false, // avoid white flash — reveal after ready-to-show
    autoHideMenuBar: true,
    title: 'SitStandGo',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Apply always-on-top at launch based on persisted settings. We do this
  // immediately (before ready-to-show) so the first paint already has the
  // correct z-order.
  applyAlwaysOnTopForCurrentMode();

  mainWindow.on('close', (event) => {
    if (!appIsQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Visibility tracking — keeps `isWindowVisible` accurate for the
  // transition dispatcher so we always pick the right channel.
  mainWindow.on('show',    () => { isWindowVisible = true;  });
  mainWindow.on('hide',    () => { isWindowVisible = false; });
  mainWindow.on('minimize',() => { isWindowVisible = false; });
  mainWindow.on('restore', () => { isWindowVisible = true;  });
  mainWindow.on('focus',   () => { isWindowVisible = true;  });
  mainWindow.on('blur',    () => { /* keep current — hidden != blurred */ });

  mainWindow.on('closed', () => {
    mainWindow = null;
    isWindowVisible = false;
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

app.whenReady().then(() => {
  app.setAppUserModelId('com.sitstandgo.app');

  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  settings = new SettingsStore(app.getPath('userData'));
  loadCyclesFromSettings();
  nativeTheme.themeSource = settings.get('theme');

  // Initialise i18n BEFORE any IPC handlers register or any UI surface
  // is built — `i18n.t()` calls in buildTransitionCopy / tray / dialog
  // code paths must resolve from the moment the first notification or
  // tray menu is rendered.
  i18n.init({
    systemLocale: app.getLocale(),
    preferredCode: settings.get('language') || '',
  });

  registerIpcHandlers();
  registerPowerHandlers();
  applyLaunchOnBootSetting();
  createWindow();
  createTray();
  scheduleUpdateChecks();

  if (settings.get('autoStart')) {
    playTimer();
  }

  app.on('activate', () => {

    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (appIsQuitting || process.platform === 'darwin') {
    stopTick();
  }
});

app.on('before-quit', () => {
  appIsQuitting = true;
  stopTick();
  closeTransitionPopup();
});
