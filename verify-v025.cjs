// v0.2.5 visual verification v2. Cleaner state machine.
const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const EXE = path.join(__dirname, 'dist', 'StandFit-0.2.5-portable.exe');
const OUT_DIR = path.join(__dirname, '.opencode', 'tmp', 'v025');
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function getTargets(port, attempts = 20) {
  for (let i = 0; i < attempts; i++) {
    try {
      const data = await new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:${port}/json`, (res) => {
          let s = '';
          res.on('data', (c) => s += c);
          res.on('end', () => resolve(s));
        }).on('error', reject);
      });
      return JSON.parse(data);
    } catch {
      await sleep(500);
    }
  }
  throw new Error('CDP /json unreachable');
}

async function main() {
  const PORT = 9330;
  console.log('Launching app on port', PORT);
  const app = spawn(EXE, [
    `--remote-debugging-port=${PORT}`,
    '--remote-allow-origins=*',
  ], { detached: true, stdio: 'ignore' });
  app.unref();
  await sleep(5000);

  let targets;
  try {
    targets = await getTargets(PORT);
  } catch (e) {
    console.error('Connect failed:', e.message);
    process.kill(app.pid); process.exit(1);
  }

  const page = targets.find(t => t.type === 'page' && t.url && !t.url.startsWith('devtools://'));
  if (!page) {
    console.error('No page target. Got:', targets.map(t => t.type + ':' + (t.url || '')));
    process.kill(app.pid); process.exit(1);
  }
  console.log('Page:', page.title);

  const WS = require('ws');
  const ws = new WS(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();

  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
  });
  await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
  console.log('CDP ready');

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id; pending.set(i, { resolve, reject });
    ws.send(JSON.stringify({ id: i, method, params }));
    setTimeout(() => { if (pending.has(i)) { pending.delete(i); reject(new Error(`${method} timed out`)); } }, 10000);
  });

  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, name), Buffer.from(r.data, 'base64'));
    console.log('  ✓', name);
  };
  const layout = async () => ev(`(function(){
    const r = document.querySelector('.ring-progress');
    const g = document.querySelector('.ring-progress-glow');
    const dots = [...document.querySelectorAll('.mini-dot')].map(b => {
      const rect = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      return { id: b.id, w: Math.round(rect.width), h: Math.round(rect.height), x: Math.round(rect.left), y: Math.round(rect.top), display: cs.display, ptrEvents: cs.pointerEvents, webkitAppRegion: cs.webkitAppRegion };
    });
    const wrap = document.querySelector('.ring-wrap').getBoundingClientRect();
    return {
      isMini: document.documentElement.classList.contains('is-mini-mode'),
      dataPhase: document.documentElement.dataset.phase,
      dataRunning: document.documentElement.dataset.running,
      dataTheme: document.documentElement.dataset.theme,
      wrap: { w: Math.round(wrap.width), h: Math.round(wrap.height) },
      ring: { offset: r ? r.getAttribute('stroke-dashoffset') : null, sw: r ? getComputedStyle(r).strokeWidth : null, stroke: r ? getComputedStyle(r).stroke : null, filter: r ? getComputedStyle(r).filter : null },
      glow: { offset: g ? g.getAttribute('stroke-dashoffset') : null, sw: g ? getComputedStyle(g).strokeWidth : null, opacity: g ? getComputedStyle(g).opacity : null, filter: g ? getComputedStyle(g).filter : null },
      dots,
      timeText: document.querySelector('.time-text')?.textContent,
      phaseLabel: document.querySelector('.phase-label')?.textContent
    };
  })()`);

  try {
    await sleep(800);
    console.log('FULL MODE @ cold start:', JSON.stringify(await layout(), null, 2));
    await shot('01-fullmode-coldstart.png');

    // Wait 4 seconds, ring should fill ~4/1200 = 0.3% (20:00 phase).
    // Switch to debug mode to see motion in a short phase.
    await ev(`(async ()=>{
      const s = await window.api.setSetting('debugTimer', true);
      return true;
    })()`);
    await sleep(800);
    // Reset to restart the phase at 20:00 (debug = 20s).
    await ev(`window.api.reset(); true;`);
    await sleep(2500);
    console.log('FULL MODE @ ~2.5s into debug phase:', JSON.stringify(await layout(), null, 2));
    await shot('02-fullmode-debug-2.5s.png');
    await sleep(5000);
    console.log('FULL MODE @ ~7.5s into debug phase:', JSON.stringify(await layout(), null, 2));
    await shot('03-fullmode-debug-7.5s.png');

    // Switch to mini mode.
    await ev(`document.getElementById('btn-mini').click(); true;`);
    await sleep(1500);
    console.log('MINI MODE:', JSON.stringify(await layout(), null, 2));
    await shot('04-minimode.png');

    // Test mini dot clickability
    await ev(`document.getElementById('mini-btn-expand').click(); true;`);
    await sleep(1500);
    const afterExpand = await layout();
    console.log('AFTER MINI EXPAND CLICK (should be full):', JSON.stringify(afterExpand, null, 2));
    await shot('05-after-expand-click.png');

    if (afterExpand.isMini) {
      console.error('!!! BUG: expand click did not leave mini mode');
    } else {
      console.log('✓ expand click worked');
    }

    // Switch to mini again, test reset
    await ev(`document.getElementById('btn-mini').click(); true;`);
    await sleep(1500);
    await ev(`document.getElementById('mini-btn-reset').click(); true;`);
    await sleep(800);
    await shot('06-after-reset-click.png');

    // Test minimize
    await ev(`document.getElementById('mini-btn-minimize').click(); true;`);
    await sleep(2000);
    await shot('07-after-minimize-click.png');
  } catch (e) {
    console.error('Test error:', e.message);
  } finally {
    ws.close();
    try { process.kill(app.pid); } catch {}
    setTimeout(() => process.exit(0), 200);
  }
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
