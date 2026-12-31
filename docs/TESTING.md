# Testing

SitStandGo has a focused automated suite for reminder timing and lifecycle behavior, plus a short manual visual and packaging smoke test. The automated tests cover follow-up cadence, dismissal, notification fallback, stale action rejection, persistence, local-midnight rollover, sleep/resume, settings validation, and locale-key coverage.

This document describes **what** to test before every release and **how** to test it without spending more than 15 minutes.

---

## When to run the manual suite

Run the full suite before:

- Tagging a release (`git tag -a v0.x.y`)
- Cutting a binary (`npm run dist` or `npm run dist:portable`)
- Merging a pull request that changes `main.js` or the IPC surface

You don't need to run it on every code change — the debug timer makes spot checks fast.

---

## The 10-minute regression suite

1. **Cold launch** — open the dev release. Window is full mode (380×540). No OS title bar. Rounded corners are transparent (you see the desktop through them).
2. **Ring render** — the ring shows a `SIT` / `Stand` / `Move` label, a time text, and a colored progress arc. The phase label color matches the ring stroke color.
3. **Play** — clicking Play toggles the icon to Pause and starts the tick. The time text decrements once per second. The ring arc fills smoothly as the phase elapses.
4. **Pause** — clicking Pause stops the tick; the icon reverts to Play. The current seconds value is preserved.
5. **Reset** — the active phase resets to its full duration (e.g. SIT → 20:00). The phase does not change.
6. **Skip** — the active phase advances to the next one (`SIT → STAND → MOVE → SIT`), the new phase auto-starts.
7. **Transition** — when a phase runs out, the in-app popover (or floating popup if enabled) appears. Clicking the confirm button advances and auto-starts. The bundled chime plays.
8. **Snooze** — clicking Snooze dismisses the prompt and schedules the same transition again after the snooze duration.
9. **Unanswered reminder** — with repeats enabled, dismiss or close every visible reminder channel without choosing an action. The pending reminder must return on the configured interval and keep the same transition state. With repeats disabled, it must remain pending without scheduling another unsolicited presentation.
10. **Reminder settings** — set each repeat interval to a whole number from 1 to 60, apply it, and verify the pending reminder's next follow-up is rescheduled. Enter 0, 61, or a decimal and confirm the value is rejected. Turn repeats off and confirm the inputs disable and no new follow-up is scheduled.
11. **System tray** — the tray icon appears. Click toggles the window visibility. With a reminder pending, the tray tooltip says action is needed and its menu exposes confirm, snooze, skip, reset, and open. Right-click → Quit actually exits the process.
12. **Mini mode** — click the mini icon in the title bar; the window collapses to 120×100 (Box) or 96×96 (Circle). In Box the five dots are visible; in Circle hover the disc to reveal Enlarge / Reset / Minimize / Close and drag the disc to move it. The top dot expands back to full mode. The bottom dot (×) calls `window.close()` (which `mainWindow.on('close')` converts to hide-to-tray).
    - With **Pin mini timer on top** enabled, press Windows + D / Minimize All: the widget must remain visible. Use its own minimize dot: it must still minimize and stay minimized until restored from the tray.
    - When the timer finishes in mini mode, the ring must stay 82×82 (Box) / 88×88 (Circle) and the widget must show the compact **NOW** cue (17 px Box / 18 px Circle) instead of a clipped countdown.
13. **Title bar X** — same as the mini dot ×: the window is hidden and the tray stays alive.
14. **Tray → Quit** — the process actually exits within ~500 ms.
15. **Settings** — open the panel (gear icon). Settings persist across restart. The Test sound button plays the currently selected chime.
16. **Custom schedule** — set Sit / Stand / Move to valid whole-minute values, click Apply, and confirm the active phase resets to the new duration. Click Reset and confirm the configured defaults return.
17. **Schedule validation** — enter 0, 241, or a decimal value. Apply must refuse the change and show the validation message.
18. **Theme toggle** — switching Theme = Light vs Dark swaps every CSS token in one frame.
19. **Daily cycle counter** — set `cyclesDate` to yesterday while the app is open, or wait through local midnight with a running timer. The count resets to zero before the next completed-cycle increment.
20. **Restart recovery** — start, pause, or leave a reminder pending, then quit and relaunch. The running timer consumes elapsed wall-clock time, a paused timer stays paused, and a pending reminder returns as actionable.

Use **debug timer** for schedule and transition checks; set repeat intervals to 1 minute for follow-up checks. Snooze duration remains fixed at 5 minutes. With debug on, a phase transition can fire in about 20 seconds.

---

## Visual checks (10 minutes additional)

These verify the renderer looks right. They are mostly redundant on minor edits but easy to forget on bigger ones.

1. **Light theme card fills the window edge-to-edge.** The white card background fills the entire content area; you can see the desktop through the rounded corners.
2. **Mini mode dots are 18×18 px** (v0.4.7). They sit in a column on the right side, 3 px from the right edge, beside the 82×82 Box ring.
3. **Health quote** is visible in the empty area below "Cycles today", italic, low contrast. It rotates on each new visible show (launch, tray restore, settings panel close, etc.).
4. **Running animation** when the timer is on: the time text breathes (opacity 1→0.7→1 over 1500 ms) and the ring grows a phase-colored glow (drop-shadow 4-10 px) plus a 1.5 % scale pulse.

---

## Automated regression checks

Run the automated suite before every release:

- `npm test` — runs 44 tests across policy helpers, an Electron-mocked integration harness, mini-widget window behavior checks, and updater eligibility checks.
- `node --check main.js`, `node --check preload.js`, `node --check settings-store.js`, `node --check lib/reminder-policy.js`, and `node --check lib/update-policy.js` — syntax checks for the main-process modules.
- Inline-script parsing for `index.html` and `popup.html` — verifies that each embedded script compiles.
- `npm run dist` — builds the portable EXE, x64 installer, updater metadata, and blockmap.

The automated suite does not replace the visual and installer smoke tests. There is no browser-driven end-to-end suite.

---

## Smoke-testing a built `.exe`

Quickest way to verify a `.exe` is alive:

1. Run it from a path with no spaces (avoid any `%PROGRAMFILES%` quoting issues during testing).
2. Watch the tray icon appear within 2 s.
3. Open Settings → Test sound. A chime plays.
4. Right-click → Quit. Verify the process exited (`tasklist | findstr SitStandGo` is empty).

If anything looks wrong, the dev console is your friend:

```powershell
node_modules\.bin\electron.cmd . --enable-logging
```

This dumps the Main process logs to stdout, including any unhandled promise rejections or IPC errors.

---

## Drift / sleep-wake testing

A subtle bug that the dev-mode loop doesn't catch: timer drift across long sessions or after sleep.

To test:

1. Open the dev release. Start the timer.
2. Note the time remaining (e.g. 19:42).
3. Wait 5 minutes (during which the system has not been used).
4. The timer should still read 19:42 − 5:00 = 14:42 ± 1 second. (The 1-second tick + drift correction means we expect within ~1 s.)
5. Or, set the system to sleep (`Start → Power → Sleep`), wait 30 s, and wake. A running countdown must pause at its pre-sleep value and resume from that value on wake. A long sleep must not create a stale multi-hour reminder.
6. Leave a reminder unanswered and put the system to sleep past its follow-up deadline. On wake, the pending reminder appears at most once and retains its action controls.

If a running timer jumps forward across sleep instead of resuming from its paused value, inspect the `powerMonitor` suspend/resume handlers and the `freezeRemainingSeconds` / `resumeTargetEpochTime` helpers.

---

## Reporting a test failure

Open a GitHub issue with:
- SitStandGo version (visible in the title bar as `vX.Y.Z`)
- Settings file (sanitized — remove any user-specific paths)
- Exact reproduction steps (which settings were on, what phase, what time)
- Expected vs actual behavior
- A screenshot or screencast (drag the mini player around first — visual bugs are easiest to diagnose from a recording)

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the full bug-report template.

<!-- SitStandGo · v0.4.9 -->
