<a id="readme-top"></a>

<div align="center">

<img src="build/icon.png" alt="SitStandGo icon" width="128" />

# SitStandGo

### Remember to stand up, even when you're deep in work.

A small desktop timer that reminds you when to sit, stand, and move.<br>
**Free for personal use. No account. No subscription.**

[![Release][release-shield]][release-link]
[![Release date][release-date-shield]][release-link]
[![Platforms][platform-shield]][platform-link]
[![License][license-shield]][license-link]
[![GitHub stars][stars-shield]][stars-link]
[![GitHub issues][issues-shield]][issues-link]

[Settings guide][settings-link] · [Release notes][release-notes-link] · [Report Bug][github-issues-link] · [Request Feature][github-issues-link]

[![Download SitStandGo v0.4.9][download-shield]][download-link]

</div>

---

#### 📚 Table of Contents

- [💡 The problem is not knowing](#problem-is-not-knowing)
- [🔁 The routine, without the mental overhead](#routine-without-mental-overhead)
- [⏰ Missed reminders come back](#missed-reminders-come-back)
- [✨ What you get](#what-you-get)
- [🖼 See it in action](#see-it-in-action)
- [📦 Download and installation](#download-and-installation)
  - [Start your first cycle](#start-your-first-cycle)
  - [Before you install](#before-you-install)
- [🖥 Built for desktop work](#built-for-desktop-work)
- [🗺 What comes next](#what-comes-next)
- [🤝 Contributing](#contributing)
- [🔗 Links](#links)
  - [Documentation](#documentation)
  - [Community](#community)
- [📝 License](#license)

<a id="problem-is-not-knowing"></a>

## 💡 The problem is not knowing

You already know you should not sit in one position all day. You have probably read the advice, saved the routine, or bought the standing desk.

The hard part is doing it while work is pulling you in.

You close a reminder because you are halfway through a call. The call ends, your inbox opens, and an hour disappears before you remember the desk is still down. Or you stand up for a minute, get distracted, and never start the next part of the routine.

**SitStandGo closes that gap.**

It keeps the next transition in front of you, asks again when you miss a reminder, and starts the next countdown when you confirm what you actually did.

No spreadsheet. No account. No elaborate wellness dashboard. Just a timer that behaves like a useful part of your desk.

[![][back-to-top]](#readme-top)

<a id="routine-without-mental-overhead"></a>

## 🔁 The routine, without the mental overhead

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

[![][back-to-top]](#readme-top)

<a id="missed-reminders-come-back"></a>

## ⏰ Missed reminders come back

Dismissing a popup by accident should not quietly end the reminder for the rest of the day.

When a reminder is waiting and you do not choose an action, SitStandGo repeats it. The defaults are:

| Reminder waiting | Default follow-up |
|---|---:|
| **Stand Now** after sitting | Every 5 minutes |
| **Move Now** after standing | Every 2 minutes |
| **Sit Now** after moving | Every 5 minutes |

You can change each interval in Settings or turn repeat reminders off completely.

This is the difference between a notification and a reminder that understands human attention. A quick dismissal is treated as a missed prompt, not a completed action.

[![][back-to-top]](#readme-top)

<a id="what-you-get"></a>

## ✨ What you get

- [x] ⏱ **A timer that stays accurate**
  - Customize the sitting, standing, and moving durations.
  - Set any phase to `0` to skip it. A simple sit-and-stand routine can run with moving disabled.
  - Pause, resume, reset, or skip from the app.
  - Keep counting accurately while the window is minimized.
  - Pause with the computer when it sleeps, then resume cleanly.
  - Restore your timer and pending state after closing or restarting the app.
  - See how many cycles you have completed since local midnight.
- [x] 🔔 **Reminders that fit the moment**
  - Receive a floating popup, an in-app reminder, or a desktop notification fallback.
  - Confirm, snooze, or skip from the reminder.
  - Repeat unanswered reminders on separate sitting, standing, and moving cadences.
  - Switch popup notifications on or off in Settings or from the mini widget.
  - Use silent reminders when you want the popup without the sound.
  - Choose a chime from 12 built-in sounds and preview it before saving.
  - Control sound and popup behavior without opening the full settings screen.
- [x] 🪟 **A desktop widget that stays out of the way**
  - **Box widget:** `120 x 100`, a compact fixed shape with the controls visible.
  - **Circle widget:** `96 x 96`, an even smaller footprint with controls on hover.
  - Pin the timer above your normal work and drag it wherever you want it.
  - Enlarge back to the full timer, or reset, minimize, and close it.
  - Adjust widget opacity.
  - Show the action that comes next: **Stand Now**, **Sit Now**, or **Move Now**.
  - Start that pending action by clicking the widget's ring or play control.
  - Use the subtle completion shake that respects your system's reduced-motion setting.
- [x] 🖥 **A full timer when you want the larger view**
  - Large circular progress ring.
  - Current phase and remaining time.
  - Play, pause, reset, and skip controls.
  - Daily completed-cycle count.
  - Light and dark themes.
  - Interface translations in nine languages.
- [x] 🔒 **Local settings and a clean account story**
  - No sign-up and no login.
  - No cloud sync and no user profile.
  - Settings and timer state stay on your computer.
  - Automatic update checks are available for the Windows installer, Linux AppImage, and signed macOS builds.
  - Network activity and app privacy are documented in [SECURITY.md](SECURITY.md).

All three phases cannot be set to zero at the same time.

The circle widget keeps its controls nearby without forcing them into the center of the timer. Hover over it to reveal enlarge, reset, minimize, and close.

[![][back-to-top]](#readme-top)

<a id="see-it-in-action"></a>

## 🖼 See it in action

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

[![][back-to-top]](#readme-top)

<a id="download-and-installation"></a>

## 📦 Download and installation

To install SitStandGo, download the build for your computer:

[![Download SitStandGo v0.4.9][download-shield]][download-link]

All current builds are **v0.4.9**.

| System | Download | Updates | Notes |
|---|---|---|---|
| Windows x64 | [Installer](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64.exe) | In-app | Recommended for normal use |
| Windows x64 | [Portable EXE](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-portable.exe) | Manual | Run without a traditional install |
| macOS Apple silicon | [DMG](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-arm64-mac.dmg) | Manual | For M-series Macs |
| macOS Intel | [DMG](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x64-mac.dmg) | Manual | For older Intel Macs |
| Linux x64 | [AppImage](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-x86_64.AppImage) | In-app | Make it executable before launching |
| Debian / Ubuntu x64 | [DEB](https://github.com/xenstar/sitstandgo/releases/download/v0.4.9/SitStandGo-0.4.9-amd64.deb) | Manual | Installs through your package manager |

<a id="start-your-first-cycle"></a>

### 🚀 Start your first cycle

1. Download the build for your computer from the links above.
2. Open SitStandGo.
3. Sit down and press **Play**.
4. Let the default 20-8-2 routine run.
5. When a reminder appears, complete the action and click the matching button.
6. If you get pulled away, leave the reminder unanswered. SitStandGo will bring it back.

You do not need to configure anything before the first cycle. The defaults are ready to use.

<a id="before-you-install"></a>

### ⚠ Before you install

- **Windows** may show a SmartScreen warning because the current installer is unsigned.
- **macOS** may block the current unsigned build. Open it through System Settings if macOS asks for confirmation. Automatic self-update is enabled only for signed macOS builds, so this release uses manual updates.
- **Linux AppImage** needs executable permission. You can enable it from your file manager or run `chmod +x SitStandGo-0.4.9-x86_64.AppImage`.

[![][back-to-top]](#readme-top)

<a id="built-for-desktop-work"></a>

## 🖥 Built for desktop work

SitStandGo is an Electron app available for Windows, Linux, and macOS.

It is intentionally small in scope. The app should sit beside your work, not become another place where you manage tasks. The timer, reminder flow, settings, and widget behavior are the product.

The current release includes the cross-platform packages, automatic update paths where the package can support them, nine language translations, and the accumulated fixes documented in the [v0.4.9 release notes](releases/v0.4.9.md).

[![][back-to-top]](#readme-top)

<a id="what-comes-next"></a>

## 🗺 What comes next

These are planned improvements, not features in v0.4.9.

- [ ] 📊 **Progress history and reports**
  - A history of time spent sitting, standing, and moving.
  - Daily, weekly, and monthly summaries.
  - Standing streaks and longer-term progress views.
- [ ] 📱 **Mobile companions**
  - An Android app.
  - An iPhone app.

The current app shows completed cycles for the current day. Detailed history and reports are the next step.

The desktop reminder loop comes first. Mobile versions remain on the wish list.

[![][back-to-top]](#readme-top)

<a id="contributing"></a>

## 🤝 Contributing

Found a bug or have a use case the timer should handle? [Open an issue][github-issues-link].

Want to help with code, translations, testing, or platform packaging? Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Security problems should follow the private reporting process in [SECURITY.md](SECURITY.md), not the public issue tracker.

[![PRs Welcome][pr-welcome-shield]][pr-welcome-link]

[![Contributors][contributors-image]][contributors-link]

[![][back-to-top]](#readme-top)

<a id="links"></a>

## 🔗 Links

### Documentation

- [Settings and configuration guide][settings-link]
- [v0.4.9 release notes][release-notes-link]
- [All releases][release-link]
- [Privacy and network activity](SECURITY.md)
- [Contributing guide](CONTRIBUTING.md)

### Community

- [Report a bug][github-issues-link]
- [Request a feature][github-issues-link]
- [GitHub issues][issues-link]
- [GitHub stars][stars-link]

[![][back-to-top]](#readme-top)

---

<a id="license"></a>

#### 📝 License

SitStandGo is **source-available** under the [PolyForm Noncommercial License 1.0.0](LICENSE).

You may inspect, run, modify, and share the software for permitted personal and other noncommercial purposes. Commercial use, commercial redistribution, resale, or offering SitStandGo as a paid product or service is not permitted without a separate written license.

This is not an OSI-approved open-source license because it restricts commercial use.

[back-to-top]: https://img.shields.io/badge/-BACK_TO_TOP-black?style=flat-square
[contributors-image]: https://contrib.rocks/image?repo=xenstar%2Fsitstandgo
[contributors-link]: https://github.com/xenstar/sitstandgo/graphs/contributors
[download-link]: https://github.com/xenstar/sitstandgo/releases/latest
[download-shield]: https://img.shields.io/badge/Download-SitStandGo%20v0.4.9-369eff?logo=github&labelColor=black&style=for-the-badge
[github-issues-link]: https://github.com/xenstar/sitstandgo/issues/new
[issues-link]: https://github.com/xenstar/sitstandgo/issues
[issues-shield]: https://img.shields.io/github/issues/xenstar/sitstandgo?color=ff80eb&labelColor=black&style=flat-square
[license-link]: ./LICENSE
[license-shield]: https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-white?labelColor=black&style=flat-square
[platform-link]: #download-and-installation
[platform-shield]: https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-369eff?labelColor=black&style=flat-square
[pr-welcome-link]: https://github.com/xenstar/sitstandgo/blob/main/CONTRIBUTING.md
[pr-welcome-shield]: https://img.shields.io/badge/PRs-welcome-ffcb47?labelColor=black&style=for-the-badge
[release-date-shield]: https://img.shields.io/github/release-date/xenstar/sitstandgo?labelColor=black&style=flat-square
[release-link]: https://github.com/xenstar/sitstandgo/releases
[release-notes-link]: ./releases/v0.4.9.md
[release-shield]: https://img.shields.io/github/v/release/xenstar/sitstandgo?logo=github&color=369eff&labelColor=black&style=flat-square
[settings-link]: ./docs/CONFIGURATION.md
[stars-link]: https://github.com/xenstar/sitstandgo/stargazers
[stars-shield]: https://img.shields.io/github/stars/xenstar/sitstandgo?color=ffcb47&labelColor=black&style=flat-square
