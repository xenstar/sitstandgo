'use strict';

const Module = require('node:module');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function createHarness() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sitstandgo-test-'));
  const handlers = Object.create(null);
  const powerHandlers = Object.create(null);
  const appEvents = Object.create(null);
  const sent = [];
  const soundCalls = [];
  const trayCalls = [];
  const dialogs = [];

  class NotificationMock {
    static isSupportedValue = true;
    static throwOnConstruct = false;
    static throwOnShow = false;
    static instances = [];

    static isSupported() {
      return NotificationMock.isSupportedValue;
    }

    constructor(options) {
      if (NotificationMock.throwOnConstruct) throw new Error('construct failed');
      this.options = options;
      this.handlers = Object.create(null);
      this.shown = false;
      NotificationMock.instances.push(this);
    }

    on(event, callback) {
      (this.handlers[event] ||= []).push(callback);
      return this;
    }

    show() {
      if (NotificationMock.throwOnShow) throw new Error('show failed');
      this.shown = true;
    }

    emit(event, ...args) {
      for (const callback of this.handlers[event] || []) callback({}, ...args);
    }
  }

  class BrowserWindowMock {
    static instances = [];
    static failNextPopupLoad = false;
    static failNextWindowCreate = false;

    constructor(options) {
      if (BrowserWindowMock.failNextWindowCreate) {
        BrowserWindowMock.failNextWindowCreate = false;
        throw new Error('window create failed');
      }
      this.options = options;
      this.destroyed = false;
      this.visible = false;
      this.minimized = false;
      this.skipTaskbar = !!options.skipTaskbar;
      this.alwaysOnTop = !!options.alwaysOnTop;
      this.alwaysOnTopLevel = this.alwaysOnTop ? 'floating' : 'normal';
      this.alwaysOnTopCalls = [];
      this.minimizeCalls = 0;
      this.restoreCalls = 0;
      this.showInactiveCalls = 0;
      this.listeners = Object.create(null);
      this.onceListeners = Object.create(null);
      const win = this;
      this.webContents = {
        send(channel, payload) {
          sent.push({ channel, payload, window: win });
        },
        once(event, callback) {
          (win.listeners[`web:once:${event}`] ||= []).push(callback);
        },
        emit(event, ...args) {
          for (const callback of win.listeners[`web:once:${event}`] || []) callback({}, ...args);
        },
      };
      BrowserWindowMock.instances.push(this);
    }

    on(event, callback) {
      (this.listeners[event] ||= []).push(callback);
    }

    once(event, callback) {
      (this.onceListeners[event] ||= []).push(callback);
    }

    emit(event, ...args) {
      const once = this.onceListeners[event] || [];
      delete this.onceListeners[event];
      for (const callback of [...once, ...(this.listeners[event] || [])]) callback({}, ...args);
    }

    removeAllListeners(event) {
      delete this.listeners[event];
      delete this.onceListeners[event];
    }

    loadFile(file) {
      this.file = file;
      queueMicrotask(() => {
        if (BrowserWindowMock.failNextPopupLoad) {
          BrowserWindowMock.failNextPopupLoad = false;
          this.webContents.emit('did-fail-load');
        } else {
          this.emit('ready-to-show');
        }
      });
    }

    isDestroyed() { return this.destroyed; }
    destroy() { this.destroyed = true; this.emit('closed'); }
    close() { if (!this.destroyed) this.destroy(); }
    isMinimized() { return this.minimized; }
    restore() {
      this.minimized = false;
      this.restoreCalls += 1;
      this.emit('restore');
    }
    isVisible() { return this.visible; }
    show() { this.visible = true; this.emit('show'); }
    hide() { this.visible = false; this.emit('hide'); }
    focus() { this.emit('focus'); }
    showInactive() { this.visible = true; this.showInactiveCalls += 1; }
    minimize() {
      this.minimized = true;
      this.minimizeCalls += 1;
      this.emit('minimize');
    }
    setAlwaysOnTop(value, level) {
      this.alwaysOnTop = !!value;
      this.alwaysOnTopLevel = this.alwaysOnTop ? (level || 'floating') : 'normal';
      this.alwaysOnTopCalls.push([this.alwaysOnTop, level || null]);
    }
    isAlwaysOnTop() { return this.alwaysOnTop; }
    setSkipTaskbar(value) { this.skipTaskbar = !!value; }
    setVisibleOnAllWorkspaces() {}
    setPosition(x, y) { this.position = { x, y }; }
    setBackgroundColor() {}
    setResizable(value) { this.resizable = value; }
    setMinimumSize(w, h) { this.minimumSize = { w, h }; }
    setSize(w, h) { this.size = { w, h }; }
    getBounds() {
      return {
        x: this.position ? this.position.x : 0,
        y: this.position ? this.position.y : 0,
        width: this.size ? this.size.w : 380,
        height: this.size ? this.size.h : 540,
      };
    }

    static getAllWindows() {
      return BrowserWindowMock.instances.filter((win) => !win.destroyed);
    }
  }

  class TrayMock {
    constructor(icon) {
      this.icon = icon;
      this.tooltip = '';
      this.menu = null;
      this.events = Object.create(null);
    }
    setToolTip(value) { this.tooltip = value; trayCalls.push({ type: 'tooltip', value }); }
    setContextMenu(menu) { this.menu = menu; trayCalls.push({ type: 'menu', menu }); }
    on(event, callback) { this.events[event] = callback; }
    popUpContextMenu() {}
  }

  const electronMock = {
    app: {
      requestSingleInstanceLock: () => true,
      on: (event, callback) => { appEvents[event] = callback; },
      quit: () => {},
      getPath: () => tempDir,
      getLocale: () => 'en-US',
      whenReady: () => Promise.resolve(),
      setAppUserModelId: () => {},
      setLoginItemSettings: () => {},
      getLoginItemSettings: () => ({ openAtLogin: false, executableWillLaunchAtLogin: false, launchItems: [] }),
      isPackaged: false,
      getVersion: () => '0.4.6-test',
      dock: { hide: () => {} },
    },
    BrowserWindow: BrowserWindowMock,
    ipcMain: {
      handle: (channel, callback) => { handlers[channel] = callback; },
    },
    nativeTheme: { themeSource: 'dark' },
    powerMonitor: {
      on: (event, callback) => { powerHandlers[event] = callback; },
    },
    Tray: TrayMock,
    Menu: { buildFromTemplate: (template) => ({ template }) },
    nativeImage: {
      createFromPath: () => ({ isEmpty: () => false, setTemplateImage: () => {} }),
    },
    Notification: NotificationMock,
    screen: {
      getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }),
      getCursorScreenPoint: () => ({ x: screenCursor.x, y: screenCursor.y }),
    },
    shell: {
      beep: () => { soundCalls.push('system-beep'); },
      openExternal: () => {},
    },
    dialog: {
      showMessageBox: async (...args) => {
        dialogs.push(args);
        return { response: 1 };
      },
    },
  };

  const autoUpdaterMock = {
    logger: null,
    autoDownload: false,
    autoInstallOnAppQuit: false,
    on: () => {},
    checkForUpdates: async () => {},
    downloadUpdate: async () => {},
    quitAndInstall: () => {},
  };
  const logMock = {
    transports: { file: { level: 'info' } },
    info: () => {},
    warn: () => {},
    error: () => {},
  };

  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'electron') return electronMock;
    if (request === 'electron-updater') return { autoUpdater: autoUpdaterMock };
    if (request === 'electron-log') return logMock;
    return originalLoad.call(this, request, parent, isMain);
  };

  let main;
  try {
    const mainPath = path.join(__dirname, '..', '..', 'main.js');
    delete require.cache[require.resolve(mainPath)];
    main = require(mainPath);
  } finally {
    Module._load = originalLoad;
  }

  await new Promise((resolve) => setImmediate(resolve));

  const mainWindow = BrowserWindowMock.instances.find((win) => win.file === path.join(__dirname, '..', '..', 'index.html'));
  mainWindow.show();

  // System cursor position reported by electron.screen.getCursorScreenPoint().
  // Tests mutate `h.cursor.x/y` to simulate a circle-mode drag.
  const screenCursor = { x: 0, y: 0 };

  function resetState() {
    main.__test.resetForTests();
    screenCursor.x = 0;
    screenCursor.y = 0;
    mainWindow.position = null;
    main.__test.isWindowVisible = false;
    NotificationMock.isSupportedValue = true;
    NotificationMock.throwOnConstruct = false;
    NotificationMock.throwOnShow = false;
    BrowserWindowMock.failNextPopupLoad = false;
    BrowserWindowMock.failNextWindowCreate = false;
    sent.length = 0;
    soundCalls.length = 0;
    trayCalls.length = 0;
    NotificationMock.instances.length = 0;
    const settings = main.__test.settings;
    settings.set('floatingPopup', false);
    settings.set('popupNotifications', true);
    settings.set('miniMode', false);
    settings.set('miniShape', 'box');
    settings.set('audioChimes', true);
    settings.set('reminderRepeatsEnabled', true);
    settings.set('followUpSitMinutes', 5);
    settings.set('followUpStandMinutes', 2);
    settings.set('followUpMoveMinutes', 5);
    settings.set('timerSession', null);
    settings.set('totalCompletedCycles', 0);
    settings.set('cyclesDate', '');
    settings.set('confirmations', []);
    settings.set('snoozes', []);
    settings.set('debugTimer', true);
    settings.set('sitDurationMinutes', 20);
    settings.set('standDurationMinutes', 8);
    settings.set('moveDurationMinutes', 2);
  }

  function latestNotification() {
    return NotificationMock.instances[NotificationMock.instances.length - 1];
  }

  function popupWindows() {
    return BrowserWindowMock.instances.filter(
      (win) => !win.destroyed && win.file === path.join(__dirname, '..', '..', 'popup.html')
    );
  }

  async function flush() {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  }

  return {
    main,
    handlers,
    powerHandlers,
    appEvents,
    electron: electronMock,
    BrowserWindowMock,
    NotificationMock,
    sent,
    soundCalls,
    trayCalls,
    dialogs,
    mainWindow,
    cursor: screenCursor,
    tempDir,
    resetState,
    latestNotification,
    popupWindows,
    flush,
    cleanup() {
      main.__test.resetForTests();
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
    },
  };
}

module.exports = { createHarness };
