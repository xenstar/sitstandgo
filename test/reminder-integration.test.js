'use strict';

const { before, beforeEach, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SettingsStore = require('../settings-store');
const { restoreTimerSnapshot } = require('../lib/reminder-policy');
const { createHarness } = require('./helpers/main-harness');

let h;

before(async () => {
  h = await createHarness();
});

beforeEach(() => {
  h.resetState();
});

after(() => {
  h.cleanup();
});

const delayFor = (phase, minutes) => minutes * 60_000;

test('dismissing a floating reminder keeps it pending and schedules the next follow-up', async () => {
  h.main.__test.settings.set('floatingPopup', true);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();

  const pending = h.main.__test.timerState.pendingTransition;
  assert.ok(pending);
  const firstCount = pending.presentationCount;
  assert.equal(firstCount, 1);
  assert.ok(Math.abs((pending.followUpAt - Date.now()) - delayFor('sit', 5)) < 2_000);
  assert.equal(h.popupWindows().length, 1);
  const popupPayload = h.sent.find((entry) => entry.window.file && entry.window.file.endsWith('popup.html') && entry.channel === 'phase:transition');
  assert.ok(popupPayload);
  assert.equal(popupPayload.payload.title, 'Time to stand');

  const now = Date.now();
  assert.equal(h.main.__test.functions.dismissPendingReminder(pending.id), true);
  const stillPending = h.main.__test.timerState.pendingTransition;
  assert.equal(stillPending.id, pending.id);
  assert.equal(h.main.__test.timerState.isRunning, false);
  assert.ok(Math.abs((stillPending.followUpAt - now) - delayFor('sit', 5)) < 2_000);

  h.main.__test.functions.presentPendingReminder('follow-up');
  await h.flush();
  const snapshot = h.main.__test.functions.buildSnapshot();
  assert.equal(snapshot.pendingTransition.id, pending.id);
  assert.equal(snapshot.pendingPrompt.title, 'Hey, are you standing?');
  assert.equal(snapshot.pendingPrompt.presentationCount, 2);
  const sounds = h.sent.filter((entry) => entry.channel === 'system:playSound');
  assert.equal(sounds.length, 2);
});

test('follow-up defaults are 5/2/5 minutes, have matching copy, and can be disabled', async () => {
  const cases = [
    ['sit', 5, 'Hey, are you standing?'],
    ['stand', 2, 'Hey, are you moving?'],
    ['move', 5, 'Hey, are you sitting?'],
  ];
  for (const [from, minutes, title] of cases) {
    h.resetState();
    h.main.__test.settings.set('floatingPopup', true);
    h.main.__test.functions.triggerTransition(from);
    await h.flush();
    const pending = h.main.__test.timerState.pendingTransition;
    assert.ok(Math.abs((pending.followUpAt - Date.now()) - delayFor(from, minutes)) < 2_000);
    h.main.__test.functions.presentPendingReminder('follow-up');
    await h.flush();
    assert.equal(h.main.__test.functions.buildSnapshot().pendingPrompt.title, title);
  }

  h.resetState();
  h.main.__test.settings.set('floatingPopup', true);
  h.main.__test.settings.set('reminderRepeatsEnabled', false);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();
  const pending = h.main.__test.timerState.pendingTransition;
  assert.equal(pending.followUpAt, null);
  h.main.__test.functions.dismissPendingReminder(pending.id);
  assert.equal(h.main.__test.timerState.pendingTransition.followUpAt, null);
});

test('in-app delivery plays one configured sound and emits one popover payload', () => {
  h.main.__test.settings.set('floatingPopup', false);
  h.main.__test.settings.set('miniMode', false);
  h.main.__test.isWindowVisible = true;
  h.main.__test.functions.triggerTransition('sit');

  const transitions = h.sent.filter((entry) => entry.channel === 'phase:transition');
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].window, h.mainWindow);
  assert.equal(transitions[0].payload.title, 'Time to stand');
  assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);
  assert.equal(h.popupWindows().length, 0);
  assert.equal(h.NotificationMock.instances.length, 0);
});

test('native notification is silent, plays one app chime, and close schedules a follow-up', () => {
  h.main.__test.settings.set('floatingPopup', false);
  h.main.__test.settings.set('miniMode', true);
  h.main.__test.isWindowVisible = false;
  h.main.__test.functions.triggerTransition('sit');

  const notification = h.latestNotification();
  assert.ok(notification);
  assert.equal(notification.options.silent, true);
  assert.equal(notification.options.title, 'Time to stand');
  assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);
  assert.equal(h.soundCalls.length, 0);

  const pending = h.main.__test.timerState.pendingTransition;
  notification.emit('close');
  assert.equal(h.main.__test.timerState.pendingTransition.id, pending.id);
  assert.ok(h.main.__test.timerState.pendingTransition.followUpAt > Date.now() + 4 * 60_000);

  notification.emit('action', 0);
  assert.equal(h.main.__test.timerState.pendingTransition, null);
  assert.equal(h.main.__test.timerState.activePhase, 'stand');
  assert.equal(h.main.__test.settings.get('confirmations').length, 1);
});

test('unsupported, constructing, showing, and asynchronously failing notifications fall back visibly', async () => {
  const scenarios = [
    () => { h.NotificationMock.isSupportedValue = false; },
    () => { h.NotificationMock.throwOnConstruct = true; },
    () => { h.NotificationMock.throwOnShow = true; },
  ];
  for (const configure of scenarios) {
    h.resetState();
    configure();
    h.main.__test.settings.set('miniMode', true);
    h.main.__test.isWindowVisible = false;
    h.main.__test.functions.triggerTransition('sit');
    await h.flush();
    assert.ok(h.popupWindows().length >= 1);
    assert.equal(h.main.__test.timerState.pendingTransition.from, 'sit');
    assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);
    assert.equal(h.soundCalls.length, 0);
  }

  h.resetState();
  h.main.__test.settings.set('miniMode', true);
  h.main.__test.functions.triggerTransition('stand');
  const notification = h.latestNotification();
  notification.emit('failed');
  await h.flush();
  assert.ok(h.popupWindows().length >= 1);
  assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);
});

test('reset and newer transitions reject stale confirm, snooze, and skip actions', async () => {
  h.main.__test.settings.set('floatingPopup', true);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();
  const oldId = h.main.__test.timerState.pendingTransition.id;

  h.main.__test.functions.resetPhase();
  assert.equal(h.main.__test.timerState.pendingTransition, null);
  assert.equal(h.main.__test.popupWindow, null);
  assert.equal(h.main.__test.functions.confirmTransition(oldId), false);
  assert.equal(h.main.__test.functions.snoozeTimer(300, oldId), false);
  assert.equal(h.main.__test.functions.skipPhase(oldId), false);
  assert.equal(h.main.__test.settings.get('confirmations').length, 0);
  assert.equal(h.main.__test.settings.get('snoozes').length, 0);
  assert.equal(h.main.__test.timerState.activePhase, 'sit');

  h.main.__test.resetForTests();
  h.main.__test.settings.set('floatingPopup', true);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();
  const firstId = h.main.__test.timerState.pendingTransition.id;
  assert.equal(h.main.__test.functions.confirmTransition(firstId), true);
  h.main.__test.functions.triggerTransition('stand');
  await h.flush();
  const newerId = h.main.__test.timerState.pendingTransition.id;
  assert.ok(newerId > firstId);
  assert.equal(h.main.__test.functions.confirmTransition(firstId), false);
  assert.equal(h.main.__test.functions.snoozeTimer(60, firstId), false);
  assert.equal(h.main.__test.functions.skipPhase(firstId), false);

  assert.equal(h.main.__test.functions.confirmTransition(undefined), false);
  assert.equal(h.main.__test.functions.snoozeTimer(300, undefined), false);
  assert.equal(h.main.__test.functions.skipPhase(undefined), false);
});

test('pending reminders are actionable from the main window and tray', async () => {
  h.main.__test.settings.set('floatingPopup', false);
  h.main.__test.isWindowVisible = true;
  h.main.__test.functions.triggerTransition('sit');
  let pending = h.main.__test.timerState.pendingTransition;
  assert.equal(pending.presentationCount, 1);

  h.main.__test.functions.playTimer();
  assert.equal(h.main.__test.timerState.isRunning, false);
  assert.equal(h.main.__test.timerState.secondsRemaining, 0);
  assert.equal(h.main.__test.timerState.pendingTransition.id, pending.id);
  assert.equal(h.main.__test.timerState.pendingTransition.presentationCount, 2);

  const menu = h.main.__test.functions.buildTrayMenu();
  const labels = menu.template.map((item) => item.label).filter(Boolean);
  assert.ok(labels.includes("I'm standing"));
  assert.ok(!labels.includes('Play'));
  h.main.__test.functions.updateTray(h.main.__test.functions.buildSnapshot());
  const trayTooltip = h.trayCalls.filter((entry) => entry.type === 'tooltip').at(-1).value;
  assert.match(trayTooltip, /Action needed/);
  assert.match(trayTooltip, /Hey, are you standing\?/);

  const beforeOpen = h.main.__test.timerState.pendingTransition.presentationCount;
  const openItem = menu.template.find((item) => item.label === 'Open');
  openItem.click();
  assert.ok(h.main.__test.timerState.pendingTransition.presentationCount > beforeOpen);

  // Tray confirm advances explicitly.
  const confirmItem = menu.template.find((item) => item.label === "I'm standing");
  confirmItem.click();
  assert.equal(h.main.__test.timerState.pendingTransition, null);
  assert.equal(h.main.__test.timerState.activePhase, 'stand');

  // Tray skip and reset both work while pending.
  h.resetState();
  h.main.__test.settings.set('floatingPopup', false);
  h.main.__test.functions.triggerTransition('sit');
  let pendingMenu = h.main.__test.functions.buildTrayMenu();
  pendingMenu.template.find((item) => item.label === 'Skip Phase').click();
  assert.equal(h.main.__test.timerState.activePhase, 'stand');
  assert.equal(h.main.__test.timerState.pendingTransition, null);

  h.main.__test.functions.resetPhase();
  h.main.__test.functions.triggerTransition('stand');
  pendingMenu = h.main.__test.functions.buildTrayMenu();
  pendingMenu.template.find((item) => item.label === 'Reset Phase').click();
  assert.equal(h.main.__test.timerState.pendingTransition, null);
  assert.equal(h.main.__test.timerState.isRunning, true);
});

test('running, paused, and pending sessions persist and restore across a process relaunch', async () => {
  const funcs = h.main.__test.functions;
  funcs.playTimer();
  const savedRunningTarget = h.main.__test.targetEpochTime;
  funcs.persistTimerSession();
  const runningSaved = h.main.__test.settings.get('timerSession');
  assert.equal(runningSaved.isRunning, true);
  assert.equal(runningSaved.targetEpochTime, savedRunningTarget);
  const runningRestore = restoreTimerSnapshot(
    runningSaved,
    funcs.getDurations(),
    savedRunningTarget - 7_000
  );
  assert.equal(runningRestore.isRunning, true);
  assert.equal(runningRestore.secondsRemaining, 7);

  h.resetState();
  h.main.__test.settings.set('debugTimer', false);
  h.main.__test.timerState.activePhase = 'stand';
  h.main.__test.timerState.secondsRemaining = 77;
  h.main.__test.timerState.isRunning = false;
  funcs.persistTimerSession();
  const pausedRestore = funcs.restoreTimerSession();
  assert.equal(pausedRestore.isRunning, false);
  assert.equal(pausedRestore.secondsRemaining, 77);

  h.resetState();
  h.main.__test.settings.set('floatingPopup', true);
  funcs.triggerTransition('sit');
  await h.flush();
  const pendingId = h.main.__test.timerState.pendingTransition.id;
  // A separate SettingsStore reads the same userData file, simulating the
  // relaunch after an update installer replaces the app binary.
  const diskStore = new SettingsStore(h.tempDir);
  const pendingOnDisk = diskStore.get('timerSession');
  assert.equal(pendingOnDisk.pendingTransition.id, pendingId);
  const relaunched = restoreTimerSnapshot(pendingOnDisk, funcs.getDurations(), Date.now());
  assert.equal(relaunched.shouldPresentPending, true);
  assert.equal(relaunched.pendingTransition.id, pendingId);
});

test('cycles use the local day key and roll over before the next increment', () => {
  const funcs = h.main.__test.functions;
  h.main.__test.settings.set('cyclesDate', '2000-01-01');
  h.main.__test.settings.set('totalCompletedCycles', 9);
  h.main.__test.timerState.totalCompletedCycles = 9;
  funcs.loadCyclesFromSettings();
  assert.equal(h.main.__test.timerState.totalCompletedCycles, 0);
  assert.match(h.main.__test.settings.get('cyclesDate'), /^\d{4}-\d{2}-\d{2}$/);

  const today = h.main.__test.settings.get('cyclesDate');
  h.main.__test.settings.set('totalCompletedCycles', 9);
  h.main.__test.timerState.totalCompletedCycles = 9;
  funcs.incrementCompletedCycles();
  assert.equal(h.main.__test.timerState.totalCompletedCycles, 10);
  assert.equal(h.main.__test.settings.get('cyclesDate'), today);

  // Open-app crossing midnight: before increment, the stored day is stale.
  h.main.__test.settings.set('cyclesDate', '2000-01-01');
  h.main.__test.settings.set('totalCompletedCycles', 9);
  h.main.__test.timerState.totalCompletedCycles = 9;
  funcs.incrementCompletedCycles();
  assert.equal(h.main.__test.timerState.totalCompletedCycles, 1);
  assert.equal(h.main.__test.settings.get('totalCompletedCycles'), 1);
});

test('sleep pauses running time; pending reminders surface at most once on resume', () => {
  const funcs = h.main.__test.functions;
  funcs.playTimer();
  h.main.__test.targetEpochTime = Date.now() + 30_000;
  h.powerHandlers.suspend();
  assert.equal(h.main.__test.timerState.isRunning, false);
  assert.equal(h.main.__test.targetEpochTime, null);
  assert.ok(h.main.__test.timerState.secondsRemaining >= 29);

  const realNow = Date.now;
  const wakeAt = realNow() + 5 * 60 * 60 * 1000;
  Date.now = () => wakeAt;
  try {
    h.powerHandlers.resume();
    assert.equal(h.main.__test.timerState.isRunning, true);
    assert.equal(h.main.__test.timerState.pendingTransition, null);
    assert.ok(Math.abs(h.main.__test.targetEpochTime - (wakeAt + h.main.__test.timerState.secondsRemaining * 1000)) < 50);
  } finally {
    Date.now = realNow;
  }

  h.resetState();
  h.main.__test.settings.set('floatingPopup', true);
  funcs.triggerTransition('sit');
  const pending = h.main.__test.timerState.pendingTransition;
  const countBefore = pending.presentationCount;
  pending.followUpAt = Date.now() - 1_000;
  h.powerHandlers.suspend();
  h.powerHandlers.resume();
  assert.equal(h.main.__test.timerState.pendingTransition.presentationCount, countBefore + 1);
  const afterFirstResume = h.main.__test.timerState.pendingTransition.followUpAt;
  h.powerHandlers.resume();
  assert.equal(h.main.__test.timerState.pendingTransition.followUpAt, afterFirstResume);

  h.resetState();
  funcs.playTimer();
  funcs.pauseTimer();
  const paused = h.main.__test.timerState.secondsRemaining;
  h.powerHandlers.suspend();
  h.powerHandlers.resume();
  assert.equal(h.main.__test.timerState.isRunning, false);
  assert.equal(h.main.__test.timerState.secondsRemaining, paused);
});

test('follow-up interval settings validate through IPC and reschedule a pending reminder', () => {
  const event = { sender: h.mainWindow.webContents };
  assert.throws(
    () => h.handlers['settings:set'](event, 'followUpSitMinutes', 0),
    /Invalid follow-up interval/
  );
  assert.throws(
    () => h.handlers['settings:set'](event, 'followUpSitMinutes', 61),
    /Invalid follow-up interval/
  );
  assert.throws(
    () => h.handlers['settings:set'](event, 'reminderRepeatsEnabled', 'yes'),
    /must be a boolean/
  );
  h.main.__test.settings.set('floatingPopup', true);
  h.main.__test.functions.triggerTransition('sit');
  const updated = h.handlers['settings:set'](event, 'followUpSitMinutes', 11);
  assert.equal(updated.followUpSitMinutes, 11);
  const pending = h.main.__test.timerState.pendingTransition;
  assert.ok(Math.abs((pending.followUpAt - Date.now()) - 11 * 60_000) < 2_000);
  h.handlers['settings:set'](event, 'reminderRepeatsEnabled', false);
  assert.equal(h.main.__test.timerState.pendingTransition.followUpAt, null);
});

test('all locale files expose the new reminder and settings strings', () => {
  const files = fs.readdirSync(path.join(__dirname, '..', 'locales')).filter((file) => file.endsWith('.json'));
  assert.equal(files.length, 9);
  for (const file of files) {
    const strings = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', file), 'utf8'));
    assert.equal(typeof strings.settings.repeat.enabledLabel, 'string');
    assert.equal(typeof strings.status.actionNeeded, 'string');
    assert.equal(typeof strings.status.actionNow, 'string');
    assert.equal(typeof strings.tray.tooltipPending, 'string');
    assert.equal(typeof strings.settings.popupNotifications.label, 'string');
    assert.equal(typeof strings.settings.popupNotifications.desc, 'string');
    for (const key of ['label', 'desc', 'box', 'circle']) {
      assert.equal(typeof strings.settings.miniShape[key], 'string');
    }
    assert.equal(typeof strings.mini.settings, 'string');
    assert.equal(typeof strings.mini.sound, 'string');
    assert.equal(typeof strings.mini.popups, 'string');
    for (const phase of ['sit', 'stand', 'move']) {
      assert.equal(typeof strings.popup[phase].followUpTitle, 'string');
      assert.equal(typeof strings.popup[phase].followUpBody, 'string');
    }
    for (const phase of ['sit', 'stand']) {
      assert.match(strings.popup[phase].body, /\{\{minutes\}\}/);
      assert.match(strings.popup[phase].followUpBody, /\{\{minutes\}\}/);
    }
    assert.doesNotMatch(strings.popup.move.body, /\{\{minutes\}\}/);
    assert.notEqual(strings.popup.move.body, 'I am sitting right?');
    assert.notEqual(strings.popup.move.body, 'Estoy sentado, ¿verdad?');
  }
});

test('transition copy uses the configured upcoming phase duration', () => {
  const settings = h.main.__test.settings;
  settings.set('sitDurationMinutes', 37);
  settings.set('standDurationMinutes', 13);
  settings.set('moveDurationMinutes', 6);

  const cases = [
    ['sit', 'Stand up for 13 min.'],
    ['stand', 'Stretch or walk for 6 min.'],
    ['move', 'Are you sitting down?'],
  ];
  for (const [from, body] of cases) {
    const copy = h.main.__test.functions.buildTransitionCopy(from, false);
    assert.equal(copy.body, body);
    assert.doesNotMatch(copy.body, /\{\{minutes\}\}/);
  }

  assert.equal(
    h.main.__test.functions.buildTransitionCopy('sit', true).body,
    "Stand up for 13 min when you're ready."
  );
  assert.equal(
    h.main.__test.functions.buildTransitionCopy('stand', true).body,
    "Stretch or walk for 6 min when you're ready."
  );
  assert.equal(
    h.main.__test.functions.buildTransitionCopy('sit', false).body,
    h.main.__test.functions.popupPayloadFor('sit', 1).body
  );
});

test('duration settings accept zero-minute phases and reject invalid or all-zero schedules', () => {
  const event = { sender: h.mainWindow.webContents };
  const settings = h.main.__test.settings;
  settings.set('debugTimer', false);

  h.handlers['settings:set'](event, 'standDurationMinutes', 0);
  assert.equal(settings.get('standDurationMinutes'), 0);
  h.handlers['settings:set'](event, 'sitDurationMinutes', 0);
  assert.equal(settings.get('sitDurationMinutes'), 0);

  assert.throws(
    () => h.handlers['settings:set'](event, 'moveDurationMinutes', 0),
    /At least one duration must be greater than 0/
  );
  assert.equal(settings.get('moveDurationMinutes'), 2);
  assert.throws(
    () => h.handlers['settings:set'](event, 'moveDurationMinutes', -1),
    /expected an integer from 0 to 240/
  );
  assert.throws(
    () => h.handlers['settings:set'](event, 'moveDurationMinutes', 241),
    /expected an integer from 0 to 240/
  );
});

test('zero-duration phases are skipped and reminder copy follows the enabled destination', () => {
  const settings = h.main.__test.settings;
  settings.set('debugTimer', false);
  settings.set('sitDurationMinutes', 20);
  settings.set('standDurationMinutes', 0);
  settings.set('moveDurationMinutes', 2);

  h.main.__test.functions.triggerTransition('sit');
  let pending = h.main.__test.timerState.pendingTransition;
  assert.equal(pending.to, 'move');
  assert.equal(h.main.__test.functions.buildTransitionCopy('sit', false).body, 'Stretch or walk for 2 min.');
  assert.equal(h.main.__test.functions.confirmTransition(pending.id, { trusted: true }), true);
  assert.equal(h.main.__test.timerState.activePhase, 'move');
  assert.equal(h.main.__test.timerState.secondsRemaining, 2 * 60);

  h.main.__test.functions.triggerTransition('move');
  pending = h.main.__test.timerState.pendingTransition;
  assert.equal(pending.to, 'sit');
  assert.equal(h.main.__test.functions.buildTransitionCopy('move', false).body, 'Are you sitting down?');

  // Disabling sit while a move -> sit prompt is pending must re-target the
  // prompt to the only remaining enabled phase.
  const event = { sender: h.mainWindow.webContents };
  h.handlers['settings:set'](event, 'sitDurationMinutes', 0);
  pending = h.main.__test.timerState.pendingTransition;
  assert.equal(pending.to, 'move');
  assert.equal(h.main.__test.functions.buildTransitionCopy('move', false).body, 'Stretch or walk for 2 min.');
});

test('popup Skip advances the pending transition when the transition id matches', async () => {
  const settings = h.main.__test.settings;
  settings.set('floatingPopup', true);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();

  const popup = h.popupWindows()[0];
  const pendingId = h.main.__test.timerState.pendingTransition.id;
  assert.ok(popup);
  const snapshot = h.handlers['timer:skip']({ sender: popup.webContents }, pendingId);
  assert.equal(snapshot.pendingTransition, null);
  assert.equal(snapshot.activePhase, 'stand');
  assert.equal(snapshot.isRunning, true);
});

test('play while pending confirms the pending action and starts the next countdown', () => {
  const settings = h.main.__test.settings;
  settings.set('debugTimer', false);
  settings.set('sitDurationMinutes', 45);
  settings.set('standDurationMinutes', 8);
  settings.set('moveDurationMinutes', 2);

  // Move finished -> widget shows SIT NOW. Clicking play/ring starts the
  // configured 45-minute sit countdown immediately.
  h.main.__test.functions.triggerTransition('move');
  assert.equal(h.main.__test.timerState.pendingTransition.to, 'sit');
  const sit = h.handlers['timer:playPause']();
  assert.equal(sit.pendingTransition, null);
  assert.equal(sit.activePhase, 'sit');
  assert.equal(sit.isRunning, true);
  assert.equal(sit.secondsRemaining, 45 * 60);
  assert.equal(sit.phaseDurationSeconds, 45 * 60);

  // Sit finished -> widget shows STAND NOW. Clicking play/ring starts stand.
  h.main.__test.functions.triggerTransition('sit');
  assert.equal(h.main.__test.timerState.pendingTransition.to, 'stand');
  h.main.__test.functions.togglePlayPause();
  assert.equal(h.main.__test.timerState.pendingTransition, null);
  assert.equal(h.main.__test.timerState.activePhase, 'stand');
  assert.equal(h.main.__test.timerState.isRunning, true);
  assert.equal(h.main.__test.timerState.secondsRemaining, 8 * 60);
});

test('popup notifications off suppresses every popup channel but keeps the pending action', async () => {
  const settings = h.main.__test.settings;
  settings.set('popupNotifications', false);
  settings.set('floatingPopup', true);
  settings.set('miniMode', true);
  h.main.__test.isWindowVisible = true;
  h.main.__test.functions.triggerTransition('move');
  await h.flush();

  const pending = h.main.__test.timerState.pendingTransition;
  assert.ok(pending);
  assert.equal(pending.to, 'sit');
  assert.equal(h.main.__test.functions.buildSnapshot().pendingPrompt, null);
  assert.equal(pending.followUpAt, null);
  assert.equal(h.popupWindows().length, 0);
  assert.equal(h.NotificationMock.instances.length, 0);
  assert.equal(h.sent.some((entry) => entry.channel === 'phase:transition'), false);
  // Notification sound is independent: one chime still plays when enabled.
  assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);

  // With Notification sound off, reminders are fully silent, yet the pending
  // action remains so the widget/tray can still advance it.
  settings.set('audioChimes', false);
  h.main.__test.functions.presentPendingReminder('follow-up');
  await h.flush();
  assert.equal(h.sent.filter((entry) => entry.channel === 'system:playSound').length, 1);
  assert.equal(h.NotificationMock.instances.length, 0);
  assert.ok(h.main.__test.timerState.pendingTransition);
});

test('turning popup notifications off while pending clears follow-ups; re-enabling re-presents', async () => {
  const event = { sender: h.mainWindow.webContents };
  h.main.__test.settings.set('floatingPopup', true);
  assert.equal(h.main.__test.settings.get('popupNotifications'), true);
  h.main.__test.functions.triggerTransition('sit');
  await h.flush();
  const pending = h.main.__test.timerState.pendingTransition;
  assert.ok(pending.followUpAt > Date.now());
  assert.equal(h.popupWindows().length, 1);

  assert.throws(
    () => h.handlers['settings:set'](event, 'popupNotifications', 'off'),
    /must be a boolean/
  );
  const updated = h.handlers['settings:set'](event, 'popupNotifications', false);
  assert.equal(updated.popupNotifications, false);
  assert.equal(pending.followUpAt, null);
  assert.equal(h.popupWindows().length, 0);
  assert.equal(h.main.__test.functions.buildSnapshot().pendingPrompt, null);
  assert.ok(h.main.__test.timerState.pendingTransition);

  const countBefore = pending.presentationCount;
  h.handlers['settings:set'](event, 'popupNotifications', true);
  await h.flush();
  assert.ok(pending.presentationCount > countBefore);
  assert.ok(pending.followUpAt > Date.now());
  assert.equal(h.popupWindows().length, 1);
});

test('miniShape setting validates and resizes the mini window between box and circle (v0.4.6)', () => {
  const event = { sender: h.mainWindow.webContents };
  assert.equal(h.main.__test.settings.get('miniShape'), 'box');
  assert.throws(
    () => h.handlers['settings:set'](event, 'miniShape', 'triangle'),
    /miniShape must be box or circle/
  );
  assert.throws(
    () => h.handlers['settings:set'](event, 'miniShape', true),
    /miniShape must be box or circle/
  );

  const enter = h.handlers['window:setMiniMode'](event, true);
  assert.deepEqual(enter, { ok: true, mini: true, shape: 'box' });
  assert.deepEqual(h.mainWindow.size, { w: 120, h: 100 });

  const toCircle = h.handlers['settings:set'](event, 'miniShape', 'circle');
  assert.equal(toCircle.miniShape, 'circle');
  assert.deepEqual(h.mainWindow.size, { w: 96, h: 96 });

  const toBox = h.handlers['settings:set'](event, 'miniShape', 'box');
  assert.equal(toBox.miniShape, 'box');
  assert.deepEqual(h.mainWindow.size, { w: 120, h: 100 });

  h.handlers['settings:set'](event, 'miniShape', 'circle');
  const leave = h.handlers['window:setMiniMode'](event, false);
  assert.equal(leave.shape, 'circle');
  assert.deepEqual(h.mainWindow.size, { w: 380, h: 540 });
});

test('circle mode drag moves the window by the screen-cursor delta; box mode refuses drag start (v0.4.6)', () => {
  const event = { sender: h.mainWindow.webContents };

  // Box mode: drag gestures are not accepted.
  h.handlers['window:setMiniMode'](event, true);
  assert.deepEqual(h.handlers['window:dragStart'](event), { ok: false });
  assert.deepEqual(h.handlers['window:dragMove'](event), { ok: false });

  // Circle mode: start from window (0,0), cursor at (500,500).
  h.handlers['window:setMiniMode'](event, false);
  h.handlers['settings:set'](event, 'miniShape', 'circle');
  h.handlers['window:setMiniMode'](event, true);
  assert.deepEqual(h.mainWindow.size, { w: 96, h: 96 });
  h.cursor.x = 500; h.cursor.y = 500;
  assert.deepEqual(h.handlers['window:dragStart'](event), { ok: true });

  // Move cursor by (+40, +20): window follows by the same delta.
  h.cursor.x = 540; h.cursor.y = 520;
  assert.deepEqual(h.handlers['window:dragMove'](event), { ok: true, x: 40, y: 20 });
  assert.deepEqual(h.mainWindow.position, { x: 40, y: 20 });

  // Deltas are always measured from the drag origin (not incremental), so a
  // cursor that wanders back left lands at a negative offset from home.
  h.cursor.x = 490; h.cursor.y = 470;
  assert.deepEqual(h.handlers['window:dragMove'](event), { ok: true, x: -10, y: -30 });
  assert.deepEqual(h.mainWindow.position, { x: -10, y: -30 });

  assert.deepEqual(h.handlers['window:dragEnd'](event), { ok: true });
  assert.deepEqual(h.handlers['window:dragMove'](event), { ok: false });

  // Leaving circle mode cancels any in-flight drag origin.
  h.cursor.x = 500; h.cursor.y = 500;
  h.handlers['window:dragStart'](event);
  h.handlers['settings:set'](event, 'miniShape', 'box');
  assert.deepEqual(h.handlers['window:dragMove'](event), { ok: false });
});
