#!/usr/bin/env node
/* Sushi Slice: makes the app icons (the PNGs in icons/) from icons/icon.svg.
   Run it after changing icon.svg:   node tools/make-icons.js
   It needs Node.js 22 or newer and Google Chrome or Microsoft Edge, which draws the pictures.
   If the browser isn't found, set CHROME to its path. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ICONS = path.join(__dirname, '..', 'icons');

/* The icons to make. full: the background fills the whole square, for phones that cut their own shape out of it.
   art: how big the drawing is. A maskable icon may be cut to a circle, so its drawing is smaller. */
const OUT = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'maskable-512.png', size: 512, full: true, art: 0.8 },
  { file: 'apple-touch-icon.png', size: 180, full: true, art: 0.94 }
];

const BROWSERS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'
].filter(Boolean);

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** The SVG for one icon: the tile is made square for a full icon, and the drawing is scaled about the middle. */
function variant(svg, o) {
  if (!o.full) return svg;
  const s = o.art, shift = 256 * (1 - s);
  return svg
    .replace(/<rect id="tile"([^>]*?) rx="[\d.]+"/, '<rect id="tile"$1')
    .replace('<g id="art">', `<g id="art" transform="translate(${shift} ${shift}) scale(${s})">`);
}

async function main() {
  if (typeof WebSocket === 'undefined') throw new Error('This needs Node.js 22 or newer.');
  const exe = BROWSERS.find(p => fs.existsSync(p));
  if (!exe) throw new Error('Chrome or Edge was not found. Set CHROME to its path and run this again.');
  const src = fs.readFileSync(path.join(ICONS, 'icon.svg'), 'utf8');
  if (!src.includes('<rect id="tile"') || !src.includes('<g id="art">')) throw new Error('icon.svg needs a <rect id="tile"> and a <g id="art">.');

  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sushi-icons-'));
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    let page;
    for (let i = 0; i < 80 && !page; i++) {
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch (e) { /* not up yet */ }
      if (!page) await sleep(250);
    }
    if (!page) throw new Error('The browser did not start.');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('Could not talk to the browser.')); });
    let id = 0;
    const waiting = new Map();
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      const w = waiting.get(m.id);
      if (w) { waiting.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); }
    };
    const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });

    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    for (const o of OUT) {
      const svg = variant(src, o).replace('<svg ', `<svg width="${o.size}" height="${o.size}" `);
      const html = `<!DOCTYPE html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
      await send('Emulation.setDeviceMetricsOverride', { width: o.size, height: o.size, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(html).toString('base64') });
      for (let i = 0; i < 40; i++) {
        const r = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
        if (r.result.value === 'complete') break;
        await sleep(50);
      }
      await sleep(150);
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: o.size, height: o.size, scale: 1 } });
      fs.writeFileSync(path.join(ICONS, o.file), Buffer.from(shot.data, 'base64'));
      console.log(`icons/${o.file}  ${o.size}×${o.size}`);
    }
  } finally {
    try { ws && ws.close(); } catch (e) { /* already closed */ }
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      else proc.kill();
    } catch (e) { /* already gone */ }
    await sleep(300);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* the browser may still hold it for a moment */ }
  }
}

main().catch(e => { console.error('Could not make the icons: ' + e.message); process.exit(1); });
