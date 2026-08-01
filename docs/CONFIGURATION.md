# Configuration

StandFit persists all user-facing settings to a single JSON file:

```
%APPDATA%\StandFit\settings.json
```

(The dev-mode path is `%APPDATA%\Electron\settings.json` because the unpacked dev launch has no `productName`. Production `.exe` uses the `StandFit` path above.)

The file is hand-written UTF-8 **without BOM** — the `SettingsStore` loader strips a BOM if present (v0.2.0+ BOM-tolerant fix), so a corrupted BOM from PowerShell `Set-Content -Encoding UTF8` won't wipe the file silently.

A fresh file is created with the `DEFAULTS` from `settings-store.js`. Saved values override defaults; missing keys are filled in from defaults and the file is re-saved on next launch.

---

## All keys

| Key | Type | Default | Live reload? | Notes |
|---|---|---|---|---|
| `theme` | `"dark"` \| `"light"` | `"dark"` | yes | Updates `document.documentElement.dataset.theme` |
| `audioChimes` | `boolean` | `true` | yes | If `false`, the renderer skips `playBundledSound()` |
| `autoStart` | `boolean` | `false` | yes | If `true`, `playTimer()` runs at app startup |
| `launchOnBoot` | `boolean` | `true` | yes | Toggles Windows auto-launch via `app.setLoginItemSettings({ openAtLogin })` |
| `debugTimer` | `boolean` | `false` | yes | When true, swap `DEFAULT_DURATIONS` for `DEBUG_DURATIONS = { sit:20, stand:8, move:2 }` so a full cycle is 30 s |
| `selectedSound` | `string` (filename stem) | `"chimes"` | yes | One of 12 names: see "Bundled sounds" below |
| `miniMode` | `boolean` | `false` | n/a (cold start overrides) | Read by `createWindow()` only at *cold start* — always overridden to `false` at process boot. The persisted value is then re-applied on next tray toggle. |
| `pinMiniOnTop` | `boolean` | `true` | yes | `mainWindow.setAlwaysOnTop(true)` when in mini mode |
| `windowOpacity` | `integer` 50-100 | `100` | yes | Applied only when mini-mode is active (`:root.is-mini-mode { opacity: var(--window-opacity) }`) |
| `floatingPopup` | `boolean` | `true` | yes | When true, transitions show the on-screen popup window in addition to (not instead of) the in-app popover. |
| `totalCompletedCycles` | `integer` | `0` | yes | Persisted on every increment; reset on day rollover |
| `cyclesDate` | `string` ISO YYYY-MM-DD | `""` | yes | The date the cycle count applies to. On launch: if `cyclesDate !== today`, the count is reset to 0 and `cyclesDate` is set to today. |
| `confirmations` | array of `{ phase, ts: epoch_ms }` | `[]` | yes | Last 200 confirmation events, append-only ring buffer (debug telemetry) |
| `snoozes` | array of `{ ts, seconds, phase }` | `[]` | yes | Last 200 snooze events, append-only ring buffer (debug telemetry) |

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
| `selectedSound` | Next transition plays the new sound (after the user presses Save in the Settings panel and re-triggers a transition) |
| `launchOnBoot` | `app.setLoginItemSettings({ openAtLogin: !!value })` is called immediately |
| `debugTimer` | The next `tick()` uses the new durations |

---

## Known limitations

1. **Window opacity slider has no live preview in full mode.** The slider is wired up via `--window-opacity` CSS variable, but the rule that consumes it (`html.is-mini-mode { opacity: var(...) }`) only matches mini mode. Dragging the slider while in full mode does nothing visible — switch to mini mode to see the effect. Future enhancement: a small mini-window preview tile in the Settings panel.

2. **Cold start always opens full mode.** Even if you saved `miniMode: true` and quit while in mini mode, the *next* launch opens in full mode. The persisted setting is preserved, and tray toggling mini/full from then on works as expected.

3. **`miniMode` write race vs `createWindow()`.** The renderer receives the persisted `miniMode` from `settings:getAll` during `init()`, but `applyMiniMode(!!settings.miniMode)` is called with `false` unconditionally at startup so the DOM matches the window's actual size. This is intentional — see (2).

---

## Editing settings directly

You can hand-edit the JSON in any text editor. **Use UTF-8 without BOM** (`VS Code → Save with Encoding → UTF-8 (no BOM)`, PowerShell `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))`).

A bad JSON file is treated like a missing one — `SettingsStore._load()` catches the parse error, falls back to defaults, and persists the defaults. So the worst case is "my old settings get reset" — never a crash.

A file written with a **BOM** (PowerShell `Set-Content -Encoding UTF8` default) is now handled: the loader strips the BOM before parsing. Upgrade from any pre-v0.2.0 corrupted install should drop the file and let StandFit recreate it cleanly.

---

## Backup and migration

The settings file is the only piece of user data. For a true migration (e.g. moving to a new machine):

```powershell
# On old machine
copy "$env:APPDATA\StandFit\settings.json" "C:\Users\Public\standfit-settings.bak.json"

# On new machine
# Install StandFit (it creates a default settings.json on first launch)
# Quit StandFit
copy "C:\Users\Public\standfit-settings.bak.json" "$env:APPDATA\StandFit\settings.json"
# Launch StandFit
```

This preserves every setting including the daily cycle count and the `confirmations` / `snoozes` ring buffers (useful for debugging).

---

## Versioning guarantees

StandFit guarantees backwards compatibility for settings keys within the same major version. Adding new keys is safe — the loader fills in default values and re-saves on next launch. Renaming or removing keys is *not* guaranteed between majors — check the release notes before upgrading.

<!-- SitStandGo · v0.3.6 -->
