# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in StandFit, please report it privately:

- **Email**: hishadman (at) users.noreply.github.com
- **GitHub**: Open a [private security advisory](https://github.com/hishadman/standfit/security/advisories/new) on the repository.

Please do **not** file a public issue for security reports.

## Response Timeline

- **Acknowledgement**: within 72 hours
- **Initial assessment**: within 7 days
- **Fix or mitigation**: depends on severity, typically within 30 days

## Scope

StandFit is a fully local desktop app. It does not transmit any data over the network. The only network calls are user-initiated:
- Clicking the "Buy me a coffee" link opens https://ko-fi.com/hishadman in your default browser.
- Clicking "View on GitHub" opens the repository URL in your default browser.

No analytics, no telemetry, no auto-update checks, no background network traffic.

## Hardening Notes

- The Main process uses Electron `contextIsolation: true` and `nodeIntegration: false`.
- All renderer-Main IPC is funneled through a typed `preload.js` bridge.
- `shell.openExternal` is restricted to `http:` and `https:` URLs only.