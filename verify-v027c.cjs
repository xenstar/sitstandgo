const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const ROOT = __dirname;
const EXE = path.join(ROOT, 'dist', 'SitStandGo-0.2.9-portable.exe');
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
  const port = 9771;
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
    async function mouseClick(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    }
    async function layout() {
      return evalJS(`(function(){
        const root = document.documentElement;
        const app = document.querySelector('.app');
        return {
          isMini: root.classList.contains('is-mini-mode'),
          phase: root.dataset.phase,
          time: document.getElementById('time-text')?.textContent,
          appH: Math.round(app.getBoundingClientRect().height),
          ringWrapW: Math.round(document.querySelector('.ring-wrap').getBoundingClientRect().width),
          dots: [...document.querySelectorAll('.mini-dot')].map((b) => ({ id: b.id, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) })),
          footerTop: Math.round(document.querySelector('.footer').getBoundingClientRect().top),
          quoteBottom: Math.round(document.querySelector('.health-quote').getBoundingClientRect().bottom),
          stageFlex: getComputedStyle(document.querySelector('.stage')).flex,
          appRegion: getComputedStyle(app).webkitAppRegion,
          cardRegion: getComputedStyle(document.querySelector('.card')).webkitAppRegion,
          ringRegion: getComputedStyle(document.querySelector('.ring-wrap')).webkitAppRegion,
          dotsRegion: getComputedStyle(document.querySelector('.mini-dots')).webkitAppRegion,
          dragPads: [...document.querySelectorAll('.mini-drag-pad')].map((p) => ({ display: getComputedStyle(p).display, region: getComputedStyle(p).webkitAppRegion, w: Math.round(p.getBoundingClientRect().width), h: Math.round(p.getBoundingClientRect().height) }))
        };
      })()`);
    }

    await sleep(2500);
    let full = await layout();
    console.log('FULL', JSON.stringify(full, null, 2));
    if (full.appH !== 540) throw new Error(`Full app height wrong: ${full.appH}`);
const windowBottom = 540;
const footerBottom = full.footerTop + 27; // footer is ~27px tall
const belowFooterGap = windowBottom - footerBottom;
console.log('belowFooterGap:', belowFooterGap);
if (belowFooterGap > 50) throw new Error(`Empty space below footer too large: ${belowFooterGap}px`);
if (full.ringWrapW !== 216) throw new Error(`Full ring size wrong: ${full.ringWrapW}`);

    // Enter mini mode
    const miniBtn = await evalJS(`(function(){ const b=document.getElementById('btn-mini').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(miniBtn.x, miniBtn.y);
    await sleep(1200);
    let mini = await layout();
    console.log('MINI', JSON.stringify(mini, null, 2));
    if (!mini.isMini) throw new Error('Did not enter mini mode');
    if (mini.appH !== 110) throw new Error(`Mini app height wrong: ${mini.appH}`);
    if (!mini.time || mini.time === '') throw new Error('Mini time text missing');
    if (mini.ringWrapW !== 88) throw new Error(`Mini ring size wrong: ${mini.ringWrapW}`);
    if (!mini.dots.every((d) => d.w === 24 && d.h === 24)) throw new Error('Mini dots not 24x24');
    if (mini.appRegion !== 'no-drag') throw new Error(`Mini app should be no-drag, got ${mini.appRegion}`);
    if (mini.cardRegion === 'drag') throw new Error(`Mini card should not be drag, got ${mini.cardRegion}`);
    if (mini.dotsRegion !== 'no-drag') throw new Error(`Mini dots should be no-drag, got ${mini.dotsRegion}`);
    if (mini.ringRegion !== 'no-drag') throw new Error(`Mini ring should be no-drag, got ${mini.ringRegion}`);
    if (!mini.dragPads.every((p) => p.display === 'block' && p.region === 'drag' && p.w === 96 && p.h === 10)) {
      throw new Error(`Mini drag pads wrong: ${JSON.stringify(mini.dragPads)}`);
    }

    const expandBtn = await evalJS(`(function(){ const b=document.getElementById('mini-btn-expand').getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
    await mouseClick(expandBtn.x, expandBtn.y);
    await sleep(1200);
    const expanded = await layout();
    console.log('EXPANDED', JSON.stringify(expanded, null, 2));
    if (expanded.isMini) throw new Error('Mini expand button did not switch to full mode');

    console.log('VERIFY_OK');
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { process.kill(child.pid); } catch {}
    setTimeout(() => process.exit(0), 250);
  }
}

main().catch((err) => { console.error('VERIFY_FAIL', err.stack || err.message); process.exit(1); });