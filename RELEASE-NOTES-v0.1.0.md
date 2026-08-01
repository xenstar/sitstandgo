# StandFit v0.1.0 — Initial Release

The first public release of StandFit, a free and open-source Windows reminder for the Cornell 20-8-2 standing-desk rule.

## ✨ What's inside

- **Drift-free 20-8-2 cycle** (20 min sit / 8 min stand / 2 min move) — timer runs in Electron's Main process using absolute clock time, immune to Chromium background throttling.
- **Confirm-at-transition** — every phase change shows a toast / popover / floating window with **"I'm standing"**, **"Snooze 5m"**, and **"Skip"** buttons. The next phase auto-starts on confirm.
- **Mini mode** — a 220×260 desktop widget view with optional **always-on-top** pinning.
- **Floating on-screen popup window** — works even when StandFit is hidden in the tray.
- **Window opacity slider** (50%-100%).
- **Dark / light theme** with glassmorphism UI and animated SVG progress ring.
- **Two-tone chime** + Windows system sound fallback.
- **Persistence** to `%APPDATA%\standfit\settings.json` (zero external dependencies).
- **Debug mode** (20s/8s/2s) for fast verification.

## 📦 Downloads

Choose what works for you:

| File | Use it if you want |
|---|---|
| `StandFit-0.1.0-portable.exe` (~70 MB) | No install. Copy anywhere, double-click. |
| `StandFit-Setup-0.1.0.exe` (~2 MB installer) | Traditional installer with Desktop + Start Menu shortcuts. |

Both are unsigned in this free release. Windows SmartScreen may prompt you to allow; click **"More info" → "Run anyway"**.

## 🧰 Requirements

- Windows 10 (1809+) or Windows 11
- ~250 MB disk for the unpacked app

## 🔒 Privacy

StandFit is **fully local**. No accounts, no telemetry, no analytics, no cloud sync. The only network calls are when you click the **"Buy me a coffee"** link or **"View on GitHub"** link — both open in your default browser via explicit user action.

## ❤️ Support

If StandFit helps you, consider [buying me a coffee](https://ko-fi.com/hishadman). All donations go toward keeping this free and ad-free.

## 📝 License

MIT — see [LICENSE](LICENSE) for details.

## 🐛 Found a bug?

Please open an issue on GitHub with your StandFit version (visible in the top bar) and steps to reproduce.