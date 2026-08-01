const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');

const ROOT = __dirname;
const EXE = path.join(ROOT, 'dist', 'StandFit-0.2.6-portable.exe');
const OUT_DIR = path.join(ROOT, '.opencode', 'tmp', 'v026');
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
  const port = 9441;
  console.log('Launching', EXE);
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
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    });
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const msgId = ++id;
        pending.set(msgId, { resolve, reject });
        ws.send(JSON.stringify({ id: msgId, method, params }));
        setTimeout(() => {
          if (pending.has(msgId)) {
            pending.delete(msgId);
            reject(new Error(`${method} timeout`));
          }
        }, 10000);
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
        const r = document.getElementById('ring-progress');
        const g = document.getElementById('ring-progress-glow');
        const dots = [...document.querySelectorAll('.mini-dot')].map((el) => {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { id: el.id, x: b.left, y: b.top, w: b.width, h: b.height, webkitAppRegion: cs.webkitAppRegion, pointerEvents: cs.pointerEvents, zIndex: cs.zIndex };
        });
        const app = document.querySelector('.app');
        const card = document.querySelector('.card');
        return {
          isMini: root.classList.contains('is-mini-mode'),
          phase: root.dataset.phase,
          running: root.dataset.running,
          time: document.getElementById('time-text').textContent,
          ringOffset: Number(r.getAttribute('stroke-dashoffset')),
          glowOffset: Number(g.getAttribute('stroke-dashoffset')),
          circumference: Number(r.getAttribute('stroke-dasharray')),
          appRegion: getComputedStyle(app).webkitAppRegion,
          cardRegion: getComputedStyle(card).webkitAppRegion,
          dots
        };
      })()`);
    }

    await sleep(2500);
    console.log('cold', JSON.stringify(await layout(), null, 2));
    await screenshot('01-cold.png');

    // Turn on debug and start a fresh 20s phase to verify elapsed ring fill.
    await evalJS(`(async()=>{ await window.api.setSetting('debugTimer', true); await window.api.reset(); const s = await window.api.playPause(); return s; })()`);
    await sleep(5200);
    const fiveSec = await layout();
    console.log('after-5s-debug', JSON.stringify(fiveSec, null, 2));
    if (!(fiveSec.circumference > 700 && fiveSec.ringOffset < 650 && fiveSec.ringOffset > 520)) {
      throw new Error(`Ring offset did not represent about 5s elapsed of 20s: ${fiveSec.ringOffset}`);
    }
    await screenshot('02-after-5s-debug.png');

    // Enter mini mode via real mouse click on topbar mini button.
    const miniBtn = await evalJS(`(function(){ const b = document.getElementById('btn-mini').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(miniBtn.x, miniBtn.y);
    await sleep(1500);
    let mini = await layout();
    console.log('mini', JSON.stringify(mini, null, 2));
    if (!mini.isMini) throw new Error('Real mouse click on topbar mini button did not enter mini mode');
    if (mini.appRegion !== 'no-drag' || mini.cardRegion !== 'no-drag') throw new Error(`Mini app/card regions still drag: ${mini.appRegion}/${mini.cardRegion}`);
    if (!mini.dots.every((d) => Math.round(d.w) === 24 && Math.round(d.h) === 24 && d.webkitAppRegion === 'no-drag' && d.pointerEvents === 'auto')) {
      throw new Error('Mini dots are not physical 24x24 no-drag auto pointer targets');
    }
    await screenshot('03-mini-before-real-click.png');

    // Real CDP mouse click on expand dot center. This uses browser input hit-testing,
    // not document.getElementById(...).click().
    const expand = mini.dots.find((d) => d.id === 'mini-btn-expand');
    await mouseClick(expand.x + expand.w / 2, expand.y + expand.h / 2);
    await sleep(1600);
    const afterExpand = await layout();
    console.log('after-real-expand-click', JSON.stringify(afterExpand, null, 2));
    if (afterExpand.isMini) throw new Error('Real mouse click on expand dot did not exit mini mode');
    await screenshot('04-after-real-expand-click.png');

    // Back to mini and real mouse click reset dot. Verify it receives hit by checking
    // the ring jumps close to empty for a fresh debug phase.
    const miniBtn2 = await evalJS(`(function(){ const b = document.getElementById('btn-mini').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(miniBtn2.x, miniBtn2.y);
    await sleep(1200);
    mini = await layout();
    const reset = mini.dots.find((d) => d.id === 'mini-btn-reset');
    await mouseClick(reset.x + reset.w / 2, reset.y + reset.h / 2);
    await sleep(700);
    const afterReset = await layout();
    console.log('after-real-reset-click', JSON.stringify(afterReset, null, 2));
    if (!afterReset.isMini) throw new Error('Reset dot unexpectedly left mini mode');
    if (!(afterReset.ringOffset > afterReset.circumference * 0.9)) {
      throw new Error(`Reset dot did not reset ring close to empty: offset ${afterReset.ringOffset}`);
    }
    await screenshot('05-after-real-reset-click.png');

    console.log('VERIFY_OK');
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { process.kill(child.pid); } catch {}
    setTimeout(() => process.exit(0), 250);
  }
}

main().catch((err) => { console.error('VERIFY_FAIL', err.stack || err.message); process.exit(1); });
