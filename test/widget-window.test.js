'use strict';

const { before, beforeEach, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/main-harness');

let h;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

before(async () => {
  h = await createHarness();
});

beforeEach(() => {
  h.resetState();
  h.handlers['window:setMiniMode']({}, false);
  h.main.__test.settings.set('pinMiniOnTop', true);
  h.mainWindow.minimized = false;
  h.mainWindow.visible = true;
  h.mainWindow.minimizeCalls = 0;
  h.mainWindow.restoreCalls = 0;
  h.mainWindow.showInactiveCalls = 0;
  h.mainWindow.alwaysOnTopCalls.length = 0;
});

after(() => {
  h.cleanup();
});

test('pinned mini mode uses widget window traits and restores size correctly', () => {
  const enter = h.handlers['window:setMiniMode']({}, true);
  assert.equal(enter.mini, true);
  assert.deepEqual(h.mainWindow.size, { w: 120, h: 100 });
  assert.equal(h.mainWindow.skipTaskbar, true);
  assert.equal(h.mainWindow.alwaysOnTop, true);
  assert.equal(h.mainWindow.alwaysOnTopLevel, 'floating');

  const leave = h.handlers['window:setMiniMode']({}, false);
  assert.equal(leave.mini, false);
  assert.deepEqual(h.mainWindow.size, { w: 380, h: 540 });
  assert.equal(h.mainWindow.skipTaskbar, false);
  assert.equal(h.mainWindow.alwaysOnTop, false);
});

test('system Minimize All restores a pinned mini widget', async () => {
  h.handlers['window:setMiniMode']({}, true);
  h.mainWindow.minimize();

  assert.equal(h.mainWindow.minimized, true);
  assert.equal(h.main.__test.isWindowVisible, false);

  await wait(140);
  assert.equal(h.mainWindow.minimized, false);
  assert.equal(h.mainWindow.visible, true);
  assert.equal(h.mainWindow.restoreCalls, 1);
  assert.equal(h.mainWindow.showInactiveCalls, 1);
  assert.equal(h.mainWindow.skipTaskbar, true);
  assert.equal(h.mainWindow.alwaysOnTop, true);
});

test("the widget's own minimize button still minimizes and stays minimized", async () => {
  h.handlers['window:setMiniMode']({}, true);
  h.handlers['window:minimize']();

  assert.equal(h.mainWindow.minimized, true);
  await wait(140);
  assert.equal(h.mainWindow.minimized, true);
  assert.equal(h.mainWindow.restoreCalls, 0);
});

test('an unpinned mini window keeps normal taskbar behavior and may minimize', async () => {
  h.main.__test.settings.set('pinMiniOnTop', false);
  h.handlers['window:setMiniMode']({}, true);
  assert.equal(h.mainWindow.skipTaskbar, false);
  assert.equal(h.mainWindow.alwaysOnTop, false);

  h.mainWindow.minimize();
  await wait(140);
  assert.equal(h.mainWindow.minimized, true);
  assert.equal(h.mainWindow.restoreCalls, 0);
});

test('mini pending markup keeps mini geometry and exposes a compact action cue', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(
    html,
    /html\.is-mini-mode \.card\.is-popover-open \.ring-wrap\s*\{[^}]*width:\s*82px;[^}]*height:\s*82px;/s
  );
  assert.match(
    html,
    /html\.is-mini-mode \.card\.is-popover-open \.time-text\s*\{[^}]*font-size:\s*23px;/s
  );
  assert.match(html, /html\.is-mini-mode\.is-action-needed \.card \.time-text\s*\{/);
  assert.match(html, /t\('status\.actionNow'\)/);
});

test('mini pending display names the destination phase and shakes only when motion is allowed', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // While a transition is pending, the mini widget shows the phase the user
  // is switching to (Move -> Sit Now, Sit -> Stand Now, Stand -> Move Now).
  assert.match(
    html,
    /function getDisplayPhase\(state\) \{[\s\S]*?state\.pendingTransition\.to[\s\S]*?return state \? state\.activePhase : null;/
  );
  assert.match(html, /syncDisplayPhase\(state, \{ immediate: mini && !!state\.pendingTransition \}\)/);
  // Completion feedback is a transform-only shake gated behind
  // prefers-reduced-motion: no-preference, with a JS guard for reduced motion.
  assert.match(html, /@keyframes mini-action-shake/);
  assert.match(
    html,
    /@media \(prefers-reduced-motion: no-preference\) \{\s*html\.is-mini-mode \.card\.is-mini-shaking \{\s*animation: mini-action-shake/
  );
  assert.match(html, /function triggerMiniShake\(\) \{[\s\S]*?prefers-reduced-motion: reduce[\s\S]*?is-mini-shaking/);
});

test('notification sound toggle documents that off means silent pop-ups', () => {
  const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'en.json'), 'utf8'));
  assert.equal(en.settings.audioChimes.label, 'Notification sound');
  assert.match(en.settings.audioChimes.desc, /silent pop-ups/i);
});

test('mini quick settings expose sound, chime picker, and pop-ups in the widget', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of [
    'mini-btn-settings',
    'mini-quick',
    'mini-toggle-chimes',
    'mini-select-sound',
    'mini-toggle-popup-notifications',
    'toggle-popup-notifications',
    'row-popup-notifications',
  ]) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  // Five dots at 18px with 1px gap and 2px padding fit the 100px window.
  assert.match(html, /\.mini-dot\s*\{[^}]*width:\s*18px;[^}]*height:\s*18px;/s);
  assert.match(html, /\.mini-dots\s*\{[^}]*gap:\s*1px;/s);
  assert.match(html, /html\.is-mini-mode \.mini-quick:not\(\[hidden\]\)\s*\{\s*display:\s*flex;/);
  // Mini and full Settings controls mirror each other.
  assert.match(html, /bindToggle\(els\.miniToggleChimes,\s*'audioChimes'/);
  assert.match(html, /bindToggle\(els\.miniTogglePopupNotifications,\s*'popupNotifications'/);
});

test('box mini card paints its own rounded gradient with no shell sliver at the corners (v0.4.6)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // The app shell behind the card must stop painting its full-mode gradient:
  // its 20px radius used to peek out behind the 14px card as four dark
  // corner triangles. The shell is fully transparent now.
  assert.match(
    html,
    /html\.is-mini-mode \.app\s*\{[^}]*background:\s*transparent;[^}]*border-radius:\s*0;/s
  );
  // Box card paints the theme gradient itself, with the same 14px radius the
  // corners are cut to, so nothing can show behind the rounded corners.
  assert.match(
    html,
    /html\.is-mini-mode \.card\s*\{[^}]*border-radius:\s*14px;[^}]*background:\s*radial-gradient\(120% 80% at 20% 0%, var\(--bg-grad-1\)[^}]*border:\s*1px solid var\(--card-border\);[^}]*box-shadow:\s*var\(--card-shadow\)/s
  );
  // Light box stays an opaque white card.
  assert.match(
    html,
    /html\.is-mini-mode\[data-theme="light"\] \.card\s*\{[^}]*background:\s*#ffffff;/s
  );
  // Full-mode card still uses the glass tokens.
  assert.match(html, /\n\s*\.card \{\s*background:\s*var\(--card-fill\);\s*border:\s*1px solid var\(--card-border\);/);
  // Box ring keeps the v0.4.4 treatment over the opaque card.
  assert.match(html, /html\.is-mini-mode \.ring-track\s*\{\s*fill:\s*rgba\(0, 0, 0, 0\.26\);\s*stroke:\s*rgba\(255, 255, 255, 0\.14\);/);
  assert.match(html, /html\.is-mini-mode\[data-theme="light"\] \.ring-track\s*\{\s*fill:\s*rgba\(20, 22, 40, 0\.04\);\s*stroke:\s*rgba\(20, 22, 40, 0\.18\);/);
});

test('circle mini shape is a bare disc with hover-revealed controls and drag affordances (v0.4.6)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /<html lang="en" data-theme="dark" data-mini-shape="box">/);
  // Circle window/layout is 96x96 (v0.4.7) and the card paints nothing.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.app\s*\{\s*width:\s*96px;\s*height:\s*96px;/);
  assert.match(
    html,
    /html\.is-mini-mode\[data-mini-shape="circle"\] \.card,\s*html\.is-mini-mode\[data-mini-shape="circle"\]\[data-theme="light"\] \.card\s*\{[^}]*border-radius:\s*50%;[^}]*background:\s*transparent;[^}]*border:\s*none;[^}]*box-shadow:\s*none;/s
  );
  // The disc itself must be readable over any wallpaper.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.ring-track\s*\{\s*fill:\s*rgba\(12, 16, 30, 0\.90\);\s*stroke:\s*rgba\(255, 255, 255, 0\.28\);/);
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\]\[data-theme="light"\] \.ring-track\s*\{\s*fill:\s*rgba\(255, 255, 255, 0\.94\);/);
  // Hover-revealed pill: hidden and non-clickable until hover/focus.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.mini-dots\s*\{[^}]*opacity:\s*0;[^}]*pointer-events:\s*none !important;/s);
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.app:hover \.mini-dots,\s*html\.is-mini-mode\[data-mini-shape="circle"\] \.app:focus-within \.mini-dots\s*\{\s*opacity:\s*1;\s*pointer-events:\s*auto !important;/);
  // Exactly the four window controls are offered in circle mode.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] #mini-btn-settings \{ display: none; \}/);
  for (const id of ['mini-btn-expand', 'mini-btn-reset', 'mini-btn-minimize', 'mini-btn-close']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  // Whole-disc drag: pointer handlers + main-process cursor-delta IPC.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.ring-wrap\s*\{[^}]*width:\s*88px;\s*height:\s*88px;[^}]*cursor:\s*grab;[^}]*touch-action:\s*none;/s);
  assert.match(html, /els\.ringWrap\.addEventListener\('pointerdown'/);
  assert.match(html, /window\.api\.startWindowDrag\(\)/);
  assert.match(html, /window\.api\.moveWindowDrag\(\)/);
  assert.match(html, /window\.api\.endWindowDrag\(\)/);
  // A gesture that moved the window must not also toggle play/pause; the
  // suppress flag is consumed by the click handler and reset on next down.
  assert.match(html, /if \(miniDragSuppressClick\) \{ miniDragSuppressClick = false; return; \}/);
  assert.match(html, /\/\/ A fresh gesture is never a leftover click from the last drag\.\s*miniDragSuppressClick = false;/);
  // Full Settings has a Box / Circle choice wired to the miniShape setting.
  assert.ok(html.includes('id="row-mini-shape"'));
  assert.match(html, /data-mini-shape-opt="box"[^>]*aria-checked="true"/);
  assert.match(html, /data-mini-shape-opt="circle"[^>]*aria-checked="false"/);
  assert.match(html, /function applyMiniShape\(shape\)/);
  assert.match(html, /window\.api\.setSetting\('miniShape', next\)/);
  assert.match(html, /applyMiniShape\(settings\.miniShape === 'circle' \? 'circle' : 'box'\)/);
});

test('compact mini widget (v0.4.7): smaller box and circle with larger, denser typography', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // Box is 120x100 with an 82px ring; Circle is 96x96 with an 88px disc.
  assert.match(html, /html\.is-mini-mode \.app\s*\{\s*width:\s*120px;\s*height:\s*100px;/);
  assert.match(html, /html\.is-mini-mode \.ring-wrap\s*\{[^}]*left:\s*5px;[^}]*width:\s*82px;\s*height:\s*82px;/s);
  // Phase label is no longer a tiny 8px caption.
  assert.match(html, /html\.is-mini-mode \.phase-label\s*\{\s*font-size:\s*10px;\s*font-weight:\s*700;\s*letter-spacing:\s*1\.2px;\s*line-height:\s*1;/);
  assert.match(html, /html\.is-mini-mode \.time-text\s*\{\s*font-size:\s*23px;/);
  // Circle gets a slightly larger step: 11px label, 25px countdown.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.phase-label,\s*html\.is-mini-mode\[data-mini-shape="circle"\] \.card\.is-popover-open \.phase-label\s*\{\s*font-size:\s*11px;/);
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.time-text,\s*html\.is-mini-mode\[data-mini-shape="circle"\] \.card\.is-popover-open \.time-text\s*\{\s*font-size:\s*25px;/);
  // Pending action cue (NOW / AHORA / ...) is 17px in box, 18px in circle.
  assert.match(html, /html\.is-mini-mode\.is-action-needed \.card \.time-text\s*\{\s*font-size:\s*17px;/);
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\]\.is-action-needed \.card \.time-text\s*\{\s*font-size:\s*18px;/);
  // Ring geometry no longer has a size step-down when a reminder is pending.
  assert.doesNotMatch(html, /\.is-action-needed \.card \.time-text\s*\{[^}]*font-size:\s*15px;/);
  // Box-only helper surfaces were resized with the 120x100 window.
  assert.match(html, /html\.is-mini-mode \.mini-drag-pad\s*\{[^}]*width:\s*90px;[^}]*height:\s*9px;/s);
  assert.match(html, /\.mini-quick\s*\{[^}]*left:\s*3px;[^}]*top:\s*3px;[^}]*width:\s*92px;[^}]*height:\s*94px;/s);
  // Long es/pt labels drop tracking so they stay inside the ring.
  assert.match(html, /html\.is-mini-mode\[lang="es"\] \.phase-label,\s*html\.is-mini-mode\[lang="pt"\] \.phase-label,\s*html\.is-mini-mode\[lang="es"\] \.card\.is-popover-open \.phase-label,\s*html\.is-mini-mode\[lang="pt"\] \.card\.is-popover-open \.phase-label\s*\{\s*letter-spacing:\s*0;/);
  // Circle hover lifts the text block 5px while the control pill is visible.
  assert.match(html, /html\.is-mini-mode\[data-mini-shape="circle"\] \.app:hover \.ring-center,\s*html\.is-mini-mode\[data-mini-shape="circle"\] \.app:focus-within \.ring-center\s*\{\s*transform:\s*translateY\(-5px\);/);
});
