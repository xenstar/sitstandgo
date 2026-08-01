# Development

This is the engineer's manual. It assumes you've read [GETTING-STARTED.md](GETTING-STARTED.md) and have a working dev install.

The codebase is intentionally small — everything you'd touch to make a change lives in **6 files**:

```
standfit/
├── main.js              ← state machine, IPC, tray, popups
├── preload.js           ← contextBridge surface
├── settings-store.js    ← JSON persistence
├── index.html           ← main window (HTML + inline CSS + inline JS)
├── popup.html           ← floating transition popup
└── generate-assets.py   ← procedural icons (no Pillow)
```

There is no router, no framework, no transpiler, no test runner, no linter, no formatter, no Storybook, no service worker. Use vanilla HTML/CSS/JS.

---

## Day-to-day workflow

### Running the app

```powershell
cd standfit
npm install      # only on first checkout
npm start        # runs `electron .`
```

`npm start` reloads the renderer on Ctrl+R / Cmd-R. The Main process (`main.js`) does **not** auto-reload — restart with `npm start` after any `main.js`, `preload.js`, or `settings-store.js` edit.

### Live debugging the renderer

`Ctrl+R` reloads the renderer. `Ctrl+Shift+I` opens DevTools (only when `enableRemoteDebugging` is set or when launched with `--remote-debugging-port=9223`).

To expose the DevTools protocol port (useful for CDP-driven agents like `agent-browser`):

```powershell
node_modules\.bin\electron.cmd . --remote-debugging-port=9223
```

Then in another shell:

```powershell
agent-browser connect 9223
```

### Building the binaries

```powershell
npm run dist:portable   # → dist\StandFit-X.Y.Z-portable.exe
npm run dist            # → dist\StandFit-X.Y.Z-x64.exe (NSIS installer)
```

Both run `electron-builder --win`. Output goes to `dist\`. The builder's `appId`, icon paths, and artifact name templates live in `package.json` under `"build"`.

### Debugging without the ring / timer

Set `debugTimer: true` in `%APPDATA%\StandFit\settings.json` (the default-merge logic in `SettingsStore._load()` keeps any other existing values). Restart StandFit. The cycle compresses to 20 s / 8 s / 2 s so you can verify every transition and popup path in under a minute.

---

## Code style

- **CommonJS only.** No ES `import`, no `type: "module"` in `package.json`. Match existing files.
- **No external runtime dependencies.** The only dep is Electron + electron-builder (dev-only). Avoid adding new npm packages without a strong reason.
- **`fs` over libraries.** We use `node:fs` directly instead of `electron-store` / `conf` because we only need ~87 lines.
- **Style:** 2-space indent, single quotes, semicolons everywhere, no trailing whitespace.
- **JavaScript:** vanilla ES2020. Avoid fancy metaprogramming — most code is straightforward loops and `classList.toggle`.
- **CSS:** vanilla, no preprocessor. CSS custom properties (`--phase-sit`) carry the design tokens; data attributes (`document.documentElement.dataset.phase`) drive state. Most "themes" and "phase colors" are just attribute selectors.

---

## Architecture quick reference

The full architecture is documented in [ARCHITECTURE.md](ARCHITECTURE.md). Skim it first.

Highlights:

- **Single main window** toggles between full (380×540) and mini (130×110) sizes via the `window:setMiniMode` IPC.
- **One separate popup window** (340×180) — frameless, hidden until a transition fires, dismissed via `popup:close` or auto-dismiss after 700 ms.
- **The Main process owns time and state.** The Renderer is pure presentation.
- **IPC is named, never positional.** All channels are documented in `ARCHITECTURE.md § IPC contract`.

---

## Adding a setting

Settings are all in one place: the `DEFAULTS` object at the top of `settings-store.js`.

1. Add the key + default to `DEFAULTS`.
2. Add a `<div class="setting-row">` in `index.html` for the UI control.
3. Wire the control's change event to `window.api.setSetting('yourKey', value)`.
4. If the setting has a runtime effect (theme, opacity, etc.), subscribe to changes:

   ```js
   window.api.onSettingChanged(({ key, value }) => {
     if (key === 'yourKey') applyYourKey(value);
   });
   ```
5. If the setting affects the **Main process** (e.g. `launchOnBoot`), add or extend an `ipcMain.handle('settings:set', ...)` watcher in `main.js`.
6. Update `[docs/CONFIGURATION.md](CONFIGURATION.md)` with the new key, type, default, and live effect.

The `SettingsStore._load()` method picks up new defaults automatically on next launch (it merges defaults over parsed values and re-saves only when keys are missing).

---

## Adding a chime

1. Drop a `.mp3` into `assets/sounds/` (any sample rate, 32 kbps+ is fine).
2. Add the filename stem (no extension) to the **two** option lists:
   - `index.html` — the `<option value="...">` list inside `#select-sound`.
   - `README.md` — the "Bundled sounds" section (keep in sync).
3. Update `[docs/CONFIGURATION.md](CONFIGURATION.md)` §"Bundled sounds" with the new name.
4. Verify it plays: Settings → Sound → select yours → click "Test sound".

The audio resolution path in `main.js` (`assets/sounds/<name>.mp3`) automatically accepts any file in that folder; the only required sync is the option list.

---

## Adding a transition phase

Phases are hard-coded as the `PHASES = ['sit', 'stand', 'move']` constant in `main.js` (around line 38). To add a fourth:

1. Add the key + duration to `PHASES`, `DEFAULT_DURATIONS`, `DEBUG_DURATIONS` (and `index.html`'s CSS color tokens if you want a new accent color).
2. Add the transition copy in `buildTransitionCopy(fromPhase)` (around line 188).
3. Update the ring CSS rule `:root[data-phase="your"] .ring-progress { stroke: var(--phase-your); }`.

Cycle counter logic is independent of phase count — it still increments only on transitions *into* the `move` phase (or whatever you designate as the cycle boundary).

---

## Safe-edit hot list

These are the places beginners tend to break things. Read the surrounding code before editing.

### Don't change the `frame: false` configuration

`createWindow()` (around line 947) sets:

```js
frame: false,
transparent: true,
backgroundColor: '#00000000',
```

This is what makes the OS-window bug fix from v0.2.x work. Removing any of these will regress: drag stops working, the rounded corners become opaque, the title bar reappears.

### Don't change the ring transition `stroke-width`

`.ring-progress` has `transition: stroke-dashoffset 850ms cubic-bezier(0.22, 0.61, 0.36, 1)` (line 327). The 850 ms cubic-bezier is tuned so the eye perceives continuous motion without flicker at a 1 Hz tick. The slight ease-out at the end of each tick reads as the colored arc "settling" into its new length. Faster (e.g. 0.5 s) creates a noticeable jump; slower (e.g. 2 s) makes the ring lag visibly behind the timer text.

### Don't flip the ring fill direction

The ring **fills UP as time passes** (Figma convention): at phase start the colored arc is empty, at phase end it is full. The math in `updateTimerUI` is `offset = CIRCUMFERENCE * (1 - elapsedRatio)` where `elapsedRatio = elapsed / total`. The complementary `.ring-progress-glow` (wider stroke, blur 6px, opacity 0.55) sits *behind* the progress stroke and is locked to the same `stroke-dashoffset` so the soft halo "leads" the colored arc — the visible "head" of the fill. Both elements animate together via the 850 ms cubic-bezier. Don't reverse the math (to "depleting as time passes" / Apple-Timer style) without also changing the mini mode review checklist.

### Don't add npm deps without a strong reason

Every new dep is bundle weight (portable `.exe` is ~61 MB today, dep-mostly Electron). If you want a small one-off utility, write it locally — examples already exist in `generate-assets.py` and `settings-store.js`.

### Don't remove the BOM strip in `_load`

`settings-store.js` v0.2.x strips UTF-8 BOM before `JSON.parse`. This is to recover gracefully if a tool (PowerShell `Set-Content -Encoding UTF8` defaults) wrote the file with one. Removing the strip means corrupted-BOM settings silently reset to defaults on next launch.

---

## Style guide

- **HTML**: semantic, no build step. `class="..."` only, never inline styles.
- **CSS**: organized in `:root` tokens → layout / position rules → state (`html.is-mini-mode ...`, `:root[data-running="true"] ...`) → animations at the bottom.
- **JS**: functions at the top of the inline `<script>`, then `init()` at the end. Prefer `const`, use `let` only when reassigned.
- **Comments**: explain *why*, not what. The what is in the code.

---

## Where the v0.2.4 release notes live

See `CHANGELOG.md` for the historical changelog of every fix.

The user-visible fixes that landed in v0.2.4:

1. Empty space below "Cycles today" (transition popover `[hidden]` respected)
2. Mini dots enlarged 14→20 px and easier to click
3. Confirm popup → next phase auto-starts (with proper `{ok, snapshot}` IPC return shape)
4. Running animation more obvious: 1500 ms (was 2400 ms), deeper opacity dip 0.7 (was 0.82), added scale 1.02
5. Snooze flow + confirm flow return `{ ok, snapshot }` for stale-ID detection
6. "Test sound" button moved directly below the Sound dropdown
7. Persistent daily cycle counter (survives across reinstalls)
8. The custom in-window title bar (X close hides to tray; close-to-tray is the default)
9. Cold start always opens full mode (a fresh launch can't catch the user off-guard in mini mode)

## What's new in v0.2.7

Two user-reported regressions from v0.2.4 are fixed:

1. **Mini-mode 4 corner dots are physically clickable** — the four vertical icon buttons (expand / reset / minimize / close) on the right side of the 130×110 mini widget now register real mouse input, not just programmatic `.click()` calls. v0.2.7 removes `-webkit-app-region: drag` from the mini `.app` and `.card` surfaces, increases the dot hit targets to `24×24`, puts the column above decorative layers (`z-index: 1000`), and fires each action on `pointerdown` with click-suppression so Electron/Windows cannot swallow the synthesized click behind a frameless-window drag region.
2. **SVG ring now fills UP as elapsed time increases (Figma convention)** — the colored arc was depleting (`offset = circumference × (1 − remaining/total)`) which is the Apple-Timer convention. v0.2.7 flips the visual model so the ring is empty at phase start and full at phase end. The Main process now includes `phaseDurationSeconds` in every timer snapshot (20m / 8m / 2m, or 20s / 8s / 2s in debug mode), and the renderer uses `offset = circumference × (1 − elapsed/total)` from that real duration instead of guessing the phase max from the first tick it sees. A new `.ring-progress-glow` SVG circle (14 px stroke, `blur(6px)`, opacity 0.55) sits *behind* the progress stroke and is locked to the same `stroke-dashoffset`, producing a soft halo on the leading edge of the colored arc — the visible "head" of the fill that reads as the animation.

**Implementation notes for future agents:**
- The ring's `transition: stroke-dashoffset` was changed from `0.95s linear` to `850ms cubic-bezier(0.22, 0.61, 0.36, 1)` — slight ease-out at the end of each tick reads as the arc "settling" into its new length.
- `prefers-reduced-motion` now also disables the glow halo's opacity pulse.
- The min mode also gets a smaller glow stroke (8 px vs 14 px in full mode) so the halo doesn't overflow the 88×88 ring.

## What's new in v0.2.9

The hardening release. Two user-facing improvements and one packaging change:

1. **Ring glow no longer clipped by the card** — in v0.2.8 the ring was 232 px with a 14 px stroke + `blur(6px)` glow, which produced an effective visual diameter of ~310 px inside a ~350 px card with rounded corners. The bottom of the soft halo was getting cropped by the card's rounded-corner mask. v0.2.9 shrinks the ring to 216 px (`.card.is-popover-open` to 208 px), adds `overflow: visible` to `.ring-svg`, and the glow now breathes without being clipped. Bottom-of-footer gap is now ~27 px (within the 50 px threshold the verify script checks).

2. **Hardened `app.asar` payload** — `scripts/harden-after-pack.cjs` is wired as the `afterPack` hook in `package.json`. It extracts `app.asar`, obfuscates `main.js` / `preload.js` / `settings-store.js` with a Node target profile, obfuscates the inline `<script>` blocks inside `index.html` and `popup.html` with a browser target profile, and repacks the archive using `@electron/asar`. The obfuscator config uses `compact` output, `controlFlowFlattening 0.35`, `deadCodeInjection 0.08`, base64 string arrays, hex identifiers, `numbersToExpressions`, `transformObjectKeys`, `splitStrings`, and `simplify`. Verified: the post-pack `app.asar` no longer contains plain symbol names like `function checkForUpdates`, `registerUpdaterEvents`, or `async function init()`.

3. **Renamed to SitStandGo and switched release channel to `xenstar/sitstandgo`** — `package.json` now has `name: "sitstandgo"`, `productName: "SitStandGo"`, `appId: "com.sitstandgo.app"`, `publisherName: "SitStandGo"`, and `publish: { owner: "xenstar", repo: "sitstandgo" }`. Build artifacts are `SitStandGo-${version}-portable.exe` and `SitStandGo-${version}-x64.exe`. NSIS-installed builds will auto-update against `xenstar/sitstandgo` GitHub Releases.

**Implementation notes for future agents:**
- Hardening is not unbreakable — anyone with the `app.asar` archive and a JS-aware unpacker can still recover the source. The goal is to raise the bar against casual tampering. The `package.json` inside `app.asar` is left untouched because `electron-updater` reads it to resolve `latest.yml`.
- The obfuscator runs against a Node target for files executed by the Main process, and a browser target for inline renderer scripts. Do not mix targets — bundling both into one config will produce runtime errors.
- Window dimensions and ring sizes are duplicated across `index.html` (`.app { height: 540px }`, `.ring-wrap { width: 216px }`, `.card.is-popover-open .ring-wrap { width: 208px }`), `main.js` (`createWindow`, `setMiniMode`), and `verify-v027c.cjs` (the CDP smoke-test). Keep all three in lockstep.

## What's new in v0.2.8

One follow-up from v0.2.7 and one cosmetic cleanup:

1. **Mini-mode icons respond to real mouse clicks on Windows** — v0.2.7 set `-webkit-app-region: drag` on both `.app` and `.card` in mini mode, hoping that `no-drag` on `.ring-wrap` and `.mini-dots` would let clicks reach the handlers. In practice Electron/Windows still swallows synthesized click events on `no-drag` children whose parent is a drag region. v0.2.8 removes `drag` from both surfaces in mini mode and uses two dedicated `.mini-drag-pad` strips (top and bottom, 96×10 px each, `z-index: 900`, `-webkit-app-region: drag`) as the only drag zones. The ring-wrap and `.mini-dots` container now sit at `z-index: 1000` so they win every hit-test in the centre of the widget. The drag pads cover the upper and lower edges only — comfortably above the ring's `y = 11..99` range — so the ring (play/pause) and dots (expand / reset / minimize / close) all receive real pointer events.
2. **Full-mode window height shrunk to `540 px`** — the v0.2.7 quote-in-flow refactor left ~95 px of empty space below the footer when content sits at its natural height. `createWindow()` now uses `height: 540` (down from 640) and the `.app` CSS mirrors that. The `.stage { flex: 0 0 auto }` rule is scoped to `:root:not(.is-mini-mode)` so mini mode keeps `flex: 1` and the 130×110 widget still fills its parent.

**Implementation notes for future agents:**
- The drag-pad strips are positioned absolute relative to `.stage` (which already has `position: relative`). Don't move them out of `.stage` — their containing block depends on it.
- Mini `.app` and `.card` both explicitly set `-webkit-app-region: no-drag`. Do NOT add `drag` back to either surface — it's the root cause of the v0.2.7 click regression.
- Window height is duplicated between `index.html` (`.app { height: 540px }`) and `main.js` (`createWindow` → `height: 540`). Keep them in sync.

## What's new in v0.3.0 — v0.3.6

1. **9-language interface (English, Chinese, Japanese, Korean, Spanish, Portuguese, Russian, Turkish, Vietnamese).** A new `lib/i18n.js` module loads nested JSON from `locales/<code>.json`; `main.js` and both renderers (`index.html`, `popup.html`) consume it via the `i18n:get` / `i18n:set` IPC channels and the `i18n:changed` broadcast. Strings are declarative `data-i18n` / `data-i18n-title` / `data-i18n-aria` attributes; dynamic surfaces (tray menu, popover/popup transitions, OS notification buttons) use `i18n.t()` directly. The Settings page adds a Language picker (system + 8 explicit codes); the system locale is detected via primary subtag (`zh*` → `zh`, `pt*` → `pt`, …). The English baseline lives in `locales/en.json`; the other 8 files were generated by a separate translation lane. A smoke test (`verify-i18n.cjs`) captured screenshots for every locale under `docs/screenshots/i18n-smoke/settings-{code}.png`.

2. **Reset button always restarts the timer.** `resetPhase()` in `main.js` was originally guarded by `if (wasRunning) playTimer()`; that left a paused timer paused after Reset. The current implementation unconditionally calls `playTimer()` so Reset = restart the current phase, whether the timer was running or paused. The earlier "target epoch cleared by startTick" defect (where `startTick()` called `stopTick()` and wiped `targetEpochTime` right after `playTimer()` set it) is fixed by splitting interval clearing from full stop — `clearTickInterval()` only clears the interval; `stopTick()` additionally nulls the epoch target.

3. **Floating popup text race condition fixed.** `popup.html` was registering `window.api.onTransition(...)` after two awaited IPC calls (`getI18n()`, `getAllSettings()`). Main sends the `phase:transition` payload during the window's `ready-to-show` callback, so the handler was missing when the payload arrived — the popup fell back to its static HTML defaults (`popup.sit.confirm` = "I'm standing"), which is why every phase transition briefly showed the stand→sit prompt. The fix moves `onTransition` registration to the very top of `init()`, makes `getAllSettings()` non-blocking (theme only), and stores `latestTransitionPayload` so the locale-load step's `applyStrings()` re-applies the live payload rather than overwriting it. A separate static guard checks both invariants in CI.

4. **Update check interval: 4 hours → 24 hours.** `main.js` `scheduleUpdateChecks()` now uses a 24-hour periodic interval. The initial 5-second check on launch is unchanged; auto-update inside NSIS-installed builds continues to use `electron-updater` against `xenstar/sitstandgo`.

5. **Anonymous usage analytics (Umami).** `index.html` now loads `https://git.s99corp.com/stats.js` (the Umami tracker) with website ID `d9a6910f-abb6-4ed0-87a3-69c31b36766c`, after CSP was extended to allow `script-src` and `connect-src` for that host. Custom events fired: `app-launch` (once per launch), `heartbeat` (every 15 min), `phase-transition` (each cycle). Tracking defaults on; a new `analyticsEnabled: true` key in `settings-store.js` provides plumbing for a future Settings toggle and opt-out.

**Implementation notes for future agents:**

- `popup.html`'s inline `<script>` registers `window.api.onTransition()` **before any `await`**, and stores the latest payload in `latestTransitionPayload` so `applyStrings()` can re-render it after locale strings finish loading. Reverting either half re-introduces the "I'm standing" / "Time to stand" default text on stand-end transitions.
- `main.js` splits `clearTickInterval()` (interval only) and `stopTick()` (interval + epoch). `startTick()` calls `clearTickInterval()`. Don't merge them back — `playTimer()` depends on the target epoch surviving the interval restart.
- `lib/i18n.js` is the single source of truth for locale resolution. Every Main-process string and every renderer `data-i18n` / `t(...)` call goes through it. New strings should be added to `locales/en.json` first, then propagated to the other 8 files; the canonical key set lives in `locales/en.json`.
- The Umami tracker is loaded from `https://git.s99corp.com/stats.js` (browser tracker). The server-side `/api/collect` endpoint on that instance returns 404; do not reintroduce a server-side POST path without confirming the endpoint exists. If the user ever moves the tracker host, update both the CSP and the `<script src=...>` URL.
- The 24-hour update interval is paired with the launch-time 5-second initial check, so users still get prompt update notifications within seconds of opening the app, then once per day thereafter.

<!-- SitStandGo · v0.3.6 -->

<!-- SitStandGo · v0.3.6 -->
