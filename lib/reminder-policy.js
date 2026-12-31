'use strict';

const PHASES = Object.freeze(['sit', 'stand', 'move']);

const DEFAULT_FOLLOW_UP_MINUTES = Object.freeze({
  sit: 5,
  stand: 2,
  move: 5,
});

const FOLLOW_UP_SETTING_KEYS = Object.freeze({
  sit: 'followUpSitMinutes',
  stand: 'followUpStandMinutes',
  move: 'followUpMoveMinutes',
});

const MIN_FOLLOW_UP_MINUTES = 1;
const MAX_FOLLOW_UP_MINUTES = 60;

function normalizeFollowUpMinutes(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < MIN_FOLLOW_UP_MINUTES || number > MAX_FOLLOW_UP_MINUTES) {
    return null;
  }
  return number;
}

function getFollowUpIntervalMs(settings, fromPhase) {
  if (!settings || settings.reminderRepeatsEnabled === false) return null;
  if (!PHASES.includes(fromPhase)) return null;
  const key = FOLLOW_UP_SETTING_KEYS[fromPhase];
  const normalized = normalizeFollowUpMinutes(settings[key]);
  const minutes = normalized === null ? DEFAULT_FOLLOW_UP_MINUTES[fromPhase] : normalized;
  return minutes * 60 * 1000;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function localDayKey(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(value.getTime())) return '';
  return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}`;
}

function clampSeconds(value, maxSeconds) {
  const number = Number(value);
  const max = Math.max(1, Number(maxSeconds) || 1);
  if (!Number.isFinite(number)) return max;
  return Math.max(1, Math.min(max, Math.ceil(number)));
}

function normalizePendingTransition(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = Number(raw.id);
  const from = raw.from;
  const to = raw.to;
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!PHASES.includes(from) || !PHASES.includes(to)) return null;
  const startedAt = Number(raw.startedAt);
  const presentationCount = Math.max(0, Math.floor(Number(raw.presentationCount) || 0));
  const followUpAt = raw.followUpAt === null || raw.followUpAt === undefined
    ? null
    : Number(raw.followUpAt);
  return {
    id,
    from,
    to,
    startedAt: Number.isFinite(startedAt) ? startedAt : Date.now(),
    followUpAt: Number.isFinite(followUpAt) ? followUpAt : null,
    presentationCount,
    lastPresentedAt: Number.isFinite(Number(raw.lastPresentedAt)) ? Number(raw.lastPresentedAt) : null,
  };
}

/**
 * Restore a persisted timer session.
 *
 * - A pending reminder wins over every other timer state.
 * - A running timer uses its absolute target, so wall-clock time while the
 *   app was closed or updated is consumed.
 * - An explicitly paused timer stays paused, regardless of autoStart.
 * - A fresh install/legacy upgrade follows the saved autoStart preference.
 */
function restoreTimerSnapshot(saved, durations, now = Date.now(), { autoStart = false } = {}) {
  const safeDurations = durations || {};
  const fallbackPhase = 'sit';
  const fallbackPaused = {
    restored: false,
    activePhase: fallbackPhase,
    secondsRemaining: clampSeconds(safeDurations[fallbackPhase], 1200),
    isRunning: false,
    pendingTransition: null,
    targetEpochTime: null,
    shouldStartRunning: !!autoStart,
    shouldPresentPending: false,
    overduePhase: null,
  };

  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    return fallbackPaused;
  }

  const activePhase = PHASES.includes(saved.activePhase) ? saved.activePhase : fallbackPhase;
  const phaseSeconds = safeDurations[activePhase] || 1200;
  const pendingTransition = normalizePendingTransition(saved.pendingTransition);

  if (pendingTransition) {
    return {
      restored: true,
      activePhase: pendingTransition.from,
      secondsRemaining: 0,
      isRunning: false,
      pendingTransition,
      targetEpochTime: null,
      shouldStartRunning: false,
      shouldPresentPending: true,
      overduePhase: null,
    };
  }

  const target = Number(saved.targetEpochTime);
  if (saved.isRunning === true && Number.isFinite(target) && target > 0) {
    if (target > now) {
      return {
        restored: true,
        activePhase,
        secondsRemaining: Math.max(1, Math.ceil((target - now) / 1000)),
        isRunning: true,
        pendingTransition: null,
        targetEpochTime: target,
        shouldStartRunning: true,
        shouldPresentPending: false,
        overduePhase: null,
      };
    }
    return {
      restored: true,
      activePhase,
      secondsRemaining: 0,
      isRunning: false,
      pendingTransition: null,
      targetEpochTime: null,
      shouldStartRunning: false,
      shouldPresentPending: false,
      overduePhase: activePhase,
    };
  }

  return {
    restored: true,
    activePhase,
    secondsRemaining: clampSeconds(saved.secondsRemaining, phaseSeconds),
    isRunning: false,
    pendingTransition: null,
    targetEpochTime: null,
    shouldStartRunning: false,
    shouldPresentPending: false,
    overduePhase: null,
  };
}

function freezeRemainingSeconds(targetEpochTime, now = Date.now()) {
  const target = Number(targetEpochTime);
  if (!Number.isFinite(target)) return null;
  return Math.max(0, Math.ceil((target - now) / 1000));
}

function resumeTargetEpochTime(secondsRemaining, now = Date.now()) {
  const seconds = Math.max(1, Math.ceil(Number(secondsRemaining) || 1));
  return now + seconds * 1000;
}

module.exports = {
  PHASES,
  DEFAULT_FOLLOW_UP_MINUTES,
  FOLLOW_UP_SETTING_KEYS,
  MIN_FOLLOW_UP_MINUTES,
  MAX_FOLLOW_UP_MINUTES,
  normalizeFollowUpMinutes,
  getFollowUpIntervalMs,
  localDayKey,
  normalizePendingTransition,
  restoreTimerSnapshot,
  freezeRemainingSeconds,
  resumeTargetEpochTime,
};
