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
const { spawnSync } = require('child_process');
const SettingsStore = require('./settings-store');
const i18n = require('./lib/i18n');
const {
  PHASES,
  FOLLOW_UP_SETTING_KEYS,
  MIN_FOLLOW_UP_MINUTES,
  MAX_FOLLOW_UP_MINUTES,
  DURATION_SETTING_KEYS,
  MIN_DURATION_MINUTES,
  MAX_DURATION_MINUTES,
  normalizeFollowUpMinutes,
  normalizeDurationMinutes,
  normalizeDurationSchedule,
  hasEnabledPhase,
  firstEnabledPhase,
  nextEnabledPhase,
  getFollowUpIntervalMs,
  localDayKey,
  restoreTimerSnapshot,
  freezeRemainingSeconds,
  resumeTargetEpochTime,
} = require('./lib/reminder-policy');
const {
  getSelfUpdateKind,
  canSelfUpdate: canSelfUpdateFor,
  getUpdateDialogParent,
} = require('./lib/update-policy');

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
const PLATFORM = process.platform;
const SUPPORTS_LOGIN_ITEM = PLATFORM === 'win32' || PLATFORM === 'darwin';
/** True when the main window is currently visible to the user (not hidden
 *  to tray, not minimised). Drives the in-app popover vs OS-toast branch. */
let isWindowVisible = false;
// The persisted miniMode preference is not the same as the window's current
// mode: startup intentionally opens the main window in full mode.
let currentMiniMode = false;
// v0.4.6 mini widget geometry, compacted in v0.4.7 so the floating widget
// distracts less. Box is the default rounded card; Circle is the round
// desktop widget that reveals its controls on hover and is moved by
// dragging it.
const MINI_BOX_SIZE = Object.freeze({ width: 120, height: 100 });
const MINI_CIRCLE_SIZE = Object.freeze({ width: 96, height: 96 });
const FULL_WINDOW_SIZE = Object.freeze({ width: 380, height: 540 });
// Pointer-driven window drag state (circle mode): window position and
// system-cursor position captured at drag start.
let windowDragOrigin = null;
// A pinned mini widget must survive Windows "Minimize All" / Show Desktop.
// The widget's own minimize button is allowed through via this short-lived
// marker; system-initiated minimizes are restored immediately afterwards.
let suppressWidgetRestoreUntil = 0;
let widgetRestoreTimer = null;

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
// Auto-update (NSIS installer on Windows, AppImage on Linux, signed macOS builds)
// ---------------------------------------------------------------------------

log.transports.file.level = 'info';
autoUpdater.logger = log;
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;

function getUpdateParentWindow() {
  return getUpdateDialogParent(mainWindow);
}

let cachedMacBuildSigned = null;

/**
 * Squirrel.Mac only updates an app that carries a Developer ID Application
 * signature. Running `codesign` on the executable is the authoritative check;
 * ad-hoc signatures (no Authority line) and unsigned builds stay manual.
 */
function isMacBuildSigned() {
  if (PLATFORM !== 'darwin' || !app.isPackaged) return false;
  if (cachedMacBuildSigned !== null) return cachedMacBuildSigned;
  try {
    const result = spawnSync('/usr/bin/codesign', ['-dv', '--verbose=2', process.execPath], {
      encoding: 'utf8',
    });
    const output = `${(result && result.stdout) || ''}\n${(result && result.stderr) || ''}`;
    cachedMacBuildSigned = !!result && result.status === 0
      && /Authority=Developer ID Application:/.test(output);
  } catch (_) {
    cachedMacBuildSigned = false;
  }
  return cachedMacBuildSigned;
}

function getCurrentSelfUpdateKind() {
  return getSelfUpdateKind({
    platform: PLATFORM,
    isPackaged: app.isPackaged,
    env: process.env,
    macSigned: isMacBuildSigned(),
  });
}

function canSelfUpdate() {
  return canSelfUpdateFor({
    platform: PLATFORM,
    isPackaged: app.isPackaged,
    env: process.env,
    macSigned: isMacBuildSigned(),
  });
}

function checkForUpdates(reason = 'scheduled') {
  if (!app.isPackaged) {
    log.info(`[updater] skipped ${reason} update check in development`);
    return Promise.resolve({ ok: false, skipped: 'development' });
  }
  if (!canSelfUpdate()) {
    log.info(`[updater] skipped ${reason} update check on unsupported build (${PLATFORM})`);
    return Promise.resolve({ ok: false, skipped: 'unsupported-build' });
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
  if (!canSelfUpdate()) return;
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

/** @type {{ activePhase: string, secondsRemaining: number, isRunning: boolean, totalCompletedCycles: number, pendingTransition: null | { id: number, from: string, to: string, startedAt: number, followUpAt: number | null, presentationCount: number, lastPresentedAt: number | null } }} */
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
let reminderFollowUpTimer = null;
let midnightRolloverTimer = null;

/**
 * Return the duration table currently in effect based on the debugTimer setting.
 * @returns {{ sit: number, stand: number, move: number }}
 */
function getDurations() {
  if (settings.get('debugTimer')) return DEBUG_DURATIONS;
  const minutes = normalizeDurationSchedule(settings.getAll());
  return PHASES.reduce((durations, phase) => {
    durations[phase] = minutes[phase] * 60;
    return durations;
  }, {});
}

function nextPhaseFor(fromPhase, durations = getDurations()) {
  return nextEnabledPhase(fromPhase, durations)
    || firstEnabledPhase(durations)
    || (PHASES.includes(fromPhase) ? fromPhase : PHASES[0]);
}

/** Seconds remaining for a given phase at the current debug/prod setting. */
function phaseDuration(phase) {
  return getDurations()[phase];
}

function serializeTimerSession() {
  return {
    version: 1,
    activePhase: timerState.activePhase,
    secondsRemaining: Math.max(0, Math.ceil(Number(timerState.secondsRemaining) || 0)),
    isRunning: !!timerState.isRunning,
    targetEpochTime: timerState.isRunning && Number.isFinite(targetEpochTime) ? targetEpochTime : null,
    pendingTransition: timerState.pendingTransition ? { ...timerState.pendingTransition } : null,
    savedAt: Date.now(),
  };
}

function persistTimerSession() {
  if (!settings) return;
  settings.set('timerSession', serializeTimerSession());
}

function restoreTimerSession(now = Date.now()) {
  if (!settings) {
    return restoreTimerSnapshot(null, getDurations(), now, { autoStart: false });
  }
  const restored = restoreTimerSnapshot(
    settings.get('timerSession'),
    getDurations(),
    now,
    { autoStart: !!settings.get('autoStart') }
  );
  timerState.activePhase = restored.activePhase;
  timerState.secondsRemaining = restored.secondsRemaining;
  timerState.isRunning = restored.isRunning;
  timerState.pendingTransition = restored.pendingTransition;
  targetEpochTime = restored.targetEpochTime;
  return restored;
}

/**
 * Master popup switch (v0.4.5). `floatingPopup` only picks the floating
 * popup style; when `popupNotifications` is explicitly false NO popup
 * channel (floating window, native toast, in-app popover, follow-up) may
 * fire. The timer still enters pendingTransition so the mini widget,
 * tray and play control stay actionable.
 */
function popupRemindersEnabled() {
  return !settings || settings.get('popupNotifications') !== false;
}

/** Build a plain-object snapshot suitable for IPC transport. */
function buildSnapshot() {
  const pending = timerState.pendingTransition;
  const popupsOn = popupRemindersEnabled();
  return {
    activePhase:        timerState.activePhase,
    secondsRemaining:   timerState.secondsRemaining,
    phaseDurationSeconds: phaseDuration(timerState.activePhase),
    isRunning:          timerState.isRunning,
    totalCompletedCycles: timerState.totalCompletedCycles,
    pendingTransition: pending ? { ...pending } : null,
    pendingPrompt: pending && popupsOn
      ? popupPayloadFor(pending.from, pending.id, pending.presentationCount)
      : null,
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
  rolloverCyclesIfNeeded();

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
 * Apply the native-window traits of a pinned mini desktop widget. A pinned
 * mini window is kept above normal windows, hidden from the taskbar, and
 * restored if Windows minimizes every window (Win+D / Minimize All).
 * Full mode and unpinned mini mode keep normal taskbar/z-order behavior.
 */
function applyAlwaysOnTopForCurrentMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const desired = currentMiniMode && !!settings.get('pinMiniOnTop');
  if (mainWindow.isAlwaysOnTop() !== desired) {
    mainWindow.setAlwaysOnTop(desired, desired ? 'floating' : undefined);
  }
  if (typeof mainWindow.setSkipTaskbar === 'function') {
    mainWindow.setSkipTaskbar(desired);
  }
}

/** Normalized persisted mini widget shape: 'box' (default) or 'circle'. */
function getMiniShape() {
  return settings && settings.get('miniShape') === 'circle' ? 'circle' : 'box';
}

/** Window size for the current mini shape. Full mode has its own size. */
function getMiniWindowSize() {
  return getMiniShape() === 'circle' ? MINI_CIRCLE_SIZE : MINI_BOX_SIZE;
}

/**
 * Resize the main window for the current mode and mini shape. Shared by the
 * window:setMiniMode IPC handler and the miniShape setting reaction so the
 * window never drifts from the layout the renderer is painting.
 */
function applyMainWindowSizeForMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const target = currentMiniMode ? getMiniWindowSize() : FULL_WINDOW_SIZE;
  mainWindow.setResizable(true);
  mainWindow.setMinimumSize(target.width, target.height);
  mainWindow.setSize(target.width, target.height, { animate: false });
  mainWindow.setResizable(false);
}

function clearWidgetRestoreTimer() {
  if (widgetRestoreTimer !== null) {
    clearTimeout(widgetRestoreTimer);
    widgetRestoreTimer = null;
  }
}

function schedulePinnedMiniRestore() {
  clearWidgetRestoreTimer();
  widgetRestoreTimer = setTimeout(() => {
    widgetRestoreTimer = null;
    if (
      appIsQuitting
      || !mainWindow
      || mainWindow.isDestroyed()
      || !(currentMiniMode && settings.get('pinMiniOnTop'))
    ) {
      return;
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.showInactive();
    applyAlwaysOnTopForCurrentMode();
  }, 80);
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
function buildTransitionCopy(fromPhase, isFollowUp = false) {
  const snoozeByPhase = { sit: 300, stand: 60, move: 300 };
  if (!PHASES.includes(fromPhase)) return null;
  const targetPhase = nextPhaseFor(fromPhase);
  const copyPhaseByTarget = { sit: 'move', stand: 'sit', move: 'stand' };
  const copyPhase = copyPhaseByTarget[targetPhase];
  const minutes = normalizeDurationSchedule(settings.getAll())[targetPhase];
  const titleKey = isFollowUp
    ? `popup.${copyPhase}.followUpTitle`
    : `popup.${copyPhase}.title`;
  const bodyKey = isFollowUp
    ? `popup.${copyPhase}.followUpBody`
    : `popup.${copyPhase}.body`;
  return {
    title:         i18n.t(titleKey),
    body:          i18n.t(bodyKey, { minutes }),
    confirmLabel:  i18n.t(`popup.${copyPhase}.confirm`),
    snoozeLabel:   i18n.t(`popup.${copyPhase}.snooze`),
    snoozeSeconds: snoozeByPhase[copyPhase],
  };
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

function rolloverCyclesIfNeeded(now = new Date()) {
  const today = localDayKey(now);
  if (settings.get('cyclesDate') === today) return false;
  timerState.totalCompletedCycles = 0;
  settings.set('totalCompletedCycles', 0);
  settings.set('cyclesDate', today);
  return true;
}

function loadCyclesFromSettings() {
  const savedDate = settings.get('cyclesDate') || '';
  const today = localDayKey();
  if (savedDate === today) {
    timerState.totalCompletedCycles = Number(settings.get('totalCompletedCycles')) || 0;
  } else {
    rolloverCyclesIfNeeded();
  }
}

function incrementCompletedCycles() {
  rolloverCyclesIfNeeded();
  timerState.totalCompletedCycles += 1;
  settings.set('totalCompletedCycles', timerState.totalCompletedCycles);
  settings.set('cyclesDate', localDayKey());
}

function clearMidnightRolloverTimer() {
  if (midnightRolloverTimer !== null) {
    clearTimeout(midnightRolloverTimer);
    midnightRolloverTimer = null;
  }
}

function scheduleMidnightRollover() {
  clearMidnightRolloverTimer();
  const now = new Date();
  const next = new Date(now.getTime());
  next.setHours(24, 0, 0, 250);
  const delay = Math.max(1000, next.getTime() - now.getTime());
  midnightRolloverTimer = setTimeout(() => {
    midnightRolloverTimer = null;
    if (rolloverCyclesIfNeeded()) broadcast();
    scheduleMidnightRollover();
  }, delay);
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
function broadcastTransitionPopover(fromPhase, nextPhase, transitionId, presentationCount = 1) {
  const payload = popupPayloadFor(fromPhase, transitionId, presentationCount);
  if (!payload) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('phase:transition', payload);
  }
}

/**
 * Native notification branch. Returns false synchronously when the platform
 * cannot create/show a notification so the caller can select a visible fallback.
 */
function fireOsTransitionToast(fromPhase, transitionId, presentationCount = 1, callbacks = {}) {
  let supported = false;
  try {
    supported = Notification.isSupported();
  } catch (_) {
    supported = false;
  }
  if (!supported) return false;

  const copy = buildTransitionCopy(fromPhase, presentationCount > 1);
  if (!copy) return false;

  let notif;
  try {
    notif = new Notification({
      title:  copy.title,
      body:   copy.body,
      urgency: 'normal',
      // The app owns the configured chime on every channel. The OS must not
      // add a second sound on top of it.
      silent: true,
      actions: [
        { type: 'button', text: copy.confirmLabel },
        { type: 'button', text: copy.snoozeLabel  },
        { type: 'button', text: i18n.t('popup.skip') },
      ],
      closeButtonText: i18n.t('popup.dismiss'),
    });
  } catch (err) {
    log.warn('[transition] native notification construction failed:', err && err.message ? err.message : err);
    return false;
  }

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

  // Closing or expiring without an action keeps the transition pending and
  // starts the next follow-up interval from now.
  notif.on('close', () => {
    dismissPendingReminder(transitionId);
  });

  notif.on('failed', () => {
    if (callbacks.onFailed) callbacks.onFailed();
  });

  try {
    notif.show();
  } catch (err) {
    log.warn('[transition] native notification show failed:', err && err.message ? err.message : err);
    return false;
  }

  if (callbacks.onShown) callbacks.onShown();
  return true;
}

function showFloatingFallback(pending, includeSound, onStillPending) {
  let played = !includeSound;
  return showTransitionPopup(
    pending.from,
    pending.id,
    pending.presentationCount,
    {
      onReady: () => {
        if (!played) {
          played = true;
          playBundledTransitionSound();
        }
      },
      onFailed: onStillPending,
    }
  );
}

function deliverNativeWithFallback(pending, includeSound) {
  let played = !includeSound;
  const ok = fireOsTransitionToast(
    pending.from,
    pending.id,
    pending.presentationCount,
    {
      onShown: () => {
        if (!played) {
          played = true;
          playBundledTransitionSound();
        }
      },
      onFailed: () => {
        if (!transitionIdMatches(pending.id)) return;
        if (!showFloatingFallback(pending, false)) {
          if (mainWindow && !mainWindow.isDestroyed()) {
            showMainWindow({ present: false });
            broadcastTransitionPopover(pending.from, pending.to, pending.id, pending.presentationCount);
          }
        }
      },
    }
  );
  if (ok) return true;
  if (showFloatingFallback(pending, includeSound)) return true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    showMainWindow({ present: false });
    broadcastTransitionPopover(pending.from, pending.to, pending.id, pending.presentationCount);
    if (!played) playBundledTransitionSound();
    return true;
  }
  return false;
}

/**
 * Select the delivery channel and assign sound ownership to the main process.
 * Every branch calls playBundledTransitionSound at most once and native
 * notifications stay silent.
 */
function deliverPendingReminder(pending) {
  if (!pending) return false;

  // Master popup switch off: no floating popup, native toast or in-app
  // popover. Still play the optional chime once so a pop-up-free reminder
  // is audible when Notification sound is enabled.
  if (!popupRemindersEnabled()) {
    playBundledTransitionSound();
    return false;
  }

  if (settings.get('floatingPopup')) {
    if (showFloatingFallback(pending, true)) return true;
  }

  if (settings.get('miniMode')) {
    if (deliverNativeWithFallback(pending, true)) return true;
  }

  if (isWindowVisible && mainWindow && !mainWindow.isDestroyed()) {
    broadcastTransitionPopover(pending.from, pending.to, pending.id, pending.presentationCount);
    playBundledTransitionSound();
    return true;
  }

  if (deliverNativeWithFallback(pending, true)) return true;
  if (showFloatingFallback(pending, true)) return true;

  if (mainWindow && !mainWindow.isDestroyed()) {
    showMainWindow({ present: false });
    broadcastTransitionPopover(pending.from, pending.to, pending.id, pending.presentationCount);
    playBundledTransitionSound();
    return true;
  }
  return false;
}

function transitionIdMatches(transitionId) {
  return !!timerState.pendingTransition
    && transitionId !== undefined
    && transitionId !== null
    && timerState.pendingTransition.id === transitionId;
}

function pendingActionAuthorized(transitionId, trusted) {
  if (!timerState.pendingTransition) return false;
  if (transitionId !== undefined && transitionId !== null) {
    return transitionIdMatches(transitionId);
  }
  return !!trusted;
}

function clearReminderFollowUpTimer() {
  if (reminderFollowUpTimer !== null) {
    clearTimeout(reminderFollowUpTimer);
    reminderFollowUpTimer = null;
  }
}

function schedulePendingFollowUp() {
  clearReminderFollowUpTimer();
  const pending = timerState.pendingTransition;
  if (!pending) return;
  // No follow-up popups when the master popup switch is off.
  if (!popupRemindersEnabled()) {
    if (pending.followUpAt !== null) {
      pending.followUpAt = null;
      persistTimerSession();
    }
    return;
  }
  const intervalMs = getFollowUpIntervalMs(settings.getAll(), pending.from);
  if (!intervalMs) {
    pending.followUpAt = null;
    persistTimerSession();
    return;
  }
  const now = Date.now();
  if (!Number.isFinite(Number(pending.followUpAt))) {
    pending.followUpAt = now + intervalMs;
  }
  const delay = Math.max(0, Number(pending.followUpAt) - now);
  reminderFollowUpTimer = setTimeout(() => {
    reminderFollowUpTimer = null;
    if (timerState.pendingTransition && timerState.pendingTransition.id === pending.id) {
      presentPendingReminder('follow-up');
    }
  }, delay);
}

function presentPendingReminder(reason = 'transition') {
  const pending = timerState.pendingTransition;
  if (!pending) return false;

  const now = Date.now();
  pending.presentationCount = (Number(pending.presentationCount) || 0) + 1;
  pending.lastPresentedAt = now;
  const intervalMs = getFollowUpIntervalMs(settings.getAll(), pending.from);
  pending.followUpAt = intervalMs ? now + intervalMs : null;

  persistTimerSession();
  schedulePendingFollowUp();
  broadcast();
  deliverPendingReminder(pending);
  return true;
}

/**
 * A prompt was dismissed/expired without an answer. Keep the transition
 * pending and schedule the next follow-up instead of advancing or snoozing.
 */
function dismissPendingReminder(transitionId) {
  if (!transitionIdMatches(transitionId)) return false;
  const pending = timerState.pendingTransition;
  const intervalMs = getFollowUpIntervalMs(settings.getAll(), pending.from);
  pending.followUpAt = intervalMs ? Date.now() + intervalMs : null;
  persistTimerSession();
  schedulePendingFollowUp();
  broadcast();
  return true;
}

function triggerTransition(fromPhase) {
  if (!PHASES.includes(fromPhase) || timerState.pendingTransition) return;

  const nextPhase = nextPhaseFor(fromPhase);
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
    followUpAt: null,
    presentationCount: 0,
    lastPresentedAt: null,
  };

  presentPendingReminder('transition');
}

function snoozeTimer(seconds, transitionId, { trusted = false } = {}) {
  if (!Number.isFinite(seconds) || seconds <= 0) return false;
  const pending = timerState.pendingTransition;
  if (pending) {
    if (!pendingActionAuthorized(transitionId, trusted)) return false;
  } else {
    if (transitionId !== undefined && transitionId !== null) return false;
    if (!trusted) return false;
  }

  const phase = pending ? pending.from : timerState.activePhase;
  if (pending) {
    clearReminderFollowUpTimer();
    closeTransitionPopup();
    timerState.pendingTransition = null;
    timerState.activePhase = phase;
    timerState.isRunning = false;
  }

  timerState.secondsRemaining += seconds;
  appendRingBuffer('snoozes', { ts: Date.now(), seconds, phase }, 200);
  if (timerState.isRunning) {
    targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
    persistTimerSession();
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

function advancePhase(transitionId, { trusted = false } = {}) {
  const pending = timerState.pendingTransition;
  if (pending) {
    if (!pendingActionAuthorized(transitionId, trusted)) return false;
  } else if ((transitionId !== undefined && transitionId !== null) || !trusted) {
    return false;
  }

  const from = pending ? pending.from : timerState.activePhase;
  const nextPhase = pending
    ? pending.to
    : nextPhaseFor(timerState.activePhase);

  if (!pending && from === 'move') {
    incrementCompletedCycles();
  }

  clearReminderFollowUpTimer();
  if (pending) closeTransitionPopup();
  timerState.pendingTransition = null;
  timerState.activePhase = nextPhase;
  timerState.secondsRemaining = phaseDuration(timerState.activePhase);
  timerState.isRunning = false;
  stopTick();
  playTimer();
  return true;
}

// -- Public controls -------------------------------------------------------

function playTimer() {
  if (timerState.pendingTransition) {
    presentPendingReminder('play-attempt');
    return;
  }
  if (timerState.isRunning) return;
  timerState.isRunning = true;
  targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
  startTick();
  persistTimerSession();
  broadcast();
}

function pauseTimer() {
  if (!timerState.isRunning) return;
  timerState.isRunning = false;
  stopTick();
  persistTimerSession();
  broadcast();
}

function togglePlayPause() {
  // While a phase transition is pending the mini widget shows the next
  // action (Sit Now / Stand Now / Move Now). Clicking the ring or the play
  // control then confirms that action and starts the next countdown.
  if (timerState.pendingTransition) {
    confirmTransition(timerState.pendingTransition.id, { trusted: true });
    return;
  }
  if (timerState.isRunning) {
    pauseTimer();
  } else {
    playTimer();
  }
}

function confirmTransition(transitionId, { trusted = false } = {}) {
  const pending = timerState.pendingTransition;
  if (pending) {
    if (!pendingActionAuthorized(transitionId, trusted)) return false;
  } else if ((transitionId !== undefined && transitionId !== null) || !trusted) {
    return false;
  }
  const phase = pending ? pending.to : timerState.activePhase;
  logConfirmation(phase);
  if (pending) {
    return advancePhase(transitionId, { trusted });
  } else {
    broadcast();
  }
  return true;
}

function skipPhase(transitionId, options = {}) {
  return advancePhase(transitionId, options);
}

function resetPhase() {
  // Reset ALWAYS restarts the countdown — even when the timer was paused.
  // `stopTick()` only clears the interval/target; it intentionally does not
  // flip `isRunning`. Force the state to stopped before `playTimer()` so a
  // reset from an already-running timer can start a fresh interval instead of
  // returning early because `isRunning` was still true.
  clearReminderFollowUpTimer();
  nextTransitionId += 1;
  closeTransitionPopup();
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
  const durations = getDurations();
  if (!timerState.pendingTransition && !(Number(durations[timerState.activePhase]) > 0)) {
    timerState.activePhase = firstEnabledPhase(durations) || timerState.activePhase;
  }
  if (timerState.pendingTransition) {
    timerState.pendingTransition.to = nextPhaseFor(timerState.pendingTransition.from, durations);
  }
  timerState.secondsRemaining = phaseDuration(timerState.activePhase);
  if (timerState.isRunning) {
    targetEpochTime = Date.now() + timerState.secondsRemaining * 1000;
  }
  persistTimerSession();
  broadcast();
}

// ---------------------------------------------------------------------------
// Power-monitor hooks (suspend / resume)
// ---------------------------------------------------------------------------

function registerPowerHandlers() {
  powerMonitor.on('suspend', () => {
    if (timerState.isRunning) {
      wasRunningBeforeSuspend = true;
      clearTickInterval();
      // Sleep pauses a running countdown. Freeze the remaining seconds and
      // clear the old target so a long sleep cannot create a stale reminder.
      const remaining = freezeRemainingSeconds(targetEpochTime, Date.now());
      if (remaining !== null) timerState.secondsRemaining = Math.max(1, remaining);
      timerState.isRunning = false;
      targetEpochTime = null;
      persistTimerSession();
    } else if (timerState.pendingTransition) {
      // The OS may deliver a late timeout on wake. Reconcile explicitly on
      // resume so a pending follow-up is shown at most once.
      clearReminderFollowUpTimer();
    }
  });

  powerMonitor.on('resume', () => {
    const shouldResume = wasRunningBeforeSuspend;
    wasRunningBeforeSuspend = false;
    if (shouldResume && !timerState.pendingTransition) {
      timerState.isRunning = true;
      targetEpochTime = resumeTargetEpochTime(timerState.secondsRemaining, Date.now());
      startTick();
      persistTimerSession();
      broadcast();
    } else if (timerState.pendingTransition) {
      const pending = timerState.pendingTransition;
      if (Number.isFinite(Number(pending.followUpAt)) && Number(pending.followUpAt) <= Date.now()) {
        presentPendingReminder('resume');
      } else {
        schedulePendingFollowUp();
      }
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

function popupPayloadFor(fromPhase, transitionId, presentationCount = 1) {
  const copy = buildTransitionCopy(fromPhase, presentationCount > 1);
  if (!copy) return null;
  return {
    id:            transitionId,
    from:          fromPhase,
    to:            nextPhaseFor(fromPhase),
    title:         copy.title,
    body:          copy.body,
    confirmLabel:  copy.confirmLabel,
    snoozeLabel:   copy.snoozeLabel,
    snoozeSeconds: copy.snoozeSeconds,
    presentationCount,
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
function showTransitionPopup(fromPhase, transitionId, presentationCount = 1, callbacks = {}) {
  const payload = popupPayloadFor(fromPhase, transitionId, presentationCount);
  if (!payload) return false;

  // Close any existing popup so we always show exactly one at a time.
  if (popupWindow && !popupWindow.isDestroyed()) {
    try { popupWindow.removeAllListeners('closed'); } catch (_) {}
    popupWindow.close();
    popupWindow = null;
  }

  let win;
  try {
    win = new BrowserWindow({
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
    popupWindow = win;
    win.setAlwaysOnTop(true, 'floating');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.loadFile(path.join(__dirname, 'popup.html'));
  } catch (err) {
    log.warn('[transition] floating popup creation failed:', err && err.message ? err.message : err);
    popupWindow = null;
    return false;
  }

  let ready = false;
  let failed = false;
  const fail = () => {
    if (ready || failed) return;
    failed = true;
    if (popupWindow === win) popupWindow = null;
    if (callbacks.onFailed) callbacks.onFailed();
  };

  win.once('ready-to-show', () => {
    if (failed || win.isDestroyed()) return;
    ready = true;
    positionPopupAtBottomRight(win);
    win.showInactive(); // don't steal focus from the user's current app
    win.webContents.send('phase:transition', payload);
    if (callbacks.onReady) callbacks.onReady();
  });

  win.webContents.once && win.webContents.once('did-fail-load', fail);

  win.on('closed', () => {
    if (popupWindow === win) popupWindow = null;
    // Alt+F4 or another native close bypasses the renderer button. Re-arm the
    // follow-up if the same transition is still pending.
    if (!ready) fail();
  });

  return true;
}

function closeTransitionPopup() {
  if (popupWindow && !popupWindow.isDestroyed()) {
    try { popupWindow.removeAllListeners('closed'); } catch (_) {}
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
  if (!SUPPORTS_LOGIN_ITEM) {
    log.info(`[startup] launch on boot is not supported on ${PLATFORM}`);
    return;
  }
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
  const isTrustedSender = (event) => {
    return !!(event && mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents);
  };

  // -- Settings ---------------------------------------------------------------

  ipcMain.handle('settings:getAll', () => {
    return settings.getAll();
  });

  ipcMain.handle('settings:get', (_event, key) => {
    return settings.get(key);
  });

  ipcMain.handle('settings:set', (_event, key, value) => {
    if (Object.values(DURATION_SETTING_KEYS).includes(key)) {
      const normalized = normalizeDurationMinutes(value);
      if (normalized === null) {
        throw new Error(`Invalid duration for ${key}; expected an integer from ${MIN_DURATION_MINUTES} to ${MAX_DURATION_MINUTES}`);
      }
      const phase = Object.keys(DURATION_SETTING_KEYS)
        .find((candidate) => DURATION_SETTING_KEYS[candidate] === key);
      const candidateSchedule = normalizeDurationSchedule(settings.getAll());
      candidateSchedule[phase] = normalized;
      if (!hasEnabledPhase(candidateSchedule)) {
        throw new Error('At least one duration must be greater than 0');
      }
      value = normalized;
    }
    if (Object.values(FOLLOW_UP_SETTING_KEYS).includes(key)) {
      const normalized = normalizeFollowUpMinutes(value);
      if (normalized === null) {
        throw new Error(`Invalid follow-up interval for ${key}; expected an integer from ${MIN_FOLLOW_UP_MINUTES} to ${MAX_FOLLOW_UP_MINUTES}`);
      }
      value = normalized;
    }
    if (key === 'reminderRepeatsEnabled' && typeof value !== 'boolean') {
      throw new Error('reminderRepeatsEnabled must be a boolean');
    }
    if (key === 'popupNotifications' && typeof value !== 'boolean') {
      throw new Error('popupNotifications must be a boolean');
    }
    if (key === 'miniShape' && value !== 'box' && value !== 'circle') {
      throw new Error('miniShape must be box or circle');
    }
    settings.set(key, value);

    // React to theme changes immediately.
    if (key === 'theme') {
      nativeTheme.themeSource = value;
      if (mainWindow) {
        mainWindow.setBackgroundColor(value === 'dark' ? '#1e1e1e' : '#ffffff');
      }
    }

    // React to debug timer toggle — update durations instantly.
    if (key === 'debugTimer' || Object.values(DURATION_SETTING_KEYS).includes(key)) {
      applyDurationSetting();
    }

    // Re-arm an already-pending reminder with the new cadence immediately.
    if (
      key === 'reminderRepeatsEnabled'
      || Object.values(FOLLOW_UP_SETTING_KEYS).includes(key)
    ) {
      const pending = timerState.pendingTransition;
      if (pending) {
        const intervalMs = getFollowUpIntervalMs(settings.getAll(), pending.from);
        pending.followUpAt = intervalMs ? Date.now() + intervalMs : null;
        persistTimerSession();
        schedulePendingFollowUp();
        broadcast();
      }
    }

    // React to mini-mode toggle or the pin-mini-on-top toggle by
    // recomputing always-on-top from the current settings.
    if (key === 'miniMode' || key === 'pinMiniOnTop') {
      applyAlwaysOnTopForCurrentMode();
    }

    // Shape change: the renderer swaps its layout class; the main process
    // resizes the window immediately when mini mode is active.
    if (key === 'miniShape') {
      windowDragOrigin = null;
      if (currentMiniMode) applyMainWindowSizeForMode();
    }

    // Master popup switch: turning it off while a reminder is pending stops
    // follow-ups and closes open popups; turning it on re-presents it.
    if (key === 'popupNotifications') {
      const pending = timerState.pendingTransition;
      if (pending) {
        if (value === false) {
          clearReminderFollowUpTimer();
          pending.followUpAt = null;
          persistTimerSession();
          closeTransitionPopup();
          broadcast();
        } else {
          presentPendingReminder('popup-enabled');
        }
      }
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

  ipcMain.handle('timer:skip', (event, transitionId) => {
    skipPhase(transitionId, { trusted: isTrustedSender(event) });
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
  ipcMain.handle('timer:confirm', (event, transitionId) => {
    const ok = confirmTransition(transitionId, { trusted: isTrustedSender(event) });
    return { ok, snapshot: buildSnapshot() };
  });

  /**
   * Renderer snoozes the current phase by N seconds. Cap to one minute of
   * merit-time to prevent runaway stacks.
   * v0.2.4: returns { ok, snapshot } for stale-ID detection.
   */
  ipcMain.handle('timer:snooze', (event, seconds, transitionId) => {
    const ok = snoozeTimer(seconds, transitionId, { trusted: isTrustedSender(event) });
    return { ok, snapshot: buildSnapshot() };
  });

  /**
   * Renderer asks main to drop any pending OS toast. No-op if nothing is
   * pending (toasts auto-dismiss on the OS side, but this lets the
   * renderer tear down popover UI immediately without waiting).
   */
  ipcMain.handle('timer:dismissTransition', (_event, transitionId) => {
    return { ok: dismissPendingReminder(transitionId), snoozed: false };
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

  ipcMain.handle('app:getCapabilities', () => {
    const updateKind = getCurrentSelfUpdateKind();
    return {
      platform: PLATFORM,
      launchOnBoot: SUPPORTS_LOGIN_ITEM,
      autoUpdate: updateKind !== null,
      updateKind: updateKind || 'manual',
    };
  });

  /** Manually check for app updates (NSIS installer / Linux AppImage). */
  ipcMain.handle('update:checkNow', () => {
    return checkForUpdates('manual');
  });

  /** Report whether the current process can self-update. */
  ipcMain.handle('update:getStatus', () => {
    const updateKind = getCurrentSelfUpdateKind();
    return {
      ok: true,
      version: app.getVersion(),
      packaged: app.isPackaged,
      supported: updateKind !== null,
      updateKind: updateKind || 'manual',
      platform: PLATFORM,
      checking: updateCheckInProgress,
      downloadedVersion: updateDownloadedVersion,
      skippedVersion: updateSkippedVersion,
      provider: 'github',
      owner: 'xenstar',
      repo: 'sitstandgo',
      note: updateKind === 'nsis'
        ? 'Automatic updates are available for this installed Windows build.'
        : updateKind === 'appimage'
          ? 'Automatic updates are available for this AppImage build.'
          : updateKind === 'mac'
            ? 'Automatic updates are available for this signed macOS build.'
          : 'Use GitHub Releases to update this build manually.',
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
   * Resize the main window between full (380x540) and mini layouts.
   * v0.4.7 compact mini sizes: Box is a 120x100 horizontal pill (82px ring
   * on the left, column of five 18px window-control buttons on the right),
   * Circle is a 96x96 square window holding an 88px disc.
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
    currentMiniMode = mini;
    applyMainWindowSizeForMode();

    // Re-evaluate always-on-top after the mini/full transition.
    applyAlwaysOnTopForCurrentMode();

    return { ok: true, mini, shape: getMiniShape() };
  });

  /**
   * Minimize the main window. Triggered by the third dot in the mini
   * widget's right-side column — leaves the timer running in the
   * background and lets the user restore the window from the taskbar.
   */
  ipcMain.handle('window:minimize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    // The user explicitly asked the widget to minimize. Let this one through
    // without the pinned-widget restore guard.
    clearWidgetRestoreTimer();
    suppressWidgetRestoreUntil = Date.now() + 1000;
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
    const desired = currentMiniMode && !!on;
    mainWindow.setAlwaysOnTop(desired, desired ? 'floating' : undefined);
    return { ok: true, alwaysOnTop: mainWindow.isAlwaysOnTop() };
  });

  /**
   * Circle-mode drag-to-move (v0.4.6). The main process owns the cursor
   * position: the renderer only reports pointerdown / moved / pointerup and
   * main moves the window by the system-cursor delta from the drag start.
   * This works the same on Windows, macOS and Linux and never needs a
   * `-webkit-app-region: drag` area (which swallowed button clicks).
   */
  ipcMain.handle('window:dragStart', () => {
    if (!mainWindow || mainWindow.isDestroyed() || !currentMiniMode || getMiniShape() !== 'circle') {
      windowDragOrigin = null;
      return { ok: false };
    }
    const cursor = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    windowDragOrigin = {
      cursorX: Number(cursor.x) || 0,
      cursorY: Number(cursor.y) || 0,
      windowX: Number(bounds.x) || 0,
      windowY: Number(bounds.y) || 0,
    };
    return { ok: true };
  });

  ipcMain.handle('window:dragMove', () => {
    if (!windowDragOrigin || !mainWindow || mainWindow.isDestroyed()) return { ok: false };
    const cursor = screen.getCursorScreenPoint();
    const x = Math.round(windowDragOrigin.windowX + ((Number(cursor.x) || 0) - windowDragOrigin.cursorX));
    const y = Math.round(windowDragOrigin.windowY + ((Number(cursor.y) || 0) - windowDragOrigin.cursorY));
    mainWindow.setPosition(x, y, false);
    return { ok: true, x, y };
  });

  ipcMain.handle('window:dragEnd', () => {
    windowDragOrigin = null;
    return { ok: true };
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

function showMainWindow({ present = true } = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
  applyAlwaysOnTopForCurrentMode();
  if (present && timerState.pendingTransition) {
    presentPendingReminder('window-open');
  }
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
  const pending = timerState.pendingTransition;
  if (pending) {
    const copy = buildTransitionCopy(pending.from, pending.presentationCount > 1);
    return Menu.buildFromTemplate([
      {
        label: i18n.t('tray.open'),
        click: () => showMainWindow(),
      },
      {
        label: copy.confirmLabel,
        click: () => confirmTransition(undefined, { trusted: true }),
      },
      {
        label: copy.snoozeLabel,
        click: () => snoozeTimer(copy.snoozeSeconds, undefined, { trusted: true }),
      },
      {
        label: i18n.t('tray.skipPhase'),
        click: () => skipPhase(undefined, { trusted: true }),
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

  const playPauseLabel = timerState.isRunning
    ? i18n.t('tray.pause')
    : i18n.t('tray.play');

  return Menu.buildFromTemplate([
    {
      label: i18n.t('tray.open'),
      click: () => showMainWindow(),
    },
    {
      label: playPauseLabel,
      click: () => togglePlayPause(),
    },
    {
      label: i18n.t('tray.skipPhase'),
      click: () => skipPhase(undefined, { trusted: true }),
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
  const pending = snapshot.pendingTransition;
  let status;
  if (pending) {
    status = i18n.t('status.actionNeeded');
    const copy = buildTransitionCopy(pending.from, pending.presentationCount > 1);
    tray.setToolTip(i18n.t('tray.tooltipPending', { prompt: copy.title, status }));
  } else {
    status = snapshot.isRunning ? i18n.t('status.running') : i18n.t('status.paused');
    tray.setToolTip(i18n.t('tray.tooltip', { phase, status }));
  }
  tray.setContextMenu(buildTrayMenu());
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  let icon = nativeImage.createFromPath(iconPath);
  if (PLATFORM === 'darwin') {
    const templatePath = path.join(__dirname, 'assets', 'tray-iconTemplate.png');
    const templateIcon = nativeImage.createFromPath(templatePath);
    if (!templateIcon.isEmpty()) icon = templateIcon;
    icon.setTemplateImage(true);
  }
  if (icon.isEmpty()) {
    throw new Error(`Tray icon could not be loaded: ${iconPath}`);
  }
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
  const winW = isMini ? MINI_BOX_SIZE.width : 380;
  const winH = isMini ? MINI_BOX_SIZE.height : 540;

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
  mainWindow.on('minimize',() => {
    isWindowVisible = false;
    const explicitWidgetMinimize = Date.now() <= suppressWidgetRestoreUntil;
    if (!explicitWidgetMinimize && currentMiniMode && settings.get('pinMiniOnTop')) {
      schedulePinnedMiniRestore();
    }
  });
  mainWindow.on('restore', () => {
    clearWidgetRestoreTimer();
    isWindowVisible = true;
    applyAlwaysOnTopForCurrentMode();
  });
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
  if (PLATFORM === 'win32') {
    app.setAppUserModelId('com.sitstandgo.app');
  }

  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  settings = new SettingsStore(app.getPath('userData'));
  loadCyclesFromSettings();
  const restored = restoreTimerSession();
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
  scheduleMidnightRollover();

  if (restored.shouldStartRunning) {
    startTick();
  } else if (restored.overduePhase) {
    setTimeout(() => {
      if (!timerState.pendingTransition && !timerState.isRunning) {
        triggerTransition(restored.overduePhase);
      }
    }, 500);
  } else if (restored.shouldPresentPending) {
    setTimeout(() => {
      if (timerState.pendingTransition) presentPendingReminder('startup');
    }, 500);
  } else if (!restored.restored && settings.get('autoStart')) {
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
  clearWidgetRestoreTimer();
  persistTimerSession();
  clearReminderFollowUpTimer();
  clearMidnightRolloverTimer();
  stopTick();
  closeTransitionPopup();
});

// Test-only handles. Electron ignores `module.exports` for the main entrypoint,
// while Node's integration tests can drive the same state machine with mocked
// Electron APIs.
module.exports.__test = {
  get settings() { return settings; },
  get timerState() { return timerState; },
  get mainWindow() { return mainWindow; },
  get popupWindow() { return popupWindow; },
  get targetEpochTime() { return targetEpochTime; },
  set targetEpochTime(value) { targetEpochTime = value; },
  get isWindowVisible() { return isWindowVisible; },
  set isWindowVisible(value) { isWindowVisible = !!value; },
  get nextTransitionId() { return nextTransitionId; },
  functions: {
    buildSnapshot,
    buildTransitionCopy,
    popupPayloadFor,
    triggerTransition,
    presentPendingReminder,
    dismissPendingReminder,
    confirmTransition,
    snoozeTimer,
    skipPhase,
    resetPhase,
    playTimer,
    pauseTimer,
    togglePlayPause,
    advancePhase,
    restoreTimerSession,
    persistTimerSession,
    rolloverCyclesIfNeeded,
    incrementCompletedCycles,
    loadCyclesFromSettings,
    schedulePendingFollowUp,
    clearReminderFollowUpTimer,
    getDurations,
    getCurrentSelfUpdateKind,
    getUpdateParentWindow,
    applyDurationSetting,
    buildTrayMenu,
    updateTray,
    showMainWindow,
    closeTransitionPopup,
  },
  resetForTests() {
    cachedMacBuildSigned = null;
    clearWidgetRestoreTimer();
    suppressWidgetRestoreUntil = 0;
    windowDragOrigin = null;
    clearReminderFollowUpTimer();
    clearMidnightRolloverTimer();
    stopTick();
    closeTransitionPopup();
    nextTransitionId = 0;
    wasRunningBeforeSuspend = false;
    targetEpochTime = null;
    timerState = {
      activePhase: 'sit',
      secondsRemaining: 1200,
      isRunning: false,
      totalCompletedCycles: 0,
      pendingTransition: null,
    };
  },
};
