#!/usr/bin/env node
/**
 * Page zoom in a real Chromium window (a virtual screen is enough: xvfb-run -a node scripts/zoom-check.mjs).
 * A tiny extension sets the zoom, as the user's Ctrl + does; the emulation of Playwright cannot.
 */
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright'));
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'webdimens-zoom-'));
writeFileSync(join(work, 'manifest.json'), JSON.stringify({
  manifest_version: 3, name: 'zoom', version: '1', permissions: ['tabs'], host_permissions: ['<all_urls>'],
  background: { service_worker: 'worker.js' },
}));
writeFileSync(join(work, 'worker.js'), '');

const bundle = readFileSync(join(root, 'dist/webdimens.global.js'));
const page = `<!doctype html><meta charset="utf-8"><style>
#ssp{font-size:calc(16*var(--ssp))}#assp{font-size:calc(16*var(--assp))}#px{font-size:16px}#sdp{width:calc(16*var(--sdp))}
</style><p id="ssp">a</p><p id="assp">a</p><p id="px">a</p><div id="sdp"></div><script src="/w.js"></script>
<script>WebDimens.install({strategies:'all'})</script>`;
const server = createServer((req, res) => {
  res.setHeader('content-type', req.url === '/w.js' ? 'text/javascript' : 'text/html');
  res.end(req.url === '/w.js' ? bundle : page);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const context = await chromium.launchPersistentContext(join(work, 'profile'), {
  headless: false, viewport: null,
  args: [`--disable-extensions-except=${work}`, `--load-extension=${work}`, '--window-size=1280,900'],
});
let failures = 0;
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const tab = context.pages()[0] ?? (await context.newPage());
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  /** Sizes in device pixels: what the user sees. */
  const seen = () => tab.evaluate(() => {
    const size = (id, prop) => parseFloat(getComputedStyle(document.getElementById(id))[prop]) * devicePixelRatio;
    return { ssp: size('ssp', 'fontSize'), assp: size('assp', 'fontSize'), px: size('px', 'fontSize'), sdp: size('sdp', 'width') };
  });
  const zoomTo = async (zoom) => {
    await worker.evaluate(async (z) => {
      const [active] = await chrome.tabs.query({ active: true });
      await chrome.tabs.setZoom(active.id, z);
    }, zoom);
    await tab.waitForTimeout(400);
  };
  const base = await seen();
  const check = async (label, zoom) => {
    const now = await seen();
    for (const [id, times] of [['ssp', zoom], ['assp', zoom], ['px', zoom], ['sdp', 1]]) {
      const got = now[id] / base[id];
      const pass = Math.abs(got / times - 1) < 0.01;
      console.log(`${pass ? '✓' : '✗'} ${label}: ${id} is ${got.toFixed(3)} times as large${pass ? '' : ` (expected ${times})`}`);
      if (!pass) failures++;
    }
  };
  for (const zoom of [1.25, 2, 0.75, 1]) {
    await zoomTo(zoom);
    await check(`${zoom * 100} %`, zoom);
  }
  await zoomTo(2);
  await tab.reload();
  await tab.waitForTimeout(400);
  await check('opened at 200 %', 2);
} finally {
  await context.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
if (failures) process.exit(1);
