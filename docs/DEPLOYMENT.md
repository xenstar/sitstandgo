# Deployment

This guide covers packaging, signing, releasing, and updating SitStandGo. It
assumes you have read [`docs/DEVELOPMENT.md`](DEVELOPMENT.md).

## Release policy

The public repository at `https://github.com/xenstar/sitstandgo` contains the
application source under the PolyForm Noncommercial License 1.0.0. Users still
download official binaries from GitHub Release assets.

Use feature branches and pull requests for source changes. Release commits
belong on `main` only after tests pass and the release version is verified.

## Build tooling

SitStandGo uses [electron-builder](https://www.electron.build/) v24.13.3. The
authoritative configuration is the `build` block in `package.json`, with
GitHub Releases as the publish provider (`xenstar/sitstandgo`).

| Platform | Targets | Release assets | Self-update |
|---|---|---|---|
| Windows x64 | `nsis`, `portable` | `SitStandGo-<v>-x64.exe`, `SitStandGo-<v>-portable.exe`, `SitStandGo-<v>-x64.exe.blockmap`, `latest.yml` | NSIS installer only |
| Linux x64 | `AppImage`, `deb` | `SitStandGo-<v>-x86_64.AppImage`, `SitStandGo-<v>-amd64.deb`, `latest-linux.yml` | AppImage only, when launched through its AppImage path |
| macOS x64 + arm64 | `dmg`, `zip` | `SitStandGo-<v>-<arch>-mac.dmg`, `SitStandGo-<v>-<arch>-mac.zip`, `latest-mac.yml` | Developer ID signed builds only |

The `lib/update-policy.js` module is the runtime gate:

- Windows NSIS: enabled unless `PORTABLE_EXECUTABLE_FILE` is set.
- Linux AppImage: enabled only when Electron provides the `APPIMAGE` path.
- macOS: enabled only for packaged apps whose executable carries a
  `Developer ID Application` signature (`codesign -dv --verbose=2`).
- Linux `.deb`, portable Windows, development builds, and unsigned or ad-hoc
  signed macOS builds: manual downloads from GitHub Releases.

## Local Windows build

Run from the repository root on Windows:

```powershell
npm ci
npm test
npx electron-builder --win --config.directories.output=dist-v0.4.8
```

The output directory contains the portable EXE, NSIS installer, installer
blockmap, and `latest.yml`. The `scripts/harden-after-pack.cjs` hook obfuscates
the Windows app.asar; it intentionally skips non-Windows packages.

## Linux and macOS builds

Build each platform on its native runner:

```bash
npm ci
npm test
npm run dist:linux   # ubuntu-latest
npm run dist:mac     # macos-latest
```

Linux AppImage packaging requires Linux tools such as `mksquashfs`; it cannot
be completed by the Windows electron-builder process. macOS DMG/ZIP packaging
requires macOS. The local GitHub Actions workflow
`.github/workflows/release-build.yml` runs the same tests and builds on
`windows-latest`, `ubuntu-latest`, and `macos-latest`, then uploads each
platform's artifacts. Trigger it with `workflow_dispatch` and pass the version
without the leading `v`.

The source resides in the public repository so Actions can run the complete
cross-platform build. The workflow accepts a version, tests all three targets,
builds the packages, validates the expected artifacts, and creates or updates a
**draft** GitHub Release for final review.

### macOS signing and auto-update

electron-updater's macOS updater (Squirrel.Mac) only installs updates for an
app signed with a Developer ID Application certificate. The app checks its own
signature at runtime and enables the updater only when that signature is
present; unsigned and ad-hoc signed builds show manual GitHub Releases updates.

The release workflow turns signing on only when the repository has a
`CSC_LINK` secret. For a fully signed and notarized macOS build, add these
GitHub Actions secrets:

- `CSC_LINK` — base64 `.p12` Developer ID Application certificate
- `CSC_KEY_PASSWORD` — password for that certificate
- `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` — notarization
  credentials; the workflow adds `mac.notarize.teamId` automatically when all
  three are present

The signed macOS update path has not yet been executed in this Windows
workspace. Verify it on a macOS runner with the secrets configured before
announcing signed macOS auto-updates: check `codesign -dv --verbose=2` on the
installed app, confirm the Settings → Updates status says automatic updates
are available, and run one real update from an older signed build.

### Linux package notes

AppImage users need a working FUSE setup to launch the AppImage. The updater
replaces the file at `process.env.APPIMAGE` after downloading the next
AppImage and relaunches it. `.deb` installs are managed by the system package
manager and are not self-updated by electron-updater.

## Update flow

Installed Windows NSIS, Linux AppImage, and signed macOS builds:

1. Check GitHub Releases about 5 seconds after launch and once every 24 hours.
2. When a newer version is available, show an **Update available** dialog;
   the dialog is not parented to a hidden or minimized window.
3. **Update Now** downloads the installer through electron-updater. Progress is
   sent to the settings UI.
4. When the download completes, show a restart prompt and call
   `quitAndInstall(false, true)` after the user confirms.
5. **Later** skips that version for the rest of the current session; a manual
   check prompts again.

The update feed is the `latest*.yml` manifest in the latest published GitHub
Release. A release without the matching manifest, installer, and blockmap will
not produce a working update for that platform. The installed app reads
`resources/app-update.yml`, generated by electron-builder from
`build.publish`.

## Publishing a release

1. Bump the version in `package.json`, `package-lock.json`, README badge, and
   relevant docs.
2. Update `CHANGELOG.md` with the release notes.
3. Run `npm test` locally.
4. Push the release commit to `main`.
5. Run the **Build desktop release artifacts** workflow with the version
   without the leading `v`. The workflow tests and builds Windows, Linux, and
   macOS, then creates or updates the draft release `vX.Y.Z`.
6. Download and smoke-test the draft release assets, including the auto-update
   manifests. Publish the draft only after every expected asset is present:

   - `SitStandGo-<v>-x64.exe`
   - `SitStandGo-<v>-portable.exe`
   - `SitStandGo-<v>-x64.exe.blockmap`
   - `latest.yml`
   - `SitStandGo-<v>-x86_64.AppImage`
   - `SitStandGo-<v>-amd64.deb`
   - `latest-linux.yml`
   - the macOS `.dmg`, `.zip`, and `latest-mac.yml` files

7. Verify the release page asset names and that the latest release contains
   the manifests before telling users an update is available.

Do not upload debug output, `builder-effective-config.yaml`, or unpacked build
directories.

## Verification

- `npm test` — automated policy, reminder, widget, and updater checks.
- `node --check main.js`, `node --check preload.js`,
  `node --check settings-store.js`, and `node --check lib/update-policy.js`.
- Inline-script parsing for `index.html` and `popup.html`.
- Windows: launch the built portable EXE and NSIS installer; confirm no OS title
  bar, tray icon, timer controls, and Settings → Updates status.
- Installed Windows build: inspect
  `%APPDATA%\SitStandGo\logs\main.log` for `[updater] checking for updates`.
- Linux: launch the AppImage and confirm the tray icon and Settings → Updates.
- macOS: launch the app from the `.dmg`, confirm menu-bar behavior, and check
  the manual-update message on unsigned builds (or the signed-build automatic
  update message when Developer ID secrets are configured).

## Rollback / hotfix

If a release is broken, publish a higher patch version with corrected assets
and manifest. Do not silently replace an already-published version with a
different binary: clients cache the feed and checksum, and rollback behavior is
defined by electron-updater's version comparison.

<!-- SitStandGo · v0.4.8 -->
