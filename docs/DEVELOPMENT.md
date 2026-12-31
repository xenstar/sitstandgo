# Development

This is the engineering guide for SitStandGo. Read
[GETTING-STARTED.md](GETTING-STARTED.md) first if you have not launched the app
yet.

The app uses vanilla HTML, CSS, JavaScript, and Electron. `main.js` owns the
timer and persistence; `index.html` and `popup.html` render state through the
preload bridge.

## Day-to-day workflow

### Run the app

```powershell
cd sitstandgo
npm install
npm start
```

`npm start` runs `electron .`. Restart it after changes to `main.js`,
`preload.js`, or `settings-store.js`. Ctrl+R or Cmd+R reloads the renderer
after changes to `index.html` or `popup.html`.

### Debug the renderer

```powershell
node_modules\.bin\electron.cmd . --remote-debugging-port=9223
```

`Ctrl+Shift+I` opens DevTools when debugging is enabled or the remote
debugging port is exposed.

## Tests and checks

```powershell
npm test
node --check main.js
node --check preload.js
node --check settings-store.js
node --check lib/reminder-policy.js
node --check lib/update-policy.js
```

The automated suite covers reminder timing, follow-up repeats, dismissal,
notification fallback, stale actions, persistence, midnight rollover,
sleep/resume, settings validation, widget layout policy, updater policy, and
locale key coverage. See [TESTING.md](TESTING.md) for the manual smoke test.

## Coding conventions

- Use two-space indentation, single quotes, and semicolons.
- Prefer small local helpers over new dependencies.
- Keep timer and persistence authority in the main process.
- Keep renderer changes inside the preload API boundary.
- Use `textContent` for untrusted text.
- Do not add network access without updating the CSP and privacy docs.

## Adding a setting

Settings live in the `DEFAULTS` object at the top of `settings-store.js`.

1. Add the key and default value in `DEFAULTS`.
2. Add the control in `index.html`.
3. Wire the control to `window.api.setSetting('yourKey', value)`.
4. Subscribe to `window.api.onSettingChanged(...)` if the renderer must react
   immediately.
5. Extend the `settings:set` handling in `main.js` if the main process owns
   the behavior.
6. Document the key in [CONFIGURATION.md](CONFIGURATION.md).
7. Add or update policy tests when validation or timing changes.

`SettingsStore._load()` merges defaults into older settings files, so new keys
are safe. Renaming or removing a key requires an explicit migration.

## Adding a chime

1. Add an MP3 under `assets/sounds/`.
2. Add its filename stem to the sound picker in `index.html`.
3. Update the sound list in [CONFIGURATION.md](CONFIGURATION.md).
4. Run Settings > Test sound and confirm only one chime plays.

## Adding a transition phase

Phases are defined in `main.js` and mirrored in the renderer styles and locale
files. Adding one requires coordinated updates to:

1. `PHASES`, `DEFAULT_DURATIONS`, and `DEBUG_DURATIONS` in `main.js`.
2. Transition copy and follow-up policy in `main.js` and
   `lib/reminder-policy.js`.
3. Ring accent colors and phase labels in `index.html`.
4. All files under `locales/`.
5. Policy and locale-coverage tests.

Do not add a phase without also checking the daily cycle-boundary logic.

## Safe-edit hot list

### Keep the frameless window configuration

`createWindow()` uses:

```js
frame: false,
transparent: true,
backgroundColor: '#00000000',
```

Removing these changes the drag behavior, rounded corners, and title bar.

### Keep the ring timing and fill direction

The progress ring fills as time passes. The 850 ms cubic-bezier transition is
tuned to the one-second timer tick. Keep the main progress stroke and glow
halo on the same dash offset.

### Keep the BOM strip in `SettingsStore._load`

PowerShell `Set-Content -Encoding UTF8` can write a UTF-8 BOM. The loader must
strip it before `JSON.parse` or a harmless encoding artifact can reset user
settings.

### Keep private helpers private

Electron renderers receive only the APIs exposed by `preload.js`. Do not
enable `nodeIntegration` or bypass the preload bridge.

## Documentation map

- [ARCHITECTURE.md](ARCHITECTURE.md): process model and IPC contract
- [CONFIGURATION.md](CONFIGURATION.md): every persisted setting
- [TESTING.md](TESTING.md): automated and manual verification
- [DEPLOYMENT.md](DEPLOYMENT.md): packaging, signing, releases, and updates
- [CHANGELOG.md](../CHANGELOG.md): historical release notes

<!-- SitStandGo | v0.4.8 -->
