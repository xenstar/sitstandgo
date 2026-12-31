# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.4.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in SitStandGo, please report it privately:

- **GitHub**: Open a [private security advisory](https://github.com/xenstar/sitstandgo/security/advisories/new) on the repository.

Please do **not** file a public issue for security reports.

## Response Timeline

- **Acknowledgement**: within 72 hours
- **Initial assessment**: within 7 days
- **Fix or mitigation**: depends on severity, typically within 30 days

## Network Activity

SitStandGo is a local-first desktop app, but it does make these network calls:

- The renderer loads the Umami tracker from `https://git.s99corp.com/stats.js`.
  By default it records a pageview plus anonymous `app-launch`, `heartbeat`
  (every 15 minutes), and `phase-transition` events. No account identifiers or
  settings are included. Setting `analyticsEnabled` to `false` stops the custom
  renderer events, but it does not prevent the tracker script from loading or
  recording a pageview.
- Installed Windows NSIS, Linux AppImage, and Developer ID signed macOS builds
  check GitHub Releases shortly after launch and once every 24 hours. When an
  update is available, the app downloads it from GitHub and asks before
  restarting to install it.
- Clicking the support or GitHub buttons opens the destination in the default
  browser.

No account or cloud sync is used. Timer history and settings stay on the local
machine.

## Hardening Notes

- The Main process uses Electron `contextIsolation: true` and `nodeIntegration: false`.
- All renderer-Main IPC is funneled through a typed `preload.js` bridge.
- `shell.openExternal` is restricted to `http:` and `https:` URLs only.
- Windows release installers are currently unsigned, and Windows
  code-signature verification is disabled in the updater configuration.
  electron-updater verifies downloaded files against the SHA-512 hash in the
  `latest*.yml` manifest over HTTPS. macOS self-update is enabled only when the
  running app carries a Developer ID Application signature; unsigned and
  ad-hoc signed builds stay on manual GitHub Releases updates.

<!-- SitStandGo · v0.4.9 -->
