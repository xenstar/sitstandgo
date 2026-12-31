# Contributing to SitStandGo

Thanks for your interest in SitStandGo! This is a small, local-first desktop app and contributions are welcome.

> Looking for the architecture? Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). For the developer workflow, see [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md). For how to test, see [`docs/TESTING.md`](docs/TESTING.md).

## How to Contribute

1. Fork the repository.
2. Create a feature branch: `git checkout -b feat/your-feature-name`
3. Make your changes.
4. Run `npm test`.
5. Run `npm run dist:portable` when the change affects packaging or main-process behavior.
6. Run the manual regression suite in [`docs/TESTING.md`](docs/TESTING.md).
7. Open a pull request with a clear description of what changed and why.

## Project conventions

- **CommonJS only** — no ES modules, no `import` statements. Match existing files in `main.js`, `preload.js`, `settings-store.js`.
- **No external runtime dependencies** beyond Electron itself. Every dep is bundle weight (the portable `.exe` is ~61 MB today, mostly Electron).
- **Hand-rolled over libraries** — `SettingsStore` is ~87 lines of `fs` + `path`. `Settings.popover` is plain CSS + classlist. Resist adding `electron-store`, `conf`, `react`, `vue`, `tailwind`, `vite`.
- **Single source of truth for state** — the Main process owns `timerState` and `settings`. The renderer reflects them via DOM dataset attributes. Never store authoritative state in renderer JS that has to be replayed to Main.
- **Keep the visual language** — glassmorphism, dark/light theme, animated SVG ring. New screens should match the existing card / chip / pill vocabulary.

## Adding a new setting

Settings live in `settings-store.js` (the `DEFAULTS` object) and the Settings panel in `index.html`.

1. Add the key + default to `DEFAULTS` in `settings-store.js`.
2. Add a `<div class="setting-row">` for the UI control in `index.html`.
3. Wire the change event to `window.api.setSetting('yourKey', value)`.
4. If the setting has a runtime effect (theme, opacity, etc.), subscribe to changes via `window.api.onSettingChanged`.
5. Update [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md) with the new key, type, default, and live effect.

The `SettingsStore._load()` method picks up new defaults automatically on next launch.

## Adding a chime

1. Drop a `.mp3` into `assets/sounds/`.
2. Add the filename stem (no extension) to the option list inside `#select-sound` in `index.html`.
3. Verify it plays: Settings → Sound → select yours → click "Test sound".

The audio resolution path in `main.js` accepts any file in that folder.

## Adding a transition phase

Phases are hard-coded in `main.js`:

```js
const PHASES = ['sit', 'stand', 'move'];
const DEFAULT_DURATIONS = { sit: 1200, stand: 480, move: 120 };
const DEBUG_DURATIONS   = { sit:   20, stand:   8, move:   2 };
```

To add a fourth:

1. Add the key + duration to each of those three constants (and to `index.html`'s CSS color tokens if you want a new accent color).
2. Add the transition copy in `buildTransitionCopy(fromPhase)`.
3. Update `:root[data-phase="your"] .ring-progress { stroke: var(--phase-your); }`.

Cycle counter logic is independent of phase count.

## Reporting Bugs

Open a GitHub issue with:

- SitStandGo version (visible in the top bar as `vX.Y.Z`)
- Windows version
- Steps to reproduce (which settings were on, what phase, what time)
- Expected vs actual behavior
- A screenshot or short screen recording

If the bug is visual, please capture the mini-player too — the layout has a different code path than full mode.

## Suggesting Features

Open a GitHub issue with the `enhancement` label. Include:

- The use case / why it matters
- A rough sketch of the UX (screenshots of similar apps are great references)
- Any trade-offs you're aware of (e.g., "this would add a new dep" or "this would break the v0.x.settings.json compat")

Big features that change the timer state machine should start as a design doc PR — easy to argue about prose, hard to argue about working code.

## Code of Conduct

Be kind. Disagree on ideas, not people. Assume good faith.

## License

By contributing, you agree that your contributions may be distributed as part
of SitStandGo under the [PolyForm Noncommercial License 1.0.0](LICENSE), and
that you have the right to grant those permissions.

---

<!-- SitStandGo · v0.4.9 -->
