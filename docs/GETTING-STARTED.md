# Getting Started

This guide covers the prebuilt Windows download and the local development
workflow. A portable launch takes under five minutes; a first source build
takes roughly fifteen minutes because Electron has to be downloaded.

## Download and install

Official binaries are attached to the
[GitHub Releases](https://github.com/xenstar/sitstandgo/releases)
page.

### Portable build

1. Download `SitStandGo-0.4.9-portable.exe`.
2. Move it anywhere you like, such as `C:\Tools\SitStandGo\` or a USB drive.
3. Double-click it. The first launch opens in full mode at 380x540.
4. A tray icon appears. Right-click the tray icon and choose **Quit** to exit.

The portable build is a single file. Its settings live at
`%APPDATA%\SitStandGo\settings.json`. Delete the executable and that settings
folder for a complete uninstall.

Windows SmartScreen may warn on first launch because the executable is
currently unsigned. Choose **More info > Run anyway** only for a build
downloaded from the official release page.

### Installer

1. Download `SitStandGo-0.4.9-x64.exe`.
2. Run the installer and choose an install directory.
3. The installer can create Desktop and Start Menu shortcuts.
4. Installed files live under `%LOCALAPPDATA%\Programs\SitStandGo\`.
5. Use **Add or remove programs** to uninstall. Settings under `%APPDATA%`
   are preserved across reinstalls.

The installed Windows build checks GitHub Releases for updates shortly after
launch and once every 24 hours. The portable build uses manual releases.

## Run from source

Prerequisites:

| Tool | Version | Check |
|---|---|---|
| Node.js | 18 or newer | `node --version` |
| npm | bundled with Node.js | `npm --version` |
| Git | current release | `git --version` |

```powershell
git clone https://github.com/xenstar/sitstandgo.git
cd sitstandgo
npm install
npm test
npm start
```

The first `npm install` downloads Electron. `npm start` launches
`electron .` against the working tree. Restart it after changes to `main.js`,
`preload.js`, or `settings-store.js`.

To expose the Chromium DevTools port:

```powershell
node_modules\.bin\electron.cmd . --remote-debugging-port=9223
```

## First run

The main window has:

- a phase ring and countdown;
- play/pause, reset, skip, and next-action controls;
- the daily completed-cycle counter;
- mini-mode, Settings, tray, and close controls;
- a Settings page for durations, sounds, popups, follow-up repeats, mini
  widget shape, opacity, language, startup behavior, and updates.

When a phase ends, confirm the next action, snooze, skip, reset, or use the
mini widget to start the next phase.

## Local data

| Path | Content |
|---|---|
| `%APPDATA%\SitStandGo\settings.json` | Settings, cycle count, timer session, and recent confirmation/snooze history |
| `%LOCALAPPDATA%\Programs\SitStandGo\` | Installed application files when using the NSIS installer |

See [CONFIGURATION.md](CONFIGURATION.md) for every persisted setting.

## Next steps

- Read [ARCHITECTURE.md](ARCHITECTURE.md) for the process and IPC design.
- Read [DEVELOPMENT.md](DEVELOPMENT.md) before changing code.
- Read [TESTING.md](TESTING.md) and [DEPLOYMENT.md](DEPLOYMENT.md) before a
  release.

<!-- SitStandGo | v0.4.9 -->
