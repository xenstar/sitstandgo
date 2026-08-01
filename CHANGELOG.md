# Changelog

All notable changes to StandFit are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.6] - 2026-07-05

### Added
- 9-language interface (English, Chinese, Japanese, Korean, Spanish, Portuguese, Russian, Turkish, Vietnamese) loaded via `lib/i18n.js` and the new Settings → Language picker (system + 8 explicit codes).
- Optional anonymous usage analytics via the Umami tracker at `https://git.s99corp.com` (`index.html`, `lib/analytics.js` removed in favour of the browser-tracker approach). Events: `app-launch`, `heartbeat` (every 15 min), `phase-transition`.

### Changed
- Update-check interval reduced from every 4 hours to once per day (`main.js` `scheduleUpdateChecks()`); the launch-time 5-second initial check is unchanged.

### Fixed
- Reset button now always restarts the current phase, even when the timer was paused (`main.js` `resetPhase()` — unconditional `playTimer()`).
- Timer-engine bug where `startTick()` called `stopTick()` and wiped `targetEpochTime` set by `playTimer()`. Split into `clearTickInterval()` and `stopTick()` so the countdown target survives the interval restart.
- Floating popup race condition where `popup.html` registered `window.api.onTransition(...)` after awaited IPC calls and missed the payload sent during `ready-to-show`, falling back to the static `popup.sit.confirm` ("I'm standing") HTML default. Handler now registers first; locale-load re-applies the stored `latestTransitionPayload` so i18n cannot overwrite the live popup text.

## [0.2.8] - 2026-07-03

### Fixed
- **Mini-mode icons now respond to real mouse clicks on Windows.** The frameless transparent window's `-webkit-app-region: drag` on `.app` / `.card` was swallowing mouse events on the ring and the four 24 px corner dots. v0.2.8 removes `drag` from both surfaces in mini mode and instead relies on two dedicated `.mini-drag-pad` strips (top and bottom, 96×10 px each, `z-index: 900`, `-webkit-app-region: drag`) for window movement. The ring-wrap and dot column sit at `z-index: 1000`, so clicks always land on them.
- **Full-mode empty area below the footer removed.** The window height shrank from `640 px` to `540 px`, eliminating the ~95 px dark slab below the "StandFit v0.2.x | Support | Quit" footer that appeared after the v0.2.7 health-quote in-flow refactor. The `.stage` flex rule (`flex: 0 0 auto`, full-only) keeps the content stack tight to its measured height.

## [0.2.0] - 2026-06-30

### Added
- `selectedSound` setting defaulted to `chimes` for the upcoming sound-selection dropdown.
- Dedicated 32x32 tray icon asset generated at `assets/tray-icon.png`.

### Changed
- Replaced the invisible Base64 tray placeholder with a real ring-with-dots PNG tray icon.
- Refreshed generated app icon artwork with a bolder ring-on-dark design that remains visible at small sizes.
- Limited packaged Electron locales to `en-US` to reduce Windows installer / portable build size.
- Documented v0.2.0 audit work, including mini-player redesign and sound-selection groundwork.

### Fixed
- Tray icon visibility and interactivity caused by using an effectively invisible 16x16 placeholder image.

## [0.1.0] - 2026-06-30

### Added
- 20-8-2 ergonomic standing-desk cycle (20 min sit, 8 min stand, 2 min move)
- Drift-free Main-process timer using `Date.now()` absolute time (immune to Chromium background throttling)
- Sleep/wake recovery via `powerMonitor` (recalibrates on resume)
- System tray with live tooltip, dynamic context menu, click-to-toggle, and close-to-tray
- Native Windows toast notifications on phase transitions with action buttons ("I'm standing", "Snooze 5m", "Skip")
- In-app slide-in popover for confirm-at-transition
- Floating on-screen popup window option for tray-hidden scenarios
- Mini mode (220x260 desktop widget) with optional always-on-top pinning
- Window opacity slider (50%-100%)
- Dark / light theme toggle
- Settings persistence to `%APPDATA%\standfit\settings.json` (zero-dependency)
- Two-tone WebAudio chime + system sound fallback (respects `audioChimes` setting)
- Debug mode (20s/8s/2s) for fast verification
- Confirmations and snoozes ring buffers (last 200 entries each)
- Custom icon assets and Windows installer (NSIS) + portable single-file `.exe`
- Version chip + "Buy me a coffee" support link (https://ko-fi.com/hishadman)

### Security
- `contextIsolation: true`, `nodeIntegration: false`
- Strict Content-Security-Policy meta tag
- URL allowlist on `shell.openExternal` (http/https only)