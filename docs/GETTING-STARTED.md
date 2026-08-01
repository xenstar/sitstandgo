# Getting Started

This guide walks you from zero to a running StandFit instance — both the prebuilt portable `.exe` and the from-source workflow.

Time required: **5 minutes** for the portable install, **15 minutes** for the from-source build.

---

## 1. Pick your install path

| Path | Best for |
|---|---|
| **Portable `.exe`** | Users who want to try it instantly with no admin install. Just double-click. |
| **NSIS Installer** | Users who want Desktop/Start Menu shortcuts, "launch on boot", and a clean uninstall entry. |
| **From source** | Contributors, hackathoners, anyone on macOS/Linux (the build script targets Windows but most of the app is portable). |

Pick one. Each path is independent — you can have the portable alongside the installer, just point them at different folders.

---

## 2. Portable install (Windows)

1. Download `StandFit-0.2.8-portable.exe` from the [Releases](https://github.com/hishadman/standfit/releases) page.
2. Move it anywhere you like (e.g. `C:\Tools\StandFit\` or a USB drive).
3. Double-click it.
4. **First launch** opens in **full mode** (380×540) regardless of any prior `miniMode` setting. This is intentional — see [CONFIGURATION.md §"Known limitations"](CONFIGURATION.md#known-limitations).
5. Tray icon appears. Right-click → Quit to exit.

The portable build is **single-file** and writes **only** to `%APPDATA%\StandFit\settings.json`. Delete the `.exe` and the `%APPDATA%\StandFit\` folder for a complete uninstall.

> SmartScreen warning on first launch is expected — the binary is unsigned. Click **More info → Run anyway**.

---

## 3. Installer (Windows)

1. Download `StandFit-0.2.8-x64.exe` from the same release.
2. Run it.
3. Pick an install location and click through the wizard. The installer offers:
   - Desktop shortcut
   - Start Menu shortcut
   - (No auto-start by default — toggle "Launch on boot" in Settings after first run.)
4. After install, the app launches and lives at `%LOCALAPPDATA%\Programs\StandFit\`.
5. Use "Add or remove programs" to uninstall cleanly. Settings are preserved across reinstalls because they live in `%APPDATA%`, never in the install directory.

---

## 4. From source (Windows / macOS / Linux for development)

### Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 18+ | `node --version` |
| npm | bundled with Node | `npm --version` |
| Windows SDK (build) | optional | only needed for code-signing the production binary |
| Python 3 | optional | only needed to *re-generate* the icon assets (uses only stdlib) |

> Note: the **Windows production binary** must be built **on Windows** (NSIS won't bundle correctly from macOS/Linux). For development, you can `npm start` from any platform that Electron supports.

### Steps

```powershell
git clone https://github.com/hishadman/standfit.git
cd standfit
npm install
npm start
```

The first `npm install` downloads Electron 30 — that's a ~80 MB download. Subsequent runs are instant.

`npm start` runs `electron .` against your working tree. Source changes to `index.html` / `main.js` take effect after restart (Cmd-R reloads the renderer only).

To launch with the Electron DevTools port exposed (useful for CDP-driven testing, e.g. agent-browser):

```powershell
node_modules\.bin\electron.cmd . --remote-debugging-port=9223
# or
npm start -- --remote-debugging-port=9223
```

---

## 5. First-run tour

After the app launches:

1. **The title bar** at the top contains the StandFit brand mark, and four icons on the right:
   - "Switch to mini mode" (the `< >` icon)
   - Settings (gear)
   - Hide to tray (single dash)
   - Close — actually *hides to tray*, doesn't quit (right-click tray → Quit to exit)
2. **The ring** in the middle shows the current phase (Sit / Stand / Move), the time remaining, and the phase-colored progress arc.
3. **Play / Reset / Skip** buttons below the ring.
4. **"Cycles today: N"** — how many full 20-8-2 cycles you've completed since midnight. Persists across restarts.
5. **Health quote** in italic below the counter (rotates each time you reopen the app).

---

## 6. Switch to mini mode

Click the "Switch to mini mode" icon in the title bar. The window collapses to **130×110 px** at its current screen position, with:
- An 88 px progress ring on the left
- 4 dots on the right: `↗` expand, `↺` reset, `−` minimize, `×` close

Click the top-right dot to expand back to full mode. Either mode survives a window-move (drag the window anywhere on screen).

---

## 7. Test the transitions

To verify all 20-8-2 transitions work end-to-end without waiting 30 minutes:

1. Open Settings (gear icon).
2. Toggle **"Debug timer"** ON. The cycle compresses to 20 s / 8 s / 2 s.
3. Press Play. The ring will tick every second; the phase will transition automatically at the end of each duration.
4. Each transition plays a chime and pops up a confirm dialog (or floating popup if enabled).
5. Click "I'm standing" / "I'm moving" / "I'm sitting" to confirm and immediately start the next phase.
6. Turn Debug timer OFF when done.

---

## 8. Where data lives

Two locations only. Neither requires admin.

| Path | Content |
|---|---|
| `%APPDATA%\StandFit\settings.json` | All settings + daily cycle counter + 200-event ring buffers |
| Same path (the bundled chimes are loaded from `assets/sounds/*.mp3` next to the executable) | the 12 chime MP3s live in the `.exe` (portable) or `%LOCALAPPDATA%\Programs\StandFit\resources\app.asar` (installer) |

For deeper details on every persisted field, see [CONFIGURATION.md](CONFIGURATION.md).

---

## 9. Next steps

- Read [ARCHITECTURE.md](ARCHITECTURE.md) for how the timer, IPC, and renderer fit together.
- Read [DEVELOPMENT.md](DEVELOPMENT.md) before changing any code.
- Run `npm run dist:portable` whenever you change anything to confirm the build still succeeds.

<!-- SitStandGo · v0.3.6 -->
