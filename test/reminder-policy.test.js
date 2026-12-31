'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
  getFollowUpIntervalMs,
  normalizeFollowUpMinutes,
  normalizeDurationMinutes,
  normalizeDurationSchedule,
  firstEnabledPhase,
  nextEnabledPhase,
  localDayKey,
  restoreTimerSnapshot,
  freezeRemainingSeconds,
  resumeTargetEpochTime,
} = require('../lib/reminder-policy');

const DURATIONS = { sit: 1200, stand: 480, move: 120 };

test('follow-up defaults and validation use per-phase minutes', () => {
  assert.equal(getFollowUpIntervalMs({ reminderRepeatsEnabled: true }, 'sit'), 5 * 60_000);
  assert.equal(getFollowUpIntervalMs({ reminderRepeatsEnabled: true }, 'stand'), 2 * 60_000);
  assert.equal(getFollowUpIntervalMs({ reminderRepeatsEnabled: true }, 'move'), 5 * 60_000);
  assert.equal(getFollowUpIntervalMs({ reminderRepeatsEnabled: false, followUpSitMinutes: 9 }, 'sit'), null);
  assert.equal(getFollowUpIntervalMs({ reminderRepeatsEnabled: true, followUpSitMinutes: 9 }, 'sit'), 9 * 60_000);
  assert.equal(normalizeFollowUpMinutes(1), 1);
  assert.equal(normalizeFollowUpMinutes(60), 60);
  assert.equal(normalizeFollowUpMinutes(0), null);
  assert.equal(normalizeFollowUpMinutes(61), null);
  assert.equal(normalizeFollowUpMinutes(2.5), null);
});

test('duration schedules preserve zeroes, reject invalid values, and never become all-zero', () => {
  assert.equal(normalizeDurationMinutes(0), 0);
  assert.equal(normalizeDurationMinutes(240), 240);
  assert.equal(normalizeDurationMinutes(-1), null);
  assert.equal(normalizeDurationMinutes(241), null);
  assert.equal(normalizeDurationMinutes(2.5), null);

  assert.deepEqual(
    normalizeDurationSchedule({
      sitDurationMinutes: 0,
      standDurationMinutes: 0,
      moveDurationMinutes: 7,
    }),
    { sit: 0, stand: 0, move: 7 }
  );
  assert.deepEqual(
    normalizeDurationSchedule({
      sitDurationMinutes: 0,
      standDurationMinutes: 0,
      moveDurationMinutes: 0,
    }),
    { sit: 20, stand: 8, move: 2 }
  );
});

test('enabled-phase navigation skips disabled phases and permits a single-phase schedule', () => {
  const schedule = { sit: 20, stand: 0, move: 2 };
  assert.equal(firstEnabledPhase(schedule), 'sit');
  assert.equal(nextEnabledPhase('sit', schedule), 'move');
  assert.equal(nextEnabledPhase('move', schedule), 'sit');
  assert.equal(nextEnabledPhase('sit', { sit: 20, stand: 0, move: 0 }), 'sit');
});

test('local day key follows the local calendar across UTC offset boundaries', () => {
  const script = "console.log(require('./lib/reminder-policy').localDayKey(new Date('2026-01-01T02:30:00Z')))";
  const root = path.join(__dirname, '..');
  const la = spawnSync(process.execPath, ['-e', script], {
    cwd: root,
    env: { ...process.env, TZ: 'America/Los_Angeles' },
    encoding: 'utf8',
  });
  const tokyo = spawnSync(process.execPath, ['-e', script], {
    cwd: root,
    env: { ...process.env, TZ: 'Asia/Tokyo' },
    encoding: 'utf8',
  });
  assert.equal(la.status, 0, la.stderr);
  assert.equal(tokyo.status, 0, tokyo.stderr);
  assert.equal(la.stdout.trim(), '2025-12-31');
  assert.equal(tokyo.stdout.trim(), '2026-01-01');
});

test('restore consumes elapsed time for a running timer', () => {
  const now = 1_000_000;
  const restored = restoreTimerSnapshot(
    { activePhase: 'stand', isRunning: true, targetEpochTime: now + 45_000 },
    DURATIONS,
    now
  );
  assert.equal(restored.activePhase, 'stand');
  assert.equal(restored.isRunning, true);
  assert.equal(restored.secondsRemaining, 45);
  assert.equal(restored.shouldStartRunning, true);
});

test('restore preserves an explicit paused timer even when autoStart is enabled', () => {
  const restored = restoreTimerSnapshot(
    { activePhase: 'move', isRunning: false, secondsRemaining: 77 },
    DURATIONS,
    1_000_000,
    { autoStart: true }
  );
  assert.equal(restored.isRunning, false);
  assert.equal(restored.secondsRemaining, 77);
  assert.equal(restored.shouldStartRunning, false);
});

test('restore surfaces a persisted pending reminder immediately', () => {
  const restored = restoreTimerSnapshot(
    {
      activePhase: 'sit',
      isRunning: false,
      secondsRemaining: 0,
      pendingTransition: {
        id: 7,
        from: 'sit',
        to: 'stand',
        startedAt: 123,
        followUpAt: 456,
        presentationCount: 2,
        lastPresentedAt: 400,
      },
    },
    DURATIONS,
    1_000_000
  );
  assert.equal(restored.shouldPresentPending, true);
  assert.equal(restored.pendingTransition.id, 7);
  assert.equal(restored.pendingTransition.presentationCount, 2);
  assert.equal(restored.activePhase, 'sit');
});

test('an overdue running timer becomes one immediate overdue transition', () => {
  const now = 10_000_000_000;
  const restored = restoreTimerSnapshot(
    { activePhase: 'sit', isRunning: true, targetEpochTime: now - 3_600_000 },
    DURATIONS,
    now
  );
  assert.equal(restored.overduePhase, 'sit');
  assert.equal(restored.pendingTransition, null);
  assert.equal(restored.shouldStartRunning, false);
});

test('restore moves a disabled active or pending phase to an enabled target', () => {
  const durations = { sit: 20 * 60, stand: 0, move: 2 * 60 };
  const paused = restoreTimerSnapshot(
    { activePhase: 'stand', isRunning: false, secondsRemaining: 12 },
    durations,
    1_000_000
  );
  assert.equal(paused.activePhase, 'sit');
  assert.equal(paused.secondsRemaining, 12);

  const pending = restoreTimerSnapshot(
    {
      activePhase: 'sit',
      isRunning: false,
      secondsRemaining: 0,
      pendingTransition: {
        id: 8,
        from: 'sit',
        to: 'stand',
        startedAt: 123,
        followUpAt: 456,
        presentationCount: 1,
        lastPresentedAt: 400,
      },
    },
    durations,
    1_000_000
  );
  assert.equal(pending.pendingTransition.to, 'move');
});

test('sleep freezes remaining time and resume anchors it to the wake clock', () => {
  const sleepAt = 1_000_000;
  const wakeAt = sleepAt + 5 * 60 * 60 * 1000;
  const remaining = freezeRemainingSeconds(sleepAt + 30_000, sleepAt);
  assert.equal(remaining, 30);
  const resumedTarget = resumeTargetEpochTime(remaining, wakeAt);
  assert.equal(resumedTarget, wakeAt + 30_000);
  assert.equal(freezeRemainingSeconds(resumedTarget, wakeAt + 5_000), 25);
});

test('localDayKey uses zero-padded local calendar fields', () => {
  assert.match(localDayKey(new Date()), /^\d{4}-\d{2}-\d{2}$/);
});
