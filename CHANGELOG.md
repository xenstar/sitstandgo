# Changelog

All notable changes to SitStandGo are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.9] - 2026-12-31

### Fixed
- **Zero-minute phases now work safely**: sit, stand, and move can each be set to `0` minutes. Disabled phases are skipped while a schedule still requires at least one enabled phase, and a single enabled phase repeats.
- **Reminder copy follows the next enabled phase**: skipped phases no longer produce the wrong sit/stand/move prompt, including when the schedule is changed while a reminder is pending.
- **Restored sessions do not park on disabled phases**: persisted paused timers and pending reminders move to an enabled phase after schedule changes.
- **Popup Skip advances the pending phase**: a popup click with the matching transition ID now advances the timer, while stale or missing IDs remain rejected.
- **Cross-platform release workflow startup**: macOS signing credentials are read from environment variables instead of being referenced directly in an `if` condition, allowing the Windows, Linux, and macOS jobs to start.
- **Release notes are versioned**: the workflow now verifies and attaches `releases/v<version>.md` to the draft release instead of generating a short automatic note.

### Changed
- Removed the long analytics/update bullets and the old v0.4.8 update section from `README.md`; tracker details remain documented in `SECURITY.md` and `docs/CONFIGURATION.md`.
- Updated download and platform wording for Windows, Linux, and macOS releases.

### Notes
- Tests: 53 passing (`npm test`).

## [0.4.8] - 2026-12-31

### Fixed
- **Reminder durations now follow the schedule**: popup and follow-up text in all nine locales uses `{{minutes}}` interpolation from the configured upcoming phase (`sitDurationMinutes`, `standDurationMinutes`, or `moveDurationMinutes`) instead of hard-coded 8- and 2-minute copy.
- **Awkward move prompt**: English now asks “Are you sitting down?” and the other locales use natural question wording for the same state.
- **Mini quick-panel overflow**: Japanese, Russian, Turkish, and Vietnamese now use compact notification labels (通知, Сигналы, Uyarılar, Nhắc nhở), and the quick-row gap tightened from 4px to 2px so every measured locale fits beside its switch.
- **Translation consistency**: polished grammar, register, spacing, and terminology across Spanish, Portuguese, Japanese, Korean, Chinese, Russian, Turkish, and Vietnamese.

### Changed
- Hard-coded static HTML fallback text no longer participates in locale application, preventing unresolved `{{minutes}}` tokens from appearing before a transition payload arrives.
- **Public release licensing**: SitStandGo is now source-available under the PolyForm Noncommercial License 1.0.0. Personal and other noncommercial use is permitted; commercial copying, redistribution, and resale require a separate written license.
- **Public repository cleanup**: removed obsolete prototype HTML pages, preview screenshots, legacy verification scripts, and stale release notes from the source tree.
- **Release automation**: the GitHub Actions workflow now assembles verified Windows, Linux, and macOS artifacts into a draft GitHub Release.

### Notes
- Tests: 44 passing (`npm test`).
- macOS and Linux builds remain in the GitHub Actions release workflow; this verification pass was Windows-only.

## [0.4.7] - 2026-12-31

### Changed
- **Smaller mini widget**: Box window 130×110 → **120×100** (ring 88 → 82 px, dot buttons 20 → 18 px, drag pads 90×9 px, quick panel 92×94 at 3 px offset); Circle window 120×120 → **96×96** (ring 112 → 88 px, hover pill at bottom 3 px with four 18 px dots). The widget takes less desktop room and distracts less from work.
- **Larger mini typography**: the SIT / STAND / MOVE phase label grew from a tiny 8 px caption to **10 px (Box) / 11 px (Circle)** with letter spacing tightened from 1.8 px to 1.2 px and line-height 1; the countdown is **23 px (Box) / 25 px (Circle)** (was 22 px); `.ring-center` gap 2 → 3 px.
- **Larger next-action cue**: when a phase finishes, the compact **SIT NOW / STAND NOW / MOVE NOW** text is **17 px (Box) / 18 px (Circle)** (was 15 px), so it no longer looks shrunken next to the phase label.
- **Circle hover lift**: while the Circle's hover/focus control pill is visible, the text block rises 5 px so the pill never touches the countdown; it returns to dead center when idle.
- **Long-label fit**: Spanish and Portuguese phase words (*Movimiento*, *Movimento*) drop the 1.2 px letter tracking in mini mode so they stay inside the ring at the new size.

### Notes
- Tests: 43 passing (`npm test`).
- macOS and Linux builds are produced via GitHub Actions; this change was built and verified on Windows only.

## [0.4.6] - 2026-12-31

### Added
- **Mini widget shape** setting (`miniShape`, `'box'` default or `'circle'`), selectable in full Settings. Switching shape while mini mode is active resizes the window immediately (Box 130×110, Circle 120×120). Added in all 9 locales.
- **Circle mode hover controls**: the four window controls (Enlarge, Reset, Minimize, Close) sit in a pill at the bottom of the circle, hidden and non-clickable until the pointer enters the widget or keyboard focus lands inside it.
- **Circle mode drag-to-move**: press and drag anywhere on the circle (4px threshold) to move the widget. Implemented with pointer events plus main-process cursor-delta IPC (`window:dragStart`, `window:dragMove`, `window:dragEnd`) so button clicks are never swallowed. Dragging does not trigger play/pause; a plain click still does.

### Fixed
- Four dark corner triangles on the box mini widget: the `.app` shell painted its own gradient with a 20px radius behind the 14px card. The shell is now transparent in mini mode and the card paints the theme gradient at 14px.

### Changed
- Box mini widget is again an opaque, readable rounded card (dark gradient or white in light theme) with the original ring treatment. The v0.4.5 fully transparent card made the widget hard to read in box mode; transparency is now only used by Circle mode, where the ring disc carries a strong translucent fill (`rgba(12,16,30,0.90)` dark, `rgba(255,255,255,0.94)` light).
- In Circle mode the quick-settings gear and box drag pads are hidden; the hover pill offers exactly the four window controls.

### Notes
- Tests: 42 passing (`npm test`).
- macOS and Linux packaging stays in the GitHub Actions release workflow; local verification for this release was Windows-only.

## [0.4.5] - 2026-12-31

### Added
- Clicking the mini widget ring (or the play control) while a phase transition is pending now confirms that action and starts the next phase's countdown at its configured duration (for example 45 minutes for a 45-minute sit phase).
- New master **Popup notifications** setting (`popupNotifications`, default `true`). When turned off, no floating popup, native notification, in-app popover, or follow-up popup is delivered. The timer still enters the pending transition, the mini widget shows the next action and shakes, and the tray stays actionable. Turning it off while pending clears the follow-up and closes open popups; turning it back on re-presents the reminder.
- Mini-mode quick settings panel: a new gear dot in the five-dot column opens a compact overlay with a **Notification sound** switch, the chime picker, and a **Pop-ups** switch. Mirrors and persists through the same `settings:set` path as full Settings. Added in all 9 locales.

### Changed
- Mini-mode card and app-shell surfaces are now fully transparent (no fill, border, shadow, or backdrop blur); the translucent ring disc and subtly shadowed icon column carry legibility over any wallpaper. Full mode keeps the glass card and gradient shell.
- Mini-mode dot column resized from four 24px dots to five 20px dots (1px gap) to fit the existing 130×110 window without clipping.

### Notes
- macOS and Linux packaging stays in the GitHub Actions release workflow; local verification for this release was Windows-only, as agreed for the final-launch pipeline.

## [0.4.4] - 2026-12-31

### Added
- macOS auto-update for Developer ID signed builds: `lib/update-policy.js` now reports a `mac` update kind, and `main.js` checks the running app's signature with `codesign` before allowing self-update. Unsigned and ad-hoc signed macOS builds stay on manual GitHub Releases updates.
- Optional macOS signing and notarization in the release workflow when Apple credentials are provided as repository secrets; builds stay unsigned when they are absent.
- Mini widget completion feedback: a brief transform-only shake when a phase finishes, skipped when the system prefers reduced motion.

### Changed
- The mini widget now names the phase the user is about to switch to while a reminder is pending (`SIT / NOW` after moving, `STAND / NOW` after sitting, `MOVE / NOW` after standing) with the matching phase color instead of showing the phase that just ended.
- Settings now labels the sound switch **Notification sound** and explains that turning it off keeps pop-ups visible but silent. Updated in all 9 locales; the underlying `audioChimes` setting is unchanged.

## [0.4.3] - 2026-12-31

### Added
- Linux AppImage self-update support through the existing electron-updater GitHub feed (`lib/update-policy.js`).
- Cross-platform release packaging configuration and a GitHub Actions workflow for Windows, Linux, and macOS artifacts.
- macOS template tray icons and a 512px packaging icon.

### Fixed
- Update dialogs are no longer attached to a hidden or minimized main window, so update prompts stay visible while the app is in the tray or mini mode.
- Documentation now reflects the real GitHub update feed, updater manifests, settings path, and cross-platform build requirements.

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
