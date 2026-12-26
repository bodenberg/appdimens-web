#!/usr/bin/env node
/**
 * Smart-TV compatibility of the CDN bundles (webOS TV 4+ = Chromium 53, Tizen TV 4+ = Chromium 56):
 * - the files parse as ES2015 (TVs load them untranspiled);
 * - they run in Chromium with every built-in newer than Chromium 53 removed.
 * Run `npm run build` first.   node scripts/tv-check.mjs
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = await import('playwright'));
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${label}${ok ? '' : `  ${detail}`}`);
  if (!ok) failures++;
};

/** Built-ins added after Chromium 53 (runs in the page before any other script). */
function removeModernBuiltIns() {
  const drop = (object, names) => names.forEach((name) => delete object[name]);
  drop(Object, ['entries', 'values', 'fromEntries', 'hasOwn', 'groupBy', 'getOwnPropertyDescriptors']);
  drop(Array.prototype, ['flat', 'flatMap', 'at', 'findLast', 'findLastIndex', 'toSorted', 'toReversed', 'toSpliced', 'with', 'values']);
  drop(String.prototype, ['padStart', 'padEnd', 'trimStart', 'trimEnd', 'matchAll', 'replaceAll', 'at']);
  drop(Promise, ['allSettled', 'any', 'withResolvers']);
  drop(Promise.prototype, ['finally']);
  drop(Element.prototype, ['append', 'prepend', 'replaceChildren', 'toggleAttribute', 'getAttributeNames']);
  drop(Document.prototype, ['adoptedStyleSheets', 'append', 'prepend']);
  drop(ShadowRoot.prototype, ['adoptedStyleSheets']);
  drop(CSSStyleSheet.prototype, ['replace', 'replaceSync']);
  drop(window, ['ResizeObserver', 'queueMicrotask', 'structuredClone', 'visualViewport', 'AbortController', 'BigInt', 'WeakRef']);
}

const html = `<!DOCTYPE html><html><body>
<div id="cls" class="p:16sdp fs:14ssp fs@tv:28ssp">class</div>
<div id="data" data-dimen="padding: 8sdp">data-dimen</div>
<div id="css" style="padding: calc(16 * var(--sdp))">variable</div>
<div class="ad-power"><p id="power" class="p:16sdp">modifier</p></div>
</body></html>`;

const agents = {
  'webOS TV 4': 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/53.0.2785.34 Safari/537.36 WebAppManager',
  'Tizen TV 5': 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/5.0 TV Safari/537.36',
  'Fire TV': 'Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7233; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/70.0.3538.110 Mobile Safari/537.36',
};

const browser = await chromium.launch();
for (const file of ['webdimens.global.js', 'webdimens.lite.global.js']) {
  const source = readFileSync(join(root, 'dist', file), 'utf8');
  let syntaxError = '';
  try {
    parse(source, { ecmaVersion: 2015, sourceType: 'script' });
  } catch (e) {
    syntaxError = String(e);
  }
  check(`${file}: ES2015 syntax`, !syntaxError, syntaxError);
  // Checked in the text because Playwright itself needs `globalThis` in the page.
  check(`${file}: no globalThis`, !/\bglobalThis\b/.test(source));

  for (const [name, userAgent] of Object.entries(agents)) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, userAgent });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(removeModernBuiltIns);
    // A real navigation: init scripts do not run for `setContent`.
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: html }));
    await page.goto('http://tv.test/');
    check(`${name}: modern built-ins removed`, await page.evaluate(() => !Object.values && !window.ResizeObserver && !Element.prototype.toggleAttribute));
    await page.addScriptTag({ content: source });
    await page.waitForTimeout(150);
    // As a string: Playwright's own serializer needs the built-ins removed above.
    const r = JSON.parse(await page.evaluate(() => {
      const style = (id) => getComputedStyle(document.getElementById(id));
      const px = (id) => parseFloat(style(id).paddingTop);
      return JSON.stringify({
        mode: document.documentElement.dataset.adMode,
        sdp: window.WebDimens?.sdp(16),
        cls: px('cls'), font: parseFloat(style('cls').fontSize), data: px('data'), css: px('css'), power: px('power'),
      });
    }));
    const near = (a, b) => Math.abs(a - b) < 0.05;
    const factor = 1080 / 300;
    const ok = errors.length === 0 && r.mode === 'tv' && near(r.sdp, 16 * factor) && near(r.cls, 16 * factor)
      && near(r.font, 28 * factor) && near(r.data, 8 * factor) && near(r.css, 16 * factor)
      && near(r.power, 16 * Math.pow(factor, 0.75));
    check(`${file} on ${name}: values and TV mode`, ok, `${errors.join(' | ')} ${JSON.stringify(r)}`);
    await page.close();
  }
}
await browser.close();
if (failures) {
  console.error(`\n${failures} TV check(s) failed.`);
  process.exit(1);
}
console.log('\nTV checks passed.');
