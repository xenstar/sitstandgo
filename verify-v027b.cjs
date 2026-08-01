const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const ROOT = __dirname;
const EXE = path.join(ROOT, 'dist', 'StandFit-0.2.7-portable.exe');
const OUT_DIR = path.join(ROOT, '.opencode', 'tmp', 'v027b');
fs.mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}
async function waitTargets(port) {
  for (let i = 0; i < 30; i++) {
    try { return await getJson(`http://127.0.0.1:${port}/json`); }
    catch { await sleep(500); }
  }
  throw new Error('CDP target unavailable');
}

async function main() {
  const port = 9661;
  const child = spawn(EXE, [`--remote-debugging-port=${port}`, '--remote-allow-origins=*'], { detached: true, stdio: 'ignore' });
  child.unref();
  let ws;
  try {
    const targets = await waitTargets(port);
    const page = targets.find((t) => t.type === 'page' && t.url && !t.url.startsWith('devtools://'));
    if (!page) throw new Error('no page target');
    const WebSocket = require('ws');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
    let id = 0; const pending = new Map();
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    });
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const msgId = ++id; pending.set(msgId, { resolve, reject });
        ws.send(JSON.stringify({ id: msgId, method, params }));
        setTimeout(() => { if (pending.has(msgId)) { pending.delete(msgId); reject(new Error(`${method} timeout`)); } }, 10000);
      });
    }
    async function evalJS(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    }
    async function screenshot(name) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(r.data, 'base64'));
    }
    async function mouseClick(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    }
    async function layout() {
      return evalJS(`(function(){
        const root = document.documentElement;
        const app = document.querySelector('.app');
        const card = document.querySelector('.card');
        const stage = document.querySelector('.stage');
        const footer = document.querySelector('.footer');
        const quote = document.querySelector('.health-quote');
        const ring = document.querySelector('.ring-wrap');
        const dots = [...document.querySelectorAll('.mini-dot')].map((b) => ({ id: b.id, region: getComputedStyle(b).webkitAppRegion }));
        return {
          isMini: root.classList.contains('is-mini-mode'),
          app: (() => { const b = app.getBoundingClientRect(); const cs = getComputedStyle(app); return { h: Math.round(b.height), region: cs.webkitAppRegion }; })(),
          card: (() => { const b = card.getBoundingClientRect(); const cs = getComputedStyle(card); return { h: Math.round(b.height), region: cs.webkitAppRegion }; })(),
          stage: (() => { const b = stage.getBoundingClientRect(); return { h: Math.round(b.height) }; })(),
          footer: (() => { const b = footer.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height) }; })(),
          quote: (() => { const b = quote.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; })(),
          ring: (() => { const cs = getComputedStyle(ring); return { region: cs.webkitAppRegion }; })(),
          quoteFooterGap: (() => { const b = footer.getBoundingClientRect(); const q = quote.getBoundingClientRect(); return Math.round(b.top - q.bottom); })(),
          dots
        };
      })()`);
    }

    await sleep(2500);
    let cold = await layout();
    console.log('full-cold', JSON.stringify(cold, null, 2));
    await screenshot('01-full-cold.png');
    if (cold.quoteFooterGap > 40) throw new Error(`Quote->footer gap too large: ${cold.quoteFooterGap}`);

    // Enter mini mode
    const miniBtn = await evalJS(`(function(){ const b=document.getElementById('btn-mini').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(miniBtn.x, miniBtn.y);
    await sleep(1300);
    let mini = await layout();
    console.log('mini', JSON.stringify(mini, null, 2));
    await screenshot('02-mini.png');
    if (mini.app.region !== 'drag') throw new Error(`Mini app region not drag: ${mini.app.region}`);
    if (mini.card.region !== 'drag') throw new Error(`Mini card region not drag: ${mini.card.region}`);
    if (mini.ring.region !== 'no-drag') throw new Error(`Mini ring region not no-drag: ${mini.ring.region}`);
    if (!mini.dots.every((d) => d.region === 'no-drag')) throw new Error('Mini dots not no-drag');

    console.log('VERIFY_OK');
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { process.kill(child.pid); } catch {}
    setTimeout(() => process.exit(0), 250);
  }
}

main().catch((err) => { console.error('VERIFY_FAIL', err.stack || err.message); process.exit(1); });