// i18n smoke test for SitStandGo.
// Connects to the running Electron app via CDP, switches the language
// picker to each supported locale, and captures a screenshot of the
// Settings panel so we can verify the strings actually translate.
//
// Usage:  node verify-i18n.cjs
//
// Requires the app to be running with --remote-debugging-port=9772.

const fs = require('fs');
const path = require('path');
const http = require('http');

const CDP_PORT = 9772;
const OUT_DIR = path.join(__dirname, 'docs', 'screenshots', 'i18n-smoke');
const TARGET_LOCALES = ['en', 'zh', 'ja', 'ko', 'es', 'pt', 'ru', 'tr', 'vi'];

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function httpGetStatus(url) {
  return new Promise((resolve) => {
    http.get(url, (res) => { resolve(res.statusCode); }).on('error', () => resolve(0));
  });
}

// Minimal WebSocket client (no deps) — the CDP target URL is ws://...
const crypto = require('crypto');
const net = require('net');

class TinyWS {
  constructor() { this.onmessage = null; this.onopen = null; this.pending = new Map(); this.id = 0; this.buffer = Buffer.alloc(0); }
  async connect(url) {
    const u = new URL(url);
    const key = crypto.randomBytes(16).toString('base64');
    const sock = net.connect(parseInt(u.port, 10), u.hostname);
    this.sock = sock;
    await new Promise((resolve, reject) => {
      sock.once('connect', () => {
        sock.write(
          `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
          `Host: ${u.host}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`
        );
      });
      let buf = '';
      sock.on('data', (d) => {
        buf += d.toString('binary');
        if (buf.includes('\r\n\r\n')) {
          if (!buf.startsWith('HTTP/1.1 101')) return reject(new Error('WS handshake failed: ' + buf.split('\r\n')[0]));
          buf = '';
          sock.removeAllListeners('data');
          sock.on('data', (d) => this._onData(d));
          resolve();
        }
      });
      sock.on('error', reject);
    });
    if (this.onopen) this.onopen();
  }
  _onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        len = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      if (this.buffer.length < offset + len) return;
      const payload = this.buffer.slice(offset, offset + len).toString('utf8');
      this.buffer = this.buffer.slice(offset + len);
      if (opcode === 1 && this.onmessage) {
        try { this.onmessage(JSON.parse(payload)); } catch (_) {}
      }
    }
  }
  send(obj) {
    const data = Buffer.from(JSON.stringify(obj), 'utf8');
    const mask = crypto.randomBytes(4);
    let header;
    if (data.length < 126) {
      header = Buffer.alloc(2 + 4);
      header[0] = 0x81;
      header[1] = 0x80 | data.length;
    } else if (data.length < 65536) {
      header = Buffer.alloc(4 + 4);
      header[0] = 0x81;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(data.length, 2);
    } else {
      header = Buffer.alloc(10 + 4);
      header[0] = 0x81;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(data.length), 2);
    }
    mask.copy(header, header.length - 4);
    const masked = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i % 4];
    this.sock.write(Buffer.concat([header, masked]));
  }
  call(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.send({ id, method, params: params || {} });
    });
  }
  close() { try { this.sock.end(); } catch (_) {} }
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Find the page target.
  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json`);
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) {
    console.error('No page target found on CDP', CDP_PORT);
    console.error('Targets:', JSON.stringify(targets, null, 2));
    process.exit(2);
  }

  const ws = new TinyWS();
  await ws.connect(page.webSocketDebuggerUrl);

  async function send(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++ws.id;
      ws.pending.set(id, { resolve, reject });
      ws.send({ id, method, params: params || {} });
    });
  }

  let evalId = 0;
  async function evalJs(expression) {
    const id = ++evalId;
    const expr = `(() => { try { const __r = (${expression}); return __r; } catch (e) { return { __error: String(e) }; } })()`;
    const res = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return res && res.result && res.result.result ? res.result.result.value : null;
  }

  async function screenshot(filename) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (!r || !r.data) throw new Error('No screenshot data');
    const out = path.join(OUT_DIR, filename);
    fs.writeFileSync(out, Buffer.from(r.data, 'base64'));
    return out;
  }

  await send('Page.enable', {});
  await send('Runtime.enable', {});

  // Wait for the renderer to finish init — `getI18n` must have hydrated.
  let ready = false;
  for (let i = 0; i < 30 && !ready; i++) {
    const probe = await evalJs('window.api && window.api.getI18n ? (async () => { try { const i = await window.api.getI18n(); return i && i.code ? i.code : null; } catch (_) { return null; } })() : null');
    if (probe && typeof probe === 'string') { ready = true; break; }
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!ready) {
    console.error('Renderer did not become ready (getI18n not callable).');
    process.exit(3);
  }

  const baseline = await evalJs('window.api.getI18n()');
  console.log('Baseline locale:', baseline.code);

  // Open settings panel via click on the settings button.
  async function clickById(id) {
    return evalJs(`(() => { const el = document.getElementById(${JSON.stringify(id)}); if (!el) return false; el.click(); return true; })()`);
  }
  await clickById('btn-settings');
  await new Promise((r) => setTimeout(r, 400));

  // Probe the DOM for translated strings — useful even without screenshots.
  async function probeStrings(code) {
    return evalJs(`(() => {
      const get = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        return (el.value !== undefined) ? el.value : (el.textContent || '').trim();
      };
      return {
        code: ${JSON.stringify(code)},
        settingsTitle: get('.settings-title'),
        themeName: get('.setting-row:nth-of-type(1) .name'),
        themeDesc: get('.setting-row:nth-of-type(1) .desc'),
        langName: get('#label-language-name'),
        langDesc: get('#label-language-desc'),
        langSelectValue: get('#select-language'),
        supportTitle: get('#support-section-title'),
        supportRowName: get('.setting-row .name'),
        aboutTitle: get('#about-section-title'),
        aboutVersionLabel: get('.info-row .info-label'),
        themeDark: get('[data-theme-opt="dark"]'),
        themeLight: get('[data-theme-opt="light"]'),
        checkBtn: get('#btn-check-updates'),
        htmlLang: document.documentElement.lang,
      };
    })()`);
  }

  const results = [];
  for (const code of TARGET_LOCALES) {
    // Set locale via IPC.
    const setResult = await evalJs(`window.api.setLocale(${JSON.stringify(code)})`);
    await new Promise((r) => setTimeout(r, 350));
    const probe = await probeStrings(code);
    const ss = await screenshot(`settings-${code}.png`);
    results.push({ code, setResult, probe, ss });
    console.log(`[${code}]`, JSON.stringify(probe));
  }

  // Restore English so the user isn't left in some other language.
  await evalJs(`window.api.setLocale('en')`);
  ws.close();
  console.log('\nWrote', results.length, 'screenshots to', OUT_DIR);
})().catch((e) => { console.error(e); process.exit(1); });