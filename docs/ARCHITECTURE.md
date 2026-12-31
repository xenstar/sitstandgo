# Architecture

This document describes how SitStandGo is wired together at the process, module, and IPC level.

## Process model

SitStandGo is a standard multi-process Electron app: one **Main** process and one or more **Renderer** windows.

```
┌──────────────────────────────── Main process ────────────────────────────────┐
│                                                                          │
│  main.js  (CommonJS)                                                       │
│  ├── 20-8-2 state machine                                                 │
│  ├── Drift-free timer + persisted/restorable session state                │
│  ├── Pending reminders, configurable follow-ups, delivery fallbacks       │
│  ├── System tray, native toasts, floating-popup BrowserWindow             │
│  ├── Sound ownership and powerMonitor suspend/resume hooks                │
│  ├── IPC handlers (timer:*, settings:*, window:*, app:*, system:*)        │
│  └── SettingsStore (settings-store.js, ~87 lines, hand-rolled JSON)       │
│                                                                          │
│   assets/                                                                │
│  ├── tray-icon.png  (32×32)                                                │
│  ├── app.ico, app.png  (generated, no Pillow)                             │
│  └── sounds/*.mp3  (12 TickTick chimes: africa, beep, blocks, chimes,     │
│                      crystal, harp, ladder, lattice, leap, matrix,       │
│                      music_box, pulse)                                    │
│                                                                          │
│   preload.js  (≈140 lines) — contextBridge surface (window.api.*)         │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                          ▲                                       │
                IPC      │                                       │ IPC
              (invoke)   │                                       │ (events)
                          ▼                                       ▼
┌─────────── Renderer 1 (the main window) ──────────┐    ┌─ Renderer 2 (popup) ─┐
│  index.html  (~2700 lines, vanilla HTML/CSS/JS)   │    │  popup.html          │
│  • Custom in-window title bar (frameless)        │    │  • 340×180 frameless│
│  • SVG progress ring (232×232 full / 88×88 mini)│    │  • Action-only UI    │
│  • 5 mini-mode dot buttons (20×20)              │    │  • Calls back via    │
│  • 9 health quotes (italic, low contrast)        │    │    window.api.snooze │
│  • Health quote fade-in animation               │    │    / confirm / skip │
│  • Settings panel overlay                       │    │                      │
│  • Transition popover + repeat settings         │    │                      │
└──────────────────────────────────────────────────┘    └──────────────────────┘
```

There is exactly **one main `BrowserWindow`** that toggles between full mode (380×540) and mini mode (Box 120×100, Circle 96×96; since v0.4.7). The popup is a separate, persistent `BrowserWindow` that is `show()`-ed and `hide()`-n on demand.

---

## Module map

### `main.js` — Main process

| Section | Lines (approx.) | What it does |
|---|---|---|
| Constants & state | 1–65 | `PHASES = ['sit','stand','move']`, `DEFAULT_DURATIONS = {sit:1200, stand:480, move:120}` (seconds), `DEBUG_DURATIONS = {sit:20, stand:8, move:2}`, `timerState`, `lastTransitionId`, `targetEpochTime` |
| Snapshot & broadcast | 70–100 | `buildSnapshot()` reads `timerState`; `broadcast()` sends `timer:tick` and `phase:transition` events |
| Tick engine | 102–135 | `startTick` / `stopTick` / `tick` — every 1 s, drift-corrects against `targetEpochTime` |
| Phase transitions | 165–360 | `triggerTransition`, `advancePhase`, `confirmTransition`, `snoozeTimer`, `skipPhase`, `resetPhase`, `logConfirmation`, transition copy (`buildTransitionCopy`) |
| Phase copy | transition helpers | Initial reminders instruct the next phase; unanswered follow-ups ask whether the user has already changed behavior, such as "Hey, are you standing?" |
| Cycle persistence | settings/rollover helpers | Local-calendar daily counter, checked on launch, increments, tick, and a timer scheduled for local midnight |
| Session persistence | timer helpers | `serializeTimerSession()`, `persistTimerSession()`, and `restoreTimerSession()` persist `timerSession` across restarts and updates |
| Pending + follow-ups | reminder policy/main | One authoritative pending transition; dismissal keeps it pending and schedules the configured follow-up through `lib/reminder-policy.js` |
| Sound + delivery | delivery helpers | Main owns the one configured chime per presentation; native notifications are silent; unsupported/failing channels fall back to popup, main window, or tray-accessible state |
| Tray menu | 870–925 | `tray = new Tray(iconPath)`, `buildTrayMenu()`, click-to-toggle, right-click → menu |
| Windows | 940–1020 | `createWindow()` — `frame: false, transparent: true, backgroundColor: '#00000000'`; sizes to 120×100 (Box mini), 96×96 (Circle mini) or 380×540 (full); `mainWindow.on('close', ...)` intercepts close and hides unless `appIsQuitting` |
| Window:mini-mode resize | 750–775 | `window:setMiniMode` IPC handler — `setResizable(true) → setMinimumSize → setSize → setResizable(false)` |
| Window:minimize | 780 | `window:minimize` IPC handler — `mainWindow.minimize()` |
| IPC surface (registered) | 640–735 | All `ipcMain.handle('...', ...)` channels (see IPC reference below) |
| SettingsStore init | startup | `settings = new SettingsStore(...)`, day reconciliation, and timer-session restoration |
| `app.on('second-instance')` | 855 | Single-instance lock — focus existing window instead of launching new one |

### `preload.js` — Context bridge surface

Exposes a single `window.api` object to renderers. 137 lines. The complete surface:

```
window.api = {
  getAllSettings(), getSettings(key), setSetting(key, value),
  onSettingChanged(cb),
  playPause(), skip(transitionId?), reset(), getTimerState(),
  confirm(transitionId), snooze(seconds, transitionId), dismissTransition(transitionId),
  onTimerTick(cb), onTransition(cb),
  playSystemSound(), resolveSound(name), onPlaySound(cb),
  getAppVersion(), openExternal(url), quit(),
  checkForUpdates(), getUpdateStatus(), onUpdateProgress(cb),
  setMiniMode(on), setAlwaysOnTop(on), minimize(),
  showPopup(payload), closePopup(),
}
```

All calls are `ipcRenderer.invoke(...)` (request/response) except `on*` callbacks (one-way events from main).

### `settings-store.js` — Hand-rolled JSON persistence

- Constructor reads `%APPDATA%\SitStandGo\settings.json`, strips any UTF-8 BOM, merges saved keys over `DEFAULTS`, and re-saves if any key is missing.
- `get(key)`, `set(key, value)`, `getAll()` are the only public methods.
- Hand-rolled (~87 lines, zero deps) specifically to avoid pulling in `electron-store` or `conf`.

### `index.html` — Main renderer

A single HTML file with inline CSS and JS. Key sections, top to bottom:

- `<head>` — design tokens (`--phase-sit`, `--phase-stand`, `--phase-move`, `--card-fill`, etc.) and the entire stylesheet (~900 lines of CSS).
- `<header class="topbar">` — custom in-window title bar: brand mark, four icon buttons (mini/settings/hide/close), drag region.
- `<main class="stage">`:
  - `<section class="card">` — the hero glass card containing:
    - `<div class="hero">` — `<svg class="ring-svg">` (232×232 full mode / 82×82 Box mini / 88×88 Circle mini; 8 px mini arc, bolder dark-disc mini treatment), phase label `<div id="phase-label">` (10 px Box / 11 px Circle), time text `<div id="time-text">` (23 px Box / 25 px Circle; 17/18 px next-action cue), pause badge.
    - `<div class="controls">` — Reset / Play-Pause / Skip pills.
    - `<div class="cycles">` — "Cycles today: N" counter.
    - `<div id="transition-popover" hidden>` — modal overlay with confirm / snooze / skip buttons (auto-hidden by CSS via `[hidden] { display: none !important }`).
    - `<div class="health-quote">` — italic rotating reminder (12.5px, low contrast, animated fade-in).
  - `<section class="settings" hidden>` — full settings panel.
- `<div class="mini-dots">` — five `18×18` icon-only dot buttons positioned absolute on the right side of the mini window (expand / settings / reset / minimize / close). `#mini-btn-settings` toggles `#mini-quick`, a compact overlay over the ring area with the Notification sound switch, chime picker, and Pop-ups switch. In Circle shape the gear is hidden and the remaining four dots become a bottom pill revealed on hover/focus.
- Mini shape (`html[data-mini-shape]`, persisted as `miniShape: 'box' | 'circle'`, Box default): in **Box** shape (window 120×100) the `.app` shell is transparent and the `.card` paints the theme gradient itself at a 14px radius (dark gradient, or opaque white in light theme), so no shell gradient can peek out behind the corners. In **Circle** shape (window 96×96) the card paints nothing; the ring's strongly translucent track disc (dark `rgba(12, 16, 30, 0.90)` / light `rgba(255, 255, 255, 0.94)`) is the whole widget.
- Circle drag-to-move: pointer events on `.ring-wrap` call `window.api.startWindowDrag()` / `moveWindowDrag()` / `endWindowDrag()`. Main records the screen cursor and window bounds at drag start and moves the window by the cursor delta. Pointer capture, a 4px movement threshold, and click suppression keep plain clicks (play/pause) separate from drags.
- `<footer class="footer">` — version chip, Support link (Kofi), Quit link.
- Inline `<script>` — ~1100 lines of vanilla JS:
  - `init()` — settings hydrate, IPC subscriptions, version display, first health quote.
  - `applyMiniMode(on)` / `applyPhaseColor(phase)` / `applyRunningState(running)` — DOM-class toggles.
  - `updateTimerUI(state)` — every-tick render of ring offset, time text, play/pause icon.
  - All `#btn-*` click handlers wired to `window.api.*` calls.
  - `HEALTH_QUOTES` array (9 entries) + `pickRandomQuote()` + `showRandomQuote()`.

### `popup.html` — Floating transition popup

- A standalone HTML page loaded into a separate frameless `BrowserWindow` (340×180).
- Centered on the active work area (`screen.getDisplayMatching(rect).workArea`).
- Renders the same transition copy as the in-app popover.
- Confirm / Snooze / Skip buttons call back via `window.api.confirm` / `snooze` / `skip` and then close themselves via `closePopup()`.

---

## IPC contract

All IPC channels are documented below. Channels marked `(event)` are one-way pushes from main → renderer. Channels marked `(invoke)` are request/response.

### Settings

| Channel | Direction | Payload | Returns | Notes |
|---|---|---|---|---|
| `settings:getAll` | invoke | — | full settings object | Used by renderer at startup |
| `settings:get` | invoke | `key` | value or `undefined` | |
| `settings:set` | invoke | `key, value` | updated full settings | Persists immediately |

### Timer

| Channel | Direction | Payload | Returns | Notes |
|---|---|---|---|---|
| `timer:getState` | invoke | — | snapshot | Bootstrap for renderer |
| `timer:playPause` | invoke | — | snapshot | Toggles `isRunning` |
| `timer:skip` | invoke | `transitionId?` | snapshot | Skips to next phase |
| `timer:reset` | invoke | — | snapshot | Resets current phase |
| `timer:confirm` | invoke | `transitionId` | `{ ok, snapshot }` | `ok = false` → stale-ID no-op |
| `timer:snooze` | invoke | `seconds, transitionId` | `{ ok, snapshot }` | `ok = false` → stale-ID no-op |
| `timer:dismissTransition` | invoke | `transitionId` | `{ ok, snoozed }` | Hides the visible reminder without resolving it; schedules the next follow-up if repeats are enabled |
| `timer:tick` | event | snapshot | — | 1 Hz while running |
| `phase:transition` | event | snapshot + copy payload | — | Triggers popover/toast/popup |

### Window

| Channel | Direction | Payload | Returns | Notes |
|---|---|---|---|---|
| `window:setMiniMode` | invoke | `on: boolean` | `{ ok, mini }` | Resizes via `setResizable(true) → setMinimumSize → setSize → setResizable(false)` |
| `window:setAlwaysOnTop` | invoke | `on: boolean` | `boolean` | Idempotent |
| `window:minimize` | invoke | — | `{ ok }` | `mainWindow.minimize()` |
| `window:dragStart` | invoke | — | `{ ok }` | Circle mini shape only; records cursor point + window bounds |
| `window:dragMove` | invoke | — | `{ ok, x, y }` | Moves the window by the screen-cursor delta from the drag start |
| `window:dragEnd` | invoke | — | `{ ok }` | Clears the drag origin |

### App

| Channel | Direction | Payload | Returns | Notes |
|---|---|---|---|---|
| `app:getVersion` | invoke | — | `string` | Sourced from `package.json` |
| `app:openExternal` | invoke | `url` | `{ ok }` | Validates `http://` and `https://` only |
| `app:quit` | invoke | — | `{ ok }` | Sets `appIsQuitting = true`, then `app.quit()` |

### Sound

| Channel | Direction | Payload | Returns | Notes |
|---|---|---|---|---|
| `system:playSound` | invoke | `{ soundName? }` | `{ ok }` | Explicit manual/system sound request. Automatic reminder presentations are played directly by the main process, not duplicated by renderers. |
| `system:resolveSound` | invoke | `name` | `string` (absolute path of `/assets/sounds/<name>.mp3`) | Used to gate bad names |

### Popup

| Channel | Direction | Payload | Returns |
|---|---|---|---|
| `popup:show` | invoke | transition payload | `{ ok }` |
| `popup:close` | invoke | — | `{ ok }` |

---

## Timer state machine

```
                    ┌────────┐
                    │   IDLE │ (cold start; isRunning=false)
                    └────────┘
                         │
                    playPause()
                         ▼
   ┌────────────────────────────────────────────────────┐
   │  running, secondsRemaining = phaseDuration(phase)   │
   │  targetEpochTime = Date.now() + secondsRemaining*1000│
   └────────────────────────────────────────────────────┘
                         │
                         ▼  every 1s: tick()
   ┌────────────────────── tick ─────────────────────────┐
   │  if secondsRemaining <= 0 → triggerTransition(prev)│
   │  else     broadcast snapshot (timer:tick event)    │
   └────────────────────────────────────────────────────┘
                         │
              tick reaches 0 (or expiry after
              powerMonitor resume re-anchor)
                         ▼
   ┌────────────────────────────────────────────────────┐
   │  triggerTransition(from):                          │
   │   1. tick stops                                    │
   │   2. isRunning = false                             │
   │   3. pendingTransition = {                          │
   │        id: ++lastTransitionId, from, to:next,       │
   │        startedAt, presentationCount, followUpAt }   │
   │   4. persist timerSession                           │
   │   5. schedule the next follow-up deadline           │
   │   6. deliver through one available channel, with    │
   │      at most one main-process chime                 │
   │   7. unsupported/failing channels fall through to  │
   │      floating popup, native toast, or main window   │
   └────────────────────────────────────────────────────┘
                         │
        action OR dismiss/close/expiry without action
              ┌──────────┴──────────┐
              ▼                     ▼
      confirm / snooze / skip    dismiss: keep pending,
      resolve or schedule        schedule next follow-up
              │                     │
              └──────────┬──────────┘
                         ▼
                presentationCount increments,
                stale-ID checks authorize actions
                         ▼
   ┌──────────────── confirm ────────────────────────────┐
   │ confirmTransition(id):                              │
   │   if id matches → advancePhase(id) →                │
   │     pendingTransition = null;                      │
   │     activePhase = pendingTransition.to;            │
   │     secondsRemaining = phaseDuration(new phase);   │
   │     isRunning = false → stopTick → playTimer()     │
   │     (timer auto-resumes in new phase)               │
   │   else → return false (stale-ID no-op)             │
   └────────────────────────────────────────────────────┘
                         │
                  ┌──────┴──────┐
                  ▼             ▼
            ┌─────────┐   ┌─────────┐
            │  sit    │   │ stand   │   (cycle order is fixed: sit → stand → move → sit)
            │  20 min │   │  8 min  │
            └─────────┘   └─────────┘
                  ▲             │
                  └──────┬──────┘
                         ▼
                   ┌─────────┐
                   │  move   │
                   │  2 min  │
                   └─────────┘
```

Each move-phase completion triggers the **same** auto-start in the next sit phase — `advancePhase` always calls `playTimer()` after setting `isRunning = false`.

### Pending reminders, stale actions, and persistence

The `transitionId` (a monotonically increasing value) makes confirm, snooze, skip, and dismiss idempotent against stale UI. Reset increments the ID without reusing it, and a newer transition gets a new ID, so an old popup action returns `ok = false` instead of advancing or clearing the wrong reminder.

Closing or dismissing an unanswered reminder leaves `pendingTransition` intact. `presentationCount` distinguishes repeated presentations while the ID stays stable, and `followUpAt` stores the next deadline. Intervals come from the phase that just ended: 5 minutes for sit, 2 minutes for stand, and 5 minutes for move by default, all configurable from 1 to 60 minutes or disabled together.

Every meaningful timer change also serializes `timerSession`. Restore prioritizes a pending reminder, consumes elapsed time for a running timer, preserves an explicitly paused timer, and reconciles an overdue running phase when the app reopens.

### Cycle counter

`totalCompletedCycles` increments on every *move-phase completion* (once per full cycle). The local-calendar day key is checked before that increment, on startup, and by a timer at local midnight. A continuously running app therefore resets the count without needing a relaunch.

---

## Window lifecycle

| Event | What happens |
|---|---|
| First launch | `createWindow()` always sizes to **full mode** (380×540), ignoring any saved `miniMode: true`. This guarantees the user can always see the full UI on cold start. The full-mode render path then triggers `applyMiniMode(false)` on the renderer so the DOM's `is-mini-mode` class matches the real window state. |
| Tray click | Toggles `mainWindow.isVisible()` — show or hide |
| Tray → Mini mode | `setSetting('miniMode', true)` + `setMiniMode(true)` IPC → window resizes to 120×100 (Box) or 96×96 (Circle); renderer adds `is-mini-mode` class. With `pinMiniOnTop`, the window uses the floating always-on-top level, skips the taskbar, and is restored after Windows Minimize All / Show Desktop. |
| Mini → Full | Click `#mini-btn-expand` in mini dots → `setSetting('miniMode', false)` + `setMiniMode(false)` IPC → window resizes back to 380×540 |
| Title-bar X (close) | `window.close()` → main intercepts `mainWindow.on('close')` and `mainWindow.hide()` (unless `appIsQuitting` is true) |
| Tray right-click → Quit | `app:quit` IPC → main sets `appIsQuitting = true` then `app.quit()` — process actually exits |
| Mini dot "close" | Same as title-bar X (hide to tray) |
| Mini dot "minimize" | `mainWindow.minimize()` with an explicit-minimize marker; the timer keeps running and the window stays minimized until restored from the tray. A system Minimize All on a pinned widget is restored automatically 80 ms later. |
| Power suspend/resume | Suspend freezes a running countdown at its remaining seconds; resume starts from that value using a fresh wake-clock target. Pending reminders are reconciled once on resume. |

The custom in-window title bar replaces the OS chrome — the `BrowserWindow` is created with `frame: false, transparent: true, backgroundColor: '#00000000'`, and the `.topbar` element is registered as a drag region via `-webkit-app-region: drag` (with each button opting out via `-webkit-app-region: no-drag`).

---

## Sleep/wake recovery

On `suspend`, a running timer's remaining seconds are frozen and the old absolute target is cleared. On `resume`, those seconds are re-anchored with `Date.now() + secondsRemaining * 1000`; the running phase therefore pauses during sleep and continues with the same time left after wake. For pending reminders, the handler clears any timer that elapsed while asleep and presents an overdue follow-up at most once, or re-schedules an unexpired follow-up for its remaining delay.

The policy helpers live in `lib/reminder-policy.js`: `freezeRemainingSeconds`, `resumeTargetEpochTime`, `restoreTimerSnapshot`, `localDayKey`, and follow-up validation.

---

## Visual model — why the renderer is mostly declarative

The renderer never holds authoritative state. Every visual element reflects:

- `document.documentElement.dataset.theme` — `dark` or `light`
- `document.documentElement.dataset.phase` — `sit` / `stand` / `move`
- `document.documentElement.dataset.running` — `true` / `false`
- `document.documentElement.classList.contains('is-mini-mode')` — mode

CSS reads these via attribute selectors:

```css
:root[data-running="true"] .time-text  { animation: timeBreathing 1500ms ease-in-out infinite; }
:root[data-running="true"] .ring-progress { animation: ringGlow 1500ms ease-in-out infinite; transform-origin: center; }
:root[data-phase="move"]  .ring-progress { stroke: var(--phase-move); }

html.is-mini-mode .topbar,
html.is-mini-mode .footer          { display: none !important; }
html.is-mini-mode .settings        { display: none !important; }
html.is-mini-mode .cycles          { display: none !important; }
html.is-mini-mode .card            { padding: 0; margin: 0; width: 100%; height: 100%; }
html.is-mini-mode .controls        { display: none !important; }
```

So the renderer is essentially a stateless function of `(theme, phase, running, isMini, settings)`. All transitions between these states are CSS-driven; JS only updates the dataset attributes.

---

## File inventory

| Path | Lines | Role |
|---|---|---|
| `package.json` | ~50 | App + electron-builder config |
| `main.js` | ~1100 | Main process |
| `preload.js` | ~140 | Context bridge |
| `settings-store.js` | ~87 | JSON persistence |
| `lib/reminder-policy.js` | policy helpers | Follow-up defaults/validation, local day key, timer/session restoration, sleep helpers |
| `test/*.test.js`, `test/helpers/*` | tests | 44 automated policy, mocked-Electron, and mini-widget checks |
| `index.html` | ~2700 | Main window (HTML + inline CSS + inline JS) |
| `popup.html` | ~430 | Floating popup window |
| `assets/sounds/*.mp3` | 12 files | Bundled chime MP3s |
| `assets/tray-icon.png`, `app.ico`, `app.png` | generated | Icons (Python stdlib; no Pillow) |
| `build/icon.ico`, `installer-header.bmp`, `installer-sidebar.bmp` | generated | electron-builder resources |
| `generate-assets.py` | ~190 | Procedural icon generator (no Pillow) |

<!-- SitStandGo · v0.4.9 -->
