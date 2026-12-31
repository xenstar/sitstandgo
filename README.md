<div align="center">

# SitStandGo

### Remember to stand up, even when you're deep in work.

A small desktop timer that reminds you when to sit, stand, and move.<br>
**Free for personal use. No account. No subscription.**

[![Download SitStandGo](https://img.shields.io/badge/Download-SitStandGo%20v0.4.9-2563eb?style=for-the-badge&logo=github&logoColor=white)](https://github.com/xenstar/sitstandgo/releases/latest)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-16a34a?style=for-the-badge)](LICENSE)

**Windows** [Installer](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64.exe) · [Portable](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-portable.exe)<br>
**macOS** [Apple silicon](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-arm64-mac.dmg) · [Intel](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64-mac.dmg)<br>
**Linux** [AppImage](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x86_64.AppImage) · [Debian / Ubuntu](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-amd64.deb)

[How it helps](#the-problem-is-not-knowing) · [Features](#what-you-get) · [Screenshots](#see-it-in-action) · [Download guide](#choose-the-right-build) · [Roadmap](#what-comes-next)

</div>

---

## The problem is not knowing

You already know you should not sit in one position all day. You have probably read the advice, saved the routine, or bought the standing desk.

The hard part is doing it while work is pulling you in.

You close a reminder because you are halfway through a call. The call ends, your inbox opens, and an hour disappears before you remember the desk is still down. Or you stand up for a minute, get distracted, and never start the next part of the routine.

**SitStandGo closes that gap.**

It keeps the next transition in front of you, asks again when you miss a reminder, and starts the next countdown when you confirm what you actually did.

No spreadsheet. No account. No elaborate wellness dashboard. Just a timer that behaves like a useful part of your desk.

## The routine, without the mental overhead

The default rhythm is the familiar **20-8-2** standing desk cycle:

```text
20 minutes sitting  ->  8 minutes standing  ->  2 minutes moving  ->  repeat
```

At the end of a phase, SitStandGo tells you what comes next.

1. Finish sitting and receive **Stand Now**.
2. Raise your desk, then click **Stand Now** to begin the standing countdown.
3. Finish standing and receive **Move Now**.
4. Stand up, walk, or stretch, then click **Move Now** to begin the movement break.
5. Finish moving and receive **Sit Now**.
6. Sit down and click **Sit Now** to begin the next cycle.

The order matters. The timer does not assume you completed an action just because a notification disappeared. The next phase starts when you tell the app it started.

That makes the widget honest. If your desk is still down, it does not show a standing countdown that you never earned.

## Missed reminders come back

Dismissing a popup by accident should not quietly end the reminder for the rest of the day.

When a reminder is waiting and you do not choose an action, SitStandGo repeats it. The defaults are:

| Reminder waiting | Default follow-up |
|---|---:|
| **Stand Now** after sitting | Every 5 minutes |
| **Move Now** after standing | Every 2 minutes |
| **Sit Now** after moving | Every 5 minutes |

You can change each interval in Settings or turn repeat reminders off completely.

This is the difference between a notification and a reminder that understands human attention. A quick dismissal is treated as a missed prompt, not a completed action.

## What you get

### A timer that stays accurate

- Customize the sitting, standing, and moving durations.
- Set any phase to `0` to skip it. A simple sit-and-stand routine can run with moving disabled.
- Pause, resume, reset, or skip from the app.
- Keep counting accurately while the window is minimized.
- Pause with the computer when it sleeps, then resume cleanly.
- Restore your timer and pending state after closing or restarting the app.
- See how many cycles you have completed since local midnight.

All three phases cannot be set to zero at the same time.

### Reminders that fit the moment

- Receive a floating popup, an in-app reminder, or a desktop notification fallback.
- Confirm, snooze, or skip from the reminder.
- Repeat unanswered reminders on separate sitting, standing, and moving cadences.
- Switch popup notifications on or off in Settings or from the mini widget.
- Use silent reminders when you want the popup without the sound.
- Choose a chime from 12 built-in sounds and preview it before saving.
- Control sound and popup behavior without opening the full settings screen.

### A desktop widget that stays out of the way

Choose the shape that suits your desktop.

| Mode | Size | Designed for |
|---|---|---|
| **Box widget** | 120 x 100 | A compact fixed shape with the controls visible |
| **Circle widget** | 96 x 96 | An even smaller footprint with controls on hover |

Both widget modes support:

- Pinning the timer above your normal work.
- Dragging the widget wherever you want it.
- Enlarging back to the full timer.
- Resetting, minimizing, and closing.
- Adjusting widget opacity.
- Showing the action that comes next: **Stand Now**, **Sit Now**, or **Move Now**.
- Starting that pending action by clicking the widget's ring or play control.
- A subtle completion shake that respects your system's reduced-motion setting.

The circle widget keeps its controls nearby without forcing them into the center of the timer. Hover over it to reveal enlarge, reset, minimize, and close.

### A full timer when you want the larger view

- Large circular progress ring.
- Current phase and remaining time.
- Play, pause, reset, and skip controls.
- Daily completed-cycle count.
- Light and dark themes.
- Interface translations in nine languages.

### Local settings and a clean account story

- No sign-up and no login.
- No cloud sync and no user profile.
- Settings and timer state stay on your computer.
- Automatic update checks are available for the Windows installer, Linux AppImage, and signed macOS builds.
- Network activity and app privacy are documented in [SECURITY.md](SECURITY.md).

## See it in action

| Mini timer | Floating reminder |
|---|---|
| ![SitStandGo mini timer showing the time left in the current phase](docs/screenshots/mini-mode.png) | ![SitStandGo floating reminder with actions for the next phase](docs/screenshots/floating-popup.png) |

<details>
<summary><strong>Open the full timer and settings screenshots</strong></summary>

<br>

| Full timer | Settings |
|---|---|
| ![SitStandGo full timer with a progress ring and daily cycle count](docs/screenshots/full-mode.png) | ![SitStandGo settings with timer, reminder, sound, and appearance controls](docs/screenshots/settings.png) |

The full view gives the current phase room to breathe. Settings keeps the routine configurable without putting every control in front of you during work.

</details>

## Start your first cycle

1. Download the build for your computer from the links at the top of this page.
2. Open SitStandGo.
3. Sit down and press **Play**.
4. Let the default 20-8-2 routine run.
5. When a reminder appears, complete the action and click the matching button.
6. If you get pulled away, leave the reminder unanswered. SitStandGo will bring it back.

You do not need to configure anything before the first cycle. The defaults are ready to use.

## Choose the right build

All current builds are **v0.4.9**.

| System | Download | Updates | Notes |
|---|---|---|---|
| Windows x64 | [Installer](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64.exe) | In-app | Recommended for normal use |
| Windows x64 | [Portable EXE](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-portable.exe) | Manual | Run without a traditional install |
| macOS Apple silicon | [DMG](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-arm64-mac.dmg) | Manual | For M-series Macs |
| macOS Intel | [DMG](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64-mac.dmg) | Manual | For older Intel Macs |
| Linux x64 | [AppImage](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x86_64.AppImage) | In-app | Make it executable before launching |
| Debian / Ubuntu x64 | [DEB](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-amd64.deb) | Manual | Installs through your package manager |

### Before you install

- **Windows** may show a SmartScreen warning because the current installer is unsigned.
- **macOS** may block the current unsigned build. Open it through System Settings if macOS asks for confirmation. Automatic self-update is enabled only for signed macOS builds, so this release uses manual updates.
- **Linux AppImage** needs executable permission. You can enable it from your file manager or run `chmod +x SitStandGo-0.4.9-x86_64.AppImage`.

Useful links:

- [v0.4.9 release notes](releases/v0.4.9.md)
- [Settings and configuration guide](docs/CONFIGURATION.md)
- [Privacy and network activity](SECURITY.md)
- [All releases](https://github.com/xenstar/sitstandgo/releases)

## Built for desktop work

SitStandGo is an Electron app available for Windows, Linux, and macOS.

It is intentionally small in scope. The app should sit beside your work, not become another place where you manage tasks. The timer, reminder flow, settings, and widget behavior are the product.

The current release includes the cross-platform packages, automatic update paths where the package can support them, nine language translations, and the accumulated fixes documented in the [v0.4.9 release notes](releases/v0.4.9.md).

## What comes next

These are planned improvements, not features in v0.4.9.

### Progress history and reports

- A history of time spent sitting, standing, and moving.
- Daily, weekly, and monthly summaries.
- Standing streaks and longer-term progress views.

The current app shows completed cycles for the current day. Detailed history and reports are the next step.

### Mobile companions

- An Android app.
- An iPhone app.

The desktop reminder loop comes first. Mobile versions remain on the wish list.

## Feedback and contributions

Found a bug or have a use case the timer should handle? [Open an issue](https://github.com/xenstar/sitstandgo/issues/new).

Want to help with code, translations, testing, or platform packaging? Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Security problems should follow the private reporting process in [SECURITY.md](SECURITY.md), not the public issue tracker.

## License

SitStandGo is **source-available** under the [PolyForm Noncommercial License 1.0.0](LICENSE).

You may inspect, run, modify, and share the software for permitted personal and other noncommercial purposes. Commercial use, commercial redistribution, resale, or offering SitStandGo as a paid product or service is not permitted without a separate written license.

This is not an OSI-approved open-source license because it restricts commercial use.
