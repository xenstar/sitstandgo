'use strict';

/**
 * Decide whether this packaged build can replace itself with an update.
 *
 * electron-updater supports NSIS on Windows, AppImage on Linux, and signed
 * macOS apps (Squirrel.Mac). Portable Windows builds, Linux .deb installs, and
 * unsigned macOS builds must be updated manually.
 *
 * @param {{ platform: string, isPackaged: boolean, env?: NodeJS.ProcessEnv, macSigned?: boolean }} options
 * @returns {'nsis' | 'appimage' | 'mac' | null}
 */
function getSelfUpdateKind({ platform, isPackaged, env = process.env, macSigned = false }) {
  if (!isPackaged) return null;
  if (platform === 'win32') {
    return env && env.PORTABLE_EXECUTABLE_FILE ? null : 'nsis';
  }
  if (platform === 'linux') {
    return env && env.APPIMAGE ? 'appimage' : null;
  }
  if (platform === 'darwin') {
    return macSigned ? 'mac' : null;
  }
  return null;
}

function canSelfUpdate(options) {
  return getSelfUpdateKind(options) !== null;
}

/**
 * An update dialog should only be attached to a visible, non-minimized
 * window. A hidden owner can keep the dialog hidden behind other windows, so
 * return null and let Electron show an independent dialog instead.
 */
function getUpdateDialogParent(window) {
  if (!window || window.isDestroyed()) return null;
  if (typeof window.isVisible === 'function' && !window.isVisible()) return null;
  if (typeof window.isMinimized === 'function' && window.isMinimized()) return null;
  return window;
}

module.exports = {
  getSelfUpdateKind,
  canSelfUpdate,
  getUpdateDialogParent,
};
