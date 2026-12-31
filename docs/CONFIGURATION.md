# Configuration

SitStandGo persists all user-facing settings to a single JSON file:

```
%APPDATA%\SitStandGo\settings.json
```

Electron uses the package's `productName` (`SitStandGo`) for the application
data directory, so normal development and packaged builds use the same path.

The file is hand-written UTF-8 **without BOM** — the `SettingsStore` loader strips a BOM if present (v0.2.0+ BOM-tolerant fix), so a corrupted BOM from PowerShell `Set-Content -Encoding UTF8` won't wipe the file silently.

A fresh file is created with the `DEFAULTS` from `settings-store.js`. Saved values override defaults; missing keys are filled in from defaults and the file is re-saved on next launch.

---

## All keys

| Key | Type | Default | Live reload? | Notes |
|---|---|---|---|---|
| `theme` | `"dark"` \| `"light"` | `"dark"` | yes | Updates `document.documentElement.dataset.theme` |
| `audioChimes` | `boolean` | `true` | yes | If `false`, the main process skips the configured bundled chime for subsequent reminder presentations |
| `autoStart` | `boolean` | `false` | yes | If `true`, `playTimer()` runs at app startup |
| `launchOnBoot` | `boolean` | `true` | yes | Toggles Windows auto-launch via `app.setLoginItemSettings({ openAtLogin })` |
| `debugTimer` | `boolean` | `false` | yes | When true, swap `DEFAULT_DURATIONS` for `DEBUG_DURATIONS = { sit:20, stand:8, move:2 }` so a full cycle is 30 s |
| `sitDurationMinutes` | `integer` 1-240 | `20` | yes | Custom sitting duration in minutes; ignored while `debugTimer` is true |
| `standDurationMinutes` | `integer` 1-240 | `8` | yes | Custom standing duration in minutes; ignored while `debugTimer` is true |
| `moveDurationMinutes` | `integer` 1-240 | `2` | yes | Custom moving duration in minutes; ignored while `debugTimer` is true |
| `selectedSound` | `string` (filename stem) | `"chimes"` | yes | One of 12 names: see "Bundled sounds" below |
| `miniMode` | `boolean` | `false` | n/a (cold start overrides) | Read by `createWindow()` only at *cold start* — always overridden to `false` at process boot. The persisted value is then re-applied on next tray toggle. |
| `miniShape` | `'box' \| 'circle'` | `'box'` | yes | Mini widget shape. Box (120×100) is the readable rounded card with all controls visible; Circle (96×96) is a round disc with hover-revealed Enlarge/Reset/Minimize/Close controls and drag-to-move. Changing it while mini mode is active resizes the window immediately. Invalid values are rejected by `settings:set`. |
| `pinMiniOnTop` | `boolean` | `true` | yes | Pinned mini mode: always-on-top floating level, hidden from the taskbar, and restored after Windows Minimize All / Show Desktop. Manual widget minimize still works. |
| `windowOpacity` | `integer` 50-100 | `100` | yes | Applied only when mini-mode is active (`:root.is-mini-mode { opacity: var(--window-opacity) }`) |
| `floatingPopup` | `boolean` | `true` | yes | When true, transitions prefer the floating popup window. If it cannot be shown, delivery falls back to the native notification, main window, or another available channel. |
| `analyticsEnabled` | `boolean` | `true` | next launch | When `false`, the renderer stops sending custom Umami events. The tracker script still loads and records a pageview unless it is removed from the build. |
| `popupNotifications` | `boolean` | `true` | yes | Master popup switch. When `false`, no popup channel fires (floating popup, native notification, in-app popover, follow-ups). The timer still enters `pendingTransition`; the mini widget, tray, and play control stay actionable, and the optional chime still plays when `audioChimes` is on. |
| `reminderRepeatsEnabled` | `boolean` | `true` | yes | When `false`, dismissing, closing, or expiring an unanswered reminder does not schedule another presentation. The transition remains pending until the user confirms, snoozes, skips, or resets it. |
| `followUpSitMinutes` | `integer` 1-60 | `5` | yes | Follow-up interval after an unanswered sit-to-stand reminder |
| `followUpStandMinutes` | `integer` 1-60 | `2` | yes | Follow-up interval after an unanswered stand-to-move reminder |
| `followUpMoveMinutes` | `integer` 1-60 | `5` | yes | Follow-up interval after an unanswered move-to-sit reminder |
| `totalCompletedCycles` | `integer` | `0` | yes | Persisted on every increment; reset on day rollover |
| `cyclesDate` | `string` local YYYY-MM-DD | `""` | yes | The local calendar date the cycle count applies to. Launch, tick increments, and a local-midnight timer all use the same day-key logic. |
| `confirmations` | array of `{ phase, ts: epoch_ms }` | `[]` | yes | Last 200 confirmation events, append-only ring buffer (debug telemetry) |
| `snoozes` | array of `{ ts, seconds, phase }` | `[]` | yes | Last 200 snooze events, append-only ring buffer (debug telemetry) |
| `timerSession` | object or `null` | `null` | written automatically | Persisted active phase, remaining seconds, running state, absolute target, and pending-reminder metadata. Allows restart/update recovery without losing progress. |

> The settings file is the *only* persistent state. The per-day cycle count lives there so it survives both an app restart *and* a reinstall (because the file lives under `%APPDATA%`, which the NSIS installer never touches).

---

## Bundled sounds

The `selectedSound` value is the **filename stem** (no extension) of a `.mp3` file in `assets/sounds/`:

```
africa   beep   blocks   chimes   crystal   harp
ladder   lattice   leap   matrix   music_box   pulse
```

Pre-shipped from the TickTick "remind sound" library shipped with `C:\Program Files (x86)\TickTick\RemindSound\` on Windows. The license permits redistribution.

A bad `selectedSound` value (e.g. a name not in the list) falls back to `"chimes"` on the next read, but the file is **not silently overwritten** — the user can fix it via the dropdown in Settings.

---

## Live preview behavior

Every `settings:set` IPC write also broadcasts `settings:onChange` to subscribed renderers, so UI controls reflect the new state without a manual refresh.

Specific cases:

| Setting | Live effect |
|---|---|
| `theme` | All CSS tokens swap immediately; accent colors and card backgrounds refresh in the same frame |
| `windowOpacity` | Only applies while `:root.is-mini-mode`. The renderer subscribes to opacity slider input and updates `document.documentElement.style.setProperty('--window-opacity', v/100)` on every drag, so dragging the slider in full mode gives **no visible feedback**. (Live preview is mini-mode-only — see "Known limitations" below.) |
| `floatingPopup` | Next transition uses the new setting |
| `popupNotifications` | If a reminder is pending: turning it off clears the scheduled follow-up, closes the floating popup, and drops `pendingPrompt`; turning it on re-presents the reminder immediately. |
| `miniShape` | Renderer swaps `data-mini-shape` on `<html>` immediately; main resizes the window (Box 120×100, Circle 96×96) when mini mode is active and cancels any in-flight circle drag. |
| `selectedSound`, `audioChimes` | The next reminder presentation uses the new sound choice. Sound ownership stays in the main process so each presentation plays at most one configured chime. |
| `launchOnBoot` | `app.setLoginItemSettings({ openAtLogin: !!value })` is called immediately |
| `debugTimer` | The next `tick()` uses the new durations |
| `sitDurationMinutes`, `standDurationMinutes`, `moveDurationMinutes` | The active phase restarts at its new full duration; the next phases use the saved values |
| `reminderRepeatsEnabled`, `followUpSitMinutes`, `followUpStandMinutes`, `followUpMoveMinutes` | If a reminder is already pending, its next follow-up deadline is recalculated immediately. Turning repeats off clears the scheduled follow-up without confirming or skipping the reminder. |

---

## Unanswered reminders and follow-ups

A reminder stays pending until the user confirms, snoozes, skips, or resets it. Closing or dismissing an in-app popover, floating popup, or native notification does not complete the transition. When repeats are enabled, the next presentation uses the interval for the phase that just ended:

- Sit ended: "Hey, are you standing?" every 5 minutes by default.
- Stand ended: "Hey, are you moving?" every 2 minutes by default.
- Move ended: "Hey, are you sitting?" every 5 minutes by default.

Each interval accepts a whole number from 1 to 60 minutes. A first presentation remains the normal instruction; follow-up presentations ask about the user's current behavior. When the main window or tray is opened while a reminder is pending, the prompt is surfaced immediately and tray controls expose confirm, snooze, skip, reset, and open actions.

When repeats are turned off, the reminder remains pending and visible/actionable, but dismissal does not schedule another unsolicited presentation until the app window or tray is reopened or the user acts.

---

## Restart, update, local-day, and sleep behavior

- Running countdowns persist an absolute target. If the app is closed, crashes, restarts, or is replaced during an update, elapsed wall-clock time is applied on restore.
- Explicitly paused countdowns remain paused. A missing or legacy session falls back to the `autoStart` preference.
- Pending reminders win over the countdown state. On restore they display or schedule their next presentation, and their stale action IDs cannot affect a reset or newer transition.
- The daily cycle count uses the local calendar date. A timer scheduled for local midnight resets the displayed count even when the app stays open, and the increment path checks the date before adding a cycle.
- Sleep pauses a running countdown. On resume, the saved remaining seconds are re-anchored to the wake clock, so a long sleep cannot produce a stale multi-hour reminder. A pending reminder whose deadline elapsed during sleep is presented at most once on resume; an unexpired pending reminder keeps its remaining follow-up delay.

---

## Known limitations

1. **Window opacity slider has no live preview in full mode.** The slider is wired up via `--window-opacity` CSS variable, but the rule that consumes it (`html.is-mini-mode { opacity: var(...) }`) only matches mini mode. Dragging the slider while in full mode does nothing visible. Switch to mini mode to see the effect. Future enhancement: a small mini-window preview tile in the Settings panel.

2. **Cold start always opens full mode.** Even if you saved `miniMode: true` and quit while in mini mode, the *next* launch opens in full mode. The persisted setting is preserved, and tray toggling mini/full from then on works as expected.

3. **`miniMode` write race vs `createWindow()`.** The renderer receives the persisted `miniMode` from `settings:getAll` during `init()`, but `applyMiniMode(!!settings.miniMode)` is called with `false` unconditionally at startup so the DOM matches the window's actual size. This is intentional — see (2).

---

## Editing settings directly

You can hand-edit the JSON in any text editor. **Use UTF-8 without BOM** (`VS Code → Save with Encoding → UTF-8 (no BOM)`, PowerShell `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))`).

A bad JSON file is treated like a missing one — `SettingsStore._load()` catches the parse error, falls back to defaults, and persists the defaults. So the worst case is "my old settings get reset" — never a crash.

A file written with a **BOM** (PowerShell `Set-Content -Encoding UTF8` default) is now handled: the loader strips the BOM before parsing. Upgrade from any pre-v0.2.0 corrupted install should drop the file and let SitStandGo recreate it cleanly.

---

## Backup and migration

The settings file is the only piece of user data. For a true migration (e.g. moving to a new machine):

```powershell
# On old machine
copy "$env:APPDATA\SitStandGo\settings.json" "C:\Users\Public\sitstandgo-settings.bak.json"

# On new machine
# Install SitStandGo (it creates a default settings.json on first launch)
# Quit SitStandGo
copy "C:\Users\Public\sitstandgo-settings.bak.json" "$env:APPDATA\SitStandGo\settings.json"
# Launch SitStandGo
```

This preserves every setting including the daily cycle count, current timer session, and the `confirmations` / `snoozes` ring buffers (useful for debugging).

---

## Versioning guarantees

SitStandGo guarantees backwards compatibility for settings keys within the same major version. Adding new keys is safe — the loader fills in default values and re-saves on next launch. Renaming or removing keys is *not* guaranteed between majors — check the release notes before upgrading.

<!-- SitStandGo · v0.4.9 -->
