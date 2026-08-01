# Testing

StandFit intentionally has **no automated test suite**. The interface surface is small (one main window, one popup, ~17 IPC channels, ~14 settings keys), and what it does is highly visual. Manual testing covers everything that matters more reliably than a unit test could, and the project has chosen to invest engineering effort in shipping a stable experience rather than a CI pipeline.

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
3. **Play** — clicking Play toggles the icon to Pause and starts the tick. The time text decrements once per second. The ring arc shrinks smoothly.
4. **Pause** — clicking Pause stops the tick; the icon reverts to Play. The current seconds value is preserved.
5. **Reset** — the active phase resets to its full duration (e.g. SIT → 20:00). The phase does not change.
6. **Skip** — the active phase advances to the next one (`SIT → STAND → MOVE → SIT`), the new phase auto-starts.
7. **Transition** — when a phase runs out, the in-app popover (or floating popup if enabled) appears. Clicking the confirm button advances and auto-starts. The bundled chime plays.
8. **Snooze** — clicking Snooze dismisses the popover. After the snooze duration elapses, the same transition re-fires.
9. **System tray** — the tray icon appears. Click toggles the window visibility. Right-click → Quit actually exits the process.
10. **Mini mode** — click the mini icon in the title bar; window collapses to 130×110. The 4 dots are clickable. The top dot expands back to full mode. The bottom dot (×) calls `window.close()` (which `mainWindow.on('close')` converts to hide-to-tray).
11. **Title bar X** — same as the mini dot ×: the window is hidden, the tray stays alive.
12. **Tray → Quit** — the process actually exits within ~500 ms.
13. **Settings** — open the panel (gear icon). All 14 settings persist across restart. The Test sound button plays the currently-selected chime.
14. **Theme toggle** — switching Theme = Light vs Dark swaps every CSS token in one frame.
15. **Daily cycle counter** — set `cyclesDate` to yesterday in the JSON file manually. Next launch resets `totalCompletedCycles` to 0 and updates `cyclesDate` to today.

Use **debug timer** for everything except step 8 (snooze duration is fixed at 5 min) and step 9. With debug on, you can fire a transition in ~20 seconds.

---

## Visual checks (10 minutes additional)

These verify the renderer looks right. They are mostly redundant on minor edits but easy to forget on bigger ones.

1. **Light theme card fills the window edge-to-edge.** The white card background fills the entire content area; you can see the desktop through the rounded corners.
2. **Mini mode dots are 24×24 px.** They sit on the right side, 4 px from the right edge. The expand dot at the top and close dot at the bottom have an 8 px gap from the ring (which is 88×88 on the left).
3. **Health quote** is visible in the empty area below "Cycles today", italic, low contrast. It rotates on each new visible show (launch, tray restore, settings panel close, etc.).
4. **Running animation** when the timer is on: the time text breathes (opacity 1→0.7→1 over 1500 ms) and the ring grows a phase-colored glow (drop-shadow 4-10 px) plus a 1.5 % scale pulse.

---

## Automated regression checks

What little automation exists:

- `node --check main.js && node --check preload.js && node --check settings-store.js` — Run before every release. The orchestrator already runs this on every fix batch.
- `node --check <inline-script>` from `index.html` — Not run automatically; the orchestrator's fixer verifies JS syntax as part of its batch.
- `npm run dist:portable` — Manual smoke test that the build pipeline still produces a working `.exe`.

That's it. No unit tests, no integration tests, no e2e tests. The total "test" surface is the 15-step manual suite above.

---

## Smoke-testing a built `.exe`

Quickest way to verify a `.exe` is alive:

1. Run it from a path with no spaces (avoid any `%PROGRAMFILES%` quoting issues during testing).
2. Watch the tray icon appear within 2 s.
3. Open Settings → Test sound. A chime plays.
4. Right-click → Quit. Verify the process exited (`tasklist | findstr StandFit` is empty).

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
5. Or, set the system to sleep (`Start → Power → Sleep`), wait 30 s, wake. Time should be re-anchored to `Date.now() + remaining*1000` so it tracks wall-clock from the wake moment.

If the timer counts up *faster* than wall-clock, `targetEpochTime` re-anchor isn't firing. Check `main.js`'s `powerMonitor.on('resume', ...)` handler.

---

## Reporting a test failure

Open a GitHub issue with:
- StandFit version (visible in the title bar as `vX.Y.Z`)
- Settings file (sanitized — remove any user-specific paths)
- Exact reproduction steps (which settings were on, what phase, what time)
- Expected vs actual behavior
- A screenshot or screencast (drag the mini player around first — visual bugs are easiest to diagnose from a recording)

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the full bug-report template.

<!-- SitStandGo · v0.3.6 -->
