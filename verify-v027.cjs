const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const ROOT = __dirname;
const EXE = path.join(ROOT, 'dist', 'StandFit-0.2.7-portable.exe');
const OUT_DIR = path.join(ROOT, '.opencode', 'tmp', 'v027');
fs.mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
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
  const port = 9551;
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
    let id = 0;
    const pending = new Map();
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    });
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const msgId = ++id;
        pending.set(msgId, { resolve, reject });
        ws.send(JSON.stringify({ id: msgId, method, params }));
        setTimeout(() => { if (pending.has(msgId)) { pending.delete(msgId); reject(new Error(`${method} timeout`)); } }, 10000);
      });
    }
    async function evalJS(expression) {
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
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
        const ring = document.getElementById('ring-progress');
        const glow = document.getElementById('ring-progress-glow');
        const cycles = document.querySelector('.cycles').getBoundingClientRect();
        const quote = document.querySelector('.health-quote').getBoundingClientRect();
        const wrap = document.querySelector('.ring-wrap').getBoundingClientRect();
        const time = document.getElementById('time-text');
        const pads = [...document.querySelectorAll('.mini-drag-pad')].map((el) => { const b=el.getBoundingClientRect(); const cs=getComputedStyle(el); return { cls: el.className, x:b.left,y:b.top,w:b.width,h:b.height,display:cs.display, region:cs.webkitAppRegion }; });
        const dots = [...document.querySelectorAll('.mini-dot')].map((el) => { const b=el.getBoundingClientRect(); const cs=getComputedStyle(el); return { id:el.id,x:b.left,y:b.top,w:b.width,h:b.height,region:cs.webkitAppRegion,pointerEvents:cs.pointerEvents }; });
        return {
          isMini: root.classList.contains('is-mini-mode'),
          phase: root.dataset.phase,
          running: root.dataset.running,
          versionText: document.getElementById('footer-version')?.textContent || null,
          updateApi: { check: typeof window.api.checkForUpdates, status: typeof window.api.getUpdateStatus },
          time: time.textContent,
          ringWrap: { w: Math.round(wrap.width), h: Math.round(wrap.height) },
          ringOffsetAttr: Number(ring.getAttribute('stroke-dashoffset')),
          ringOffsetStyle: Number(ring.style.strokeDashoffset),
          ringComputedOffset: getComputedStyle(ring).strokeDashoffset,
          ringDasharrayStyle: Number(ring.style.strokeDasharray),
          glowOffsetStyle: Number(glow.style.strokeDashoffset),
          cyclesQuoteGap: Math.round(quote.top - cycles.bottom),
          quoteTop: Math.round(quote.top),
          cyclesBottom: Math.round(cycles.bottom),
          pads,
          dots
        };
      })()`);
    }

    await sleep(2500);
    let cold = await layout();
    console.log('cold', JSON.stringify(cold, null, 2));
    await screenshot('01-cold.png');
    if (cold.ringWrap.w !== 232 || cold.ringWrap.h !== 232) throw new Error('Full ring size not 232');
    if (cold.cyclesQuoteGap > 30) throw new Error(`Cycles/quote gap too large: ${cold.cyclesQuoteGap}`);
    if (cold.updateApi.check !== 'function' || cold.updateApi.status !== 'function') throw new Error('Update APIs not exposed');

    await evalJS(`(async()=>{ await window.api.setSetting('debugTimer', true); await window.api.reset(); const s = await window.api.playPause(); return s; })()`);
    await sleep(5200);
    const five = await layout();
    console.log('after-5s', JSON.stringify(five, null, 2));
    await screenshot('02-after-5s.png');
    if (!(five.ringOffsetStyle < 650 && five.ringOffsetStyle > 520)) throw new Error(`Ring style offset wrong: ${five.ringOffsetStyle}`);
    if (String(five.ringComputedOffset).includes('785')) throw new Error(`Computed offset still stuck at circumference: ${five.ringComputedOffset}`);

    const miniBtn = await evalJS(`(function(){ const b=document.getElementById('btn-mini').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(miniBtn.x, miniBtn.y);
    await sleep(1300);
    const mini = await layout();
    console.log('mini', JSON.stringify(mini, null, 2));
    await screenshot('03-mini.png');
    if (!mini.isMini) throw new Error('Did not enter mini mode');
    if (!mini.pads.every((p) => p.display === 'block' && p.region === 'drag')) throw new Error('Mini drag pads not active drag regions');
    if (!mini.dots.every((d) => Math.round(d.w) === 24 && Math.round(d.h) === 24 && d.region === 'no-drag')) throw new Error('Mini dots not 24 no-drag');

    console.log('VERIFY_OK');
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { process.kill(child.pid); } catch {}
    setTimeout(() => process.exit(0), 250);
  }
}

main().catch((err) => { console.error('VERIFY_FAIL', err.stack || err.message); process.exit(1); });
