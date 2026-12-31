<div align="center">

# 🪑 SitStandGo

### A small Windows app that reminds you when to **sit**, **stand**, and **move**.

**Built for the 20-8-2 standing desk rule:** 20 minutes sitting · 8 minutes standing · 2 minutes moving.

<br/>

[![Download](https://img.shields.io/badge/Download-Windows%20App-2563eb?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/xenstar/sitstandgo/releases/latest)
[![Version](https://img.shields.io/badge/version-0.4.8-7c3aed?style=for-the-badge)](https://github.com/xenstar/sitstandgo/releases/latest)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-16a34a?style=for-the-badge)](#license)

<br/>

[Why I built this](#why-i-built-this) · [Screenshots](#screenshots) · [20-8-2 Rule](#what-is-the-20-8-2-rule) · [Features](#features) · [Download](#download)

</div>

---

## 💡 Why I built this

Recently I bought a standing desk.

Most of us already understand the concept: sitting all day is not great, standing all day is not the answer either, and moving a little during work is important.

But when it comes to action, there is a simple problem: **there is usually nothing reminding us to actually do it.**

When I was focused on work, my desk just stayed in one position for hours. I would remember the idea later, but not at the moment when I needed to stand or move.

That's why I built **SitStandGo**.

It reminds me when to sit, when to stand, and when to take 2 minutes to move around. Nothing complicated. No account. No dashboard. Just a small desktop app that turns the 20-8-2 idea into a real habit while I work.

---

## 📸 Screenshots

| Full timer | Settings |
|---|---|
| ![SitStandGo full timer](docs/screenshots/full-mode.png) | ![SitStandGo settings](docs/screenshots/settings.png) |

| Mini mode | Floating reminder |
|---|---|
| ![SitStandGo mini mode](docs/screenshots/mini-mode.png) | ![SitStandGo floating popup](docs/screenshots/floating-popup.png) |

---

## 🧠 What is the 20-8-2 rule?

The **20-8-2 rule** is a practical standing desk rhythm often associated with Cornell ergonomics researcher **Dr. Alan Hedge**:

- 🪑 **20 minutes** sitting
- 🧍 **8 minutes** standing
- 🚶 **2 minutes** moving, walking, or stretching

Then repeat.

The exact numbers are not meant to be a medical prescription. The main idea is simple: **do not stay static for too long**. Sitting all day is not good, but standing still all day is not the answer either. The useful part is the cycle: sit, stand, move, repeat.

Cornell's ergonomics guidance puts it clearly:

> "Simply standing is insufficient. Movement is important to get blood circulation through the muscles."
>
> — Alan Hedge, Cornell University Ergonomics Web

Useful references:

- Cornell CUErgo Sit-Stand Working Programs: https://ergo.human.cornell.edu/CUESitStandPrograms.html
- Cornell CUErgo Sitting and Standing: https://ergo.human.cornell.edu/CUESitStand.html
- Hbada 20-8-2 overview: https://hbada.com/blogs/hbada-blogs/what-is-the-20-8-2-rule-everything-you-need-to-know-about-healthier-sitting-and-productive-work

---

## ✅ What SitStandGo does

SitStandGo turns the 20-8-2 idea into a simple desktop reminder.

```text
20 minutes sitting  →  8 minutes standing  →  2 minutes moving  →  repeat
```

When each phase ends, the app reminds you what to do next.

You can confirm, snooze, skip, reset, or switch to the small mini timer if you do not want the full window on screen.

---

## ✨ Features

### 🆕 What's new in v0.4.8

- **Reminder copy matches your schedule** — popup and follow-up messages now use your configured standing and moving durations instead of always saying 8 and 2 minutes.
- **Translation cleanup** — corrected awkward and inconsistent wording across all nine languages, including the English “Are you sitting down?” prompt.
- **Mini quick-panel fit** — shortened the Japanese, Russian, Turkish, and Vietnamese notification labels so the controls fit cleanly inside the compact widget.
- **Public release preparation** — the source is now published under the PolyForm Noncommercial License 1.0.0, and GitHub Actions prepares draft Windows, Linux, and macOS releases.
- **Still there from v0.4.7** — compact Box (120×100) and Circle (96×96) widgets with larger phase labels, countdowns, and next-action cues.
- **Still there from v0.4.6** — Box or Circle shape setting, circle hover controls, drag-to-move in circle mode, and clean box corners.
- **Still there from v0.4.5** — tap the next action to start it, the **Popup notifications** master switch, and the mini quick-settings panel.

### ⏱️ Core timer

- Default 20-8-2 cycle with customizable sit, stand, and move durations
- Drift-free countdown that stays accurate while minimized
- Daily completed-cycle counter
- Pause, resume, reset, and skip controls

### 🔔 Reminders

- Floating popup reminder
- In-app reminder
- Windows notification fallback
- Snooze option
- Confirm button for each phase
- Audio chimes
- 12 built-in sounds
- Test sound button in settings

### 🖥️ Full mode

- Large circular progress ring
- Current phase and remaining time
- Play / pause, reset, and skip buttons
- Daily cycle count
- Small health quote at the bottom
- Dark and light theme

### 🪟 Mini mode

- Compact timer
- Small circular progress ring
- Expand, reset, minimize, and close buttons
- Adjustable opacity
- Optional always-on-top behavior
- Designed so the buttons stay clickable on Windows frameless windows


### 🔒 Privacy

- No account
- No cloud sync
- Settings are stored locally on your computer
- Anonymous usage analytics (pageviews, app launches, a 15-minute heartbeat, and phase transitions) are sent to the self-hosted Umami tracker at `git.s99corp.com` by default. No account identifiers or settings are included.
- Set `analyticsEnabled` to `false` in `%APPDATA%\SitStandGo\settings.json` to stop the custom renderer events. The Umami tracker script still loads and records a pageview unless it is removed from the build.
- Installed builds contact GitHub Releases to check for and download app updates.

---

## 🗺️ Roadmap

Here is what I would like to add over the coming versions. These are plans, not promises — just the next things I want to work on.

### 📊 Report and Track Progress

- **Report feature** — a place where you can see the complete report of your sitting, standing, and moving history.
- **Track progress** — view daily, weekly, and monthly statistics. See your standing streaks and celebrate your health wins.

### 🌐 More platforms

SitStandGo is available for Windows today. Linux and macOS builds are prepared for the next release, with mobile versions still on the wish list.

- **Android** app
- **iPhone** app

If you would like to help with one of these, the codebase is intentionally small and most of the timer logic lives in one file. The hard part for mobile is mostly the tray, icon, and notifications — not the timer itself.

---

## ⬇️ Download

Download the latest Windows build here:

**https://github.com/xenstar/sitstandgo/releases/latest**

> Note: the app is currently unsigned, so Windows SmartScreen may show a warning on first launch.

---

## 📄 License

SitStandGo is **source-available** under the [PolyForm Noncommercial License 1.0.0](LICENSE).

You may inspect, run, modify, and share the software for permitted personal and other noncommercial purposes. Commercial use, commercial redistribution, resale, or offering SitStandGo as a paid product or service is not permitted without a separate written license.

This is not an OSI-approved open-source license because it restricts commercial use.



