'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const {
  getSelfUpdateKind,
  canSelfUpdate,
  getUpdateDialogParent,
} = require('../lib/update-policy');

test('installed Windows NSIS build can self-update', () => {
  assert.equal(
    getSelfUpdateKind({ platform: 'win32', isPackaged: true, env: {} }),
    'nsis'
  );
});

test('portable Windows build and development build cannot self-update', () => {
  assert.equal(
    getSelfUpdateKind({
      platform: 'win32',
      isPackaged: true,
      env: { PORTABLE_EXECUTABLE_FILE: 'C:\\Tools\\SitStandGo.exe' },
    }),
    null
  );
  assert.equal(
    getSelfUpdateKind({ platform: 'win32', isPackaged: false, env: {} }),
    null
  );
});

test('Linux AppImage can self-update, .deb and unpackaged builds cannot', () => {
  assert.equal(
    getSelfUpdateKind({
      platform: 'linux',
      isPackaged: true,
      env: { APPIMAGE: '/home/user/Apps/SitStandGo.AppImage' },
    }),
    'appimage'
  );
  assert.equal(
    getSelfUpdateKind({ platform: 'linux', isPackaged: true, env: {} }),
    null
  );
  assert.equal(
    getSelfUpdateKind({
      platform: 'linux',
      isPackaged: false,
      env: { APPIMAGE: '/home/user/Apps/SitStandGo.AppImage' },
    }),
    null
  );
});

test('macOS auto-update is enabled only for packaged Developer ID signed builds', () => {
  assert.equal(
    getSelfUpdateKind({ platform: 'darwin', isPackaged: true, env: {}, macSigned: true }),
    'mac'
  );
  assert.equal(canSelfUpdate({ platform: 'darwin', isPackaged: true, env: {}, macSigned: true }), true);
  assert.equal(
    getSelfUpdateKind({ platform: 'darwin', isPackaged: true, env: {}, macSigned: false }),
    null
  );
  assert.equal(
    getSelfUpdateKind({ platform: 'darwin', isPackaged: false, env: {}, macSigned: true }),
    null
  );
  assert.equal(canSelfUpdate({ platform: 'darwin', isPackaged: true, env: {}, macSigned: false }), false);
});

test('update dialog parent is only used when the window is visible and restored', () => {
  const visible = {
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => false,
  };
  const hidden = {
    isDestroyed: () => false,
    isVisible: () => false,
    isMinimized: () => false,
  };
  const minimized = {
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => true,
  };

  assert.equal(getUpdateDialogParent(visible), visible);
  assert.equal(getUpdateDialogParent(hidden), null);
  assert.equal(getUpdateDialogParent(minimized), null);
  assert.equal(getUpdateDialogParent(null), null);
});

test('main-window updater helpers handle hidden and minimized windows', async () => {
  const { createHarness } = require('./helpers/main-harness');
  const h = await createHarness();
  try {
    const parentWindow = h.main.__test.functions.getUpdateParentWindow;
    assert.equal(parentWindow(), h.mainWindow);

    h.mainWindow.hide();
    assert.equal(parentWindow(), null);

    h.mainWindow.show();
    h.mainWindow.minimize();
    assert.equal(parentWindow(), null);

    h.mainWindow.restore();
    assert.equal(parentWindow(), h.mainWindow);
  } finally {
    h.cleanup();
  }
});

test('update policy module is syntax-clean and packaged with the app', () => {
  const pkg = require('../package.json');
  assert.ok(pkg.build.files.includes('lib/**/*'));
  assert.equal(
    getSelfUpdateKind({
      platform: 'win32',
      isPackaged: true,
      env: { PORTABLE_EXECUTABLE_FILE: '' },
    }),
    'nsis'
  );
  assert.ok(path.basename(require.resolve('../lib/update-policy')) === 'update-policy.js');
});
