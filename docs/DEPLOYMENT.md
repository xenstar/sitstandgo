# Deployment

This guide covers building, signing, packaging, and releasing StandFit. It assumes you've read [`docs/DEVELOPMENT.md`](DEVELOPMENT.md).

## Build tooling

StandFit uses [electron-builder](https://www.electron.build/) (v24.13.3) via the `build` field in `package.json`:

```json
{
  "build": {
    "appId": "com.standfit.app",
    "productName": "StandFit",
    "directories": {
      "output": "dist",
      "buildResources": "build"
    },
    "files": [
      "assets/**/*",
      "main.js",
      "preload.js",
      "settings-store.js",
      "index.html",
      "popup.html",
      "package.json"
    ],
    "win": {
      "target": [
        { "target": "portable", "arch": "x64" },
        { "target": "nsis",     "arch": "x64" }
      ],
      "icon": "build/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "perMachine": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true,
      "shortcutName": "StandFit",
      "installerHeader":  "build/installer-header.bmp",
      "installerSidebar": "build/installer-sidebar.bmp",
      "installerIcon":    "build/icon.ico"
    },
    "electronLanguages": ["en-US"]
  }
}
```

Two Windows targets:
- **`portable`** — single `.exe`, no install required. Drop into any folder (or USB stick) and run.
- **`nsis`** — standard Windows installer with Desktop/Start Menu shortcuts.

Both produce **x64-only** binaries. (ARM64 Windows users would need a code-signing cert and likely a separate build; not in scope for the free release.)

Locale is forced to `en-US` (`electronLanguages: ["en-US"]`) to keep the install footprint small — that single change saved ~10 MB from the packaged binary.

## Building

Run from the project root on **Windows**:

```powershell
# Portable only (~30 sec)
npm run dist:portable

# Both portable + NSIS installer (~60 sec)
npm run dist
```

Output: `dist\StandFit-X.Y.Z-portable.exe` (~61 MB) and `dist\StandFit-X.Y.Z-x64.exe` (~62 MB installer). Block maps are written next to each binary.

### What ends up in the bundle

- `assets/sounds/*.mp3` — 12 chime files (compressed to ~3 MB total in app.asar)
- `assets/tray-icon.png` — 32×32 tray icon
- Generated app icons (`build/icon.ico`, `installer-header.bmp`, `installer-sidebar.bmp`) → bundled as install-time resources
- All HTML/CSS/JS (inlined in `index.html` and `popup.html`)
- The Electron runtime + Chromium + Node.js binaries

### What is NOT in the bundle

- `node_modules/` (devDependency only)
- `.planning/`, `docs/`, `app.log`, `app-stderr.log`, screenshot PNGs — these are excluded by the default `files` glob
- Test fixtures, since there are no tests

## Verifying a build

After building, take 5 minutes to:

1. **Smoke-test the portable**: double-click `StandFit-X.Y.Z-portable.exe`. Verify the app launches, no OS title bar, ring renders, Play toggles.
2. **Smoke-test the installer**: run `StandFit-X.Y.Z-x64.exe` in a clean Windows VM or a sacrificial user profile. Verify Desktop and Start Menu shortcuts are created.
3. **Check the size**: portable ~61 MB is normal. Anything > 70 MB suggests a stray dev file got bundled.
4. **Right-click → Quit** actually exits the process.
5. **Re-launch** → state restored from `%APPDATA%\StandFit\settings.json`.

## Code signing

StandFit releases are **unsigned**. The first-launch Windows SmartScreen warning is expected:

> Windows protected your PC — Microsoft Defender SmartScreen prevented an unrecognized app from starting. Running this app might put your PC at risk. → More info → Run anyway

To remove the warning, you'd need an EV (Extended Validation) code-signing certificate from a recognized CA (DigiCert, Sectigo, GlobalSign). EV certificates ship for ~$300-$600/year and require business verification. The free release deliberately skips this — the warning is the price.

If you sign your own build:

```jsonc
// package.json → build.win
"win": {
  // ...
  "certificateFile":     "path/to/cert.pfx",
  "certificatePassword": "env:CERT_PASSWORD",
  "publisherName":       "Your Name Here",
  "verifyUpdateCodeSignature": true
}
```

Then set `CERT_PASSWORD` in your build environment.

## Releases (GitHub)

StandFit uses GitHub Releases for hosting. Manual process:

1. Update `CHANGELOG.md` with the new version's notes.
2. Bump `version` in `package.json`.
3. `git commit -am "v0.X.Y"` and `git tag -a v0.X.Y -m "v0.X.Y"` (annotated tag).
4. `npm run dist` and verify the two `.exe` files in `dist\`.
5. `git push origin main` then `git push origin v0.X.Y`.
6. On GitHub: Releases → Draft a new release → choose the `v0.X.Y` tag → upload both `.exe` files (and the `.blockmap` files for update integrity) → publish.

Two-binary release, e.g.:

- `StandFit-0.2.8-portable.exe` (~61 MB)
- `StandFit-0.2.8-x64.exe` (~62 MB)
- `StandFit-0.2.8-x64.exe.blockmap`

## Multi-platform notes

| OS | Source build (`npm start`) | Production build (`npm run dist`) |
|---|---|---|
| Windows | ✅ full functionality | ✅ builds both `portable` + `nsis` |
| macOS | ✅ launches, runs, but Tray icon + auto-launch behavior differ | ✅ can build `.dmg` if you set `mac` config |
| Linux | ✅ launches but tray may need a system-tray extension like libappindicator | not directly supported without adding `linux` config |

Only the **Windows production build** is officially supported for distribution. Source builds work on macOS/Linux for development; just expect minor visual quirks on non-Windows trays.

## Continuous deployment

There is no CI pipeline. Every release is a local build + manual upload. Given StandFit's tiny surface area and the rebuild time (~60 s), adding CI would cost more than it saves.

If you want to add CI, the natural fit is **GitHub Actions**:

```yaml
# .github/workflows/release.yml
name: release
on:
  push:
    tags: [ 'v*' ]
jobs:
  build:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run dist
      - uses: softprops/action-gh-release@v2
        with:
          files: dist/*.exe dist/*.blockmap
```

This runs on `windows-latest` (the only runner that can produce the NSIS installer), and auto-attaches the binaries to the GitHub Release for the tag.

## Rollback / hotfix

StandFit has no automatic update channel. To ship a hotfix:

1. Patch the code, bump `version` in `package.json`, commit.
2. `npm run dist`.
3. Replace the assets on the existing GitHub Release (just edit the release and re-upload the `.exe` files). The version bump on `package.json` is the only thing Standing users see in the title bar.

## Sentry / crash reporting

StandFit collects no telemetry and ships no crash reporter. If a user encounters a crash, they file a GitHub issue manually.

This is intentional. The single piece of "telemetry" the app writes is the `confirmations` / `snoozes` ring buffers in `settings.json`, which stay on-device.

<!-- SitStandGo · v0.3.6 -->
