/* The complete example app: everything the library does, on a screen you choose. Loads after webdimens.global.js. */
const W = WebDimens;
const $ = (id) => document.getElementById(id);
const px = (n) => `${n.toFixed(2)} px`;

const DEVICES = {
  window: { name: 'This window' },
  phone: { name: 'Phone, 360 × 740', w: 360, h: 740, kind: 'phone' },
  large: { name: 'Large phone, 412 × 915', w: 412, h: 915, kind: 'phone' },
  fold: { name: 'Unfolded phone, 673 × 841', w: 673, h: 841, kind: 'tablet', mode: 'FOLD_OPEN' },
  tablet: { name: 'Tablet, 800 × 1280', w: 800, h: 1280, kind: 'tablet' },
  desktop: { name: 'Laptop, 1440 × 900', w: 1440, h: 900, kind: 'desktop' },
  tv: { name: 'TV, 1920 × 1080', w: 1920, h: 1080, kind: 'tv', mode: 'TELEVISION' },
  watch: { name: 'Watch, 220 × 220', w: 220, h: 220, kind: 'watch', mode: 'WATCH' },
};
const PREFIX = Object.fromEntries(Object.entries(W.STRATEGY_PREFIXES).map(([prefix, id]) => [id, prefix]));
const STRATEGIES = Object.keys(PREFIX);
const state = { device: 'phone', rotated: false, strategy: 'scaled', font: 1, split: false };

// ── The chosen screen ─────────────────────────────────────────────────────
function applyScreen() {
  const d = DEVICES[state.device];
  $('rotate').disabled = !d.w || d.w === d.h;
  if (!d.w) {
    W.configure({ fontScale: state.font, multiWindow: state.split });
    W.setMetrics(null); // back to the real window
  } else {
    const [w, h] = state.rotated ? [d.h, d.w] : [d.w, d.h];
    // Any screen can be pinned: tests, previews and server rendering do the same.
    W.setMetrics({
      screenWidthDp: w, screenHeightDp: h, density: devicePixelRatio, fontScale: state.font,
      uiModeType: d.mode || W.UiModeType.NORMAL, isInMultiWindowMode: state.split,
    });
  }
  // Rules such as { device: 'tablet' } would otherwise see the computer that runs this page.
  W.setDeviceClassResolver(d.kind ? () => d.kind : null);
  W.flush(); // publish now, instead of on the next frame
  render(W.getMetrics());
}

function renderFrame(m) {
  const frame = $('frame');
  const screen = $('screen');
  const w = Math.round(m.screenWidthDp);
  const h = Math.round(m.screenHeightDp);
  const scale = Math.min(frame.clientWidth / w, 440 / h, 1);
  screen.style.width = `${w}px`;
  screen.style.height = `${h}px`;
  screen.style.transform = `scale(${scale})`;
  screen.style.left = `${(frame.clientWidth - w * scale) / 2}px`;
  frame.style.height = `${h * scale + 2}px`;
  const q = new URLSearchParams({ mode: m.uiModeType, font: String(m.fontScale), strategy: state.strategy });
  if (DEVICES[state.device].kind) q.set('device', DEVICES[state.device].kind);
  if (documentStrategies.has(state.strategy)) q.set('custom', documentText);
  const url = `screen.html#${q}`;
  if (screen.getAttribute('src') !== url) screen.src = url;
  $('metrics').textContent =
    `${w} × ${h} dp, smallest side ${Math.round(m.smallestWidthDp)}, ${m.orientation.toLowerCase()}, ` +
    `density ${+m.density.toFixed(2)}, font scale ${m.fontScale}, ${m.uiModeType.toLowerCase().replace(/_/g, ' ')}`;
}

// ── Strategies ────────────────────────────────────────────────────────────
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const bar = (name, code, value, max, current, unit = 'px') =>
  `<li${current ? ' aria-current="true"' : ''} data-id="${name}"><span>${name}</span><code>${esc(code)}</code>` +
  `<span class="bar" style="width:${(100 * value) / max}%"></span><output>${value.toFixed(2)} ${unit}</output></li>`;

function renderStrategies() {
  const value = Number($('value').value) || 0;
  const device = $('flag-px').checked;
  const suffix = $('axis').value + $('kind').value + ($('flag-i').checked ? 'i' : '') + ($('flag-a').checked ? 'a' : '') + (device ? 'Px' : '');
  const rows = STRATEGIES.map((id) => {
    const token = PREFIX[id] + suffix;
    // dimen('16pwsdp') is the string form of pwsdp(16).
    return { id, token, size: W.dimen(value + token) };
  });
  const max = Math.max(...rows.map((r) => r.size), 1e-9);
  $('bars').innerHTML = rows.map((r) => bar(r.id, value + r.token, r.size, max, r.id === state.strategy, device ? 'dpx' : 'px')).join('');
}

// ── Growth curve, drawn on a canvas in device pixels ──────────────────────
function renderCurve(m) {
  const canvas = $('curve');
  const dpr = devicePixelRatio;
  const width = canvas.clientWidth;
  const height = 260;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.body);
  const probe = (name) => { g.fillStyle = '#000'; canvas.style.color = `var(${name})`; return getComputedStyle(canvas).color; };
  const [quiet, mark, dim, line] = ['--quiet', '--mark', '--dim', '--line'].map(probe);
  g.scale(dpr, dpr);
  g.font = `12px ${css.fontFamily}`;
  const [left, bottom, from, to, top] = [36, 24, 240, 1200, 4];
  const x = (sw) => left + ((sw - from) / (to - from)) * (width - left - 8);
  const y = (f) => height - bottom - (f / top) * (height - bottom - 8);
  g.lineWidth = 1;
  for (let f = 0; f <= top; f++) {
    g.strokeStyle = line; g.fillStyle = dim;
    g.beginPath(); g.moveTo(left, y(f)); g.lineTo(width - 8, y(f)); g.stroke();
    g.fillText(`${f}×`, 4, y(f) + 4);
  }
  g.textAlign = 'center';
  for (const sw of [300, 600, 900, 1200]) g.fillText(String(sw), Math.min(x(sw), width - 20), height - 6);
  const widths = Array.from({ length: 97 }, (_, i) => from + i * 10);
  const screens = widths.map((sw) => new W.DimenMetrics({ screenWidthDp: sw, screenHeightDp: sw * 1.78 }));
  const path = (factor, color, thick) => {
    g.beginPath();
    screens.forEach((s, i) => g.lineTo(x(widths[i]), y(factor(s))));
    g.strokeStyle = color; g.lineWidth = thick; g.stroke();
  };
  g.save();
  g.beginPath(); g.rect(left, 0, width, height - bottom); g.clip();
  const defs = W.registeredStrategies();
  const factorOf = (def) => (s) => W.computeFactor(def, s, W.DpQualifier.SMALL_WIDTH);
  defs.forEach((def) => path(factorOf(def), quiet, 1));
  const chosen = defs.find((def) => def.id === state.strategy);
  const custom = documentStrategies.get(state.strategy);
  path(chosen ? factorOf(chosen) : (s) => custom.factor(s), mark, 3);
  g.setLineDash([4, 4]); g.strokeStyle = dim; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x(m.smallestWidthDp), 0); g.lineTo(x(m.smallestWidthDp), height); g.stroke();
  g.restore();
  canvas.dataset.lines = String(defs.length);
}

// ── Orientation and conditions ────────────────────────────────────────────
const { UiModeType, DpQualifier, Orientation } = W;
const gutter = W.scaledDp(16)
  .screen(UiModeType.TELEVISION, 40)
  .screen(DpQualifier.SMALL_WIDTH, 600, 24)
  .screen(Orientation.LANDSCAPE, 20);
const CONDITIONS = [
  ['sdp(16)', 'smallest side: the same in both orientations', () => W.sdp(16)],
  ['hdp(16)', 'height', () => W.hdp(16)],
  ['wdp(16)', 'width', () => W.wdp(16)],
  ['sdpPh(16)', 'smallest side, but height in portrait', () => W.sdpPh(16)],
  ['wdpLh(16)', 'width, but height in landscape', () => W.wdpLh(16)],
  ['sdpa(16)', 'corrected by the aspect ratio', () => W.sdpa(16)],
  ['sdpi(16)', 'not scaled in a split window', () => W.sdpi(16)],
  ['sdpRotate(16, 24)', '24 in landscape', () => W.sdpRotate(16, 24)],
  ['sdpMode(16, 40, TELEVISION)', '40 on a TV', () => W.sdpMode(16, 40, UiModeType.TELEVISION)],
  ['sdpQualifier(16, 24, SMALL_WIDTH, 600)', '24 from 600 dp on', () => W.sdpQualifier(16, 24, DpQualifier.SMALL_WIDTH, 600)],
  ['sdpScreen(16, 48, TELEVISION, SMALL_WIDTH, 1000)', '48 on a TV from 1000 dp on', () => W.sdpScreen(16, 48, UiModeType.TELEVISION, DpQualifier.SMALL_WIDTH, 1000)],
  ['scaledDp(16).screen(…).sdp', 'a builder: 40 on a TV, 24 from 600 dp, 20 in landscape', () => gutter.sdp],
  ['ssp(14)', 'text that follows the font scale', () => W.ssp(14)],
  ['sem(14)', 'text that ignores the font scale', () => W.sem(14)],
  ['spaceW(10)', '10 % of the width', () => W.spaceW(10)],
  ['plainRotate(1, 2)', 'any value by orientation, here a number of columns', () => W.plainRotate(1, 2), String],
];
const table = (id, rows) => {
  $(id).tBodies[0].innerHTML = rows
    .map(([call, meaning, get, format = px]) => `<tr><td><code>${call}</code></td><td>${meaning}</td><td>${format(get())}</td></tr>`)
    .join('');
};

// ── Custom strategies ─────────────────────────────────────────────────────
const CODE = `const product = customScaleStrategy(
  ({ width, clamp }) => clamp(width / 360, 0.85, 1.8),
  { id: 'product' });`;
const product = W.customScaleStrategy(({ width, clamp }) => clamp(width / 360, 0.85, 1.8), { id: 'product' });
let formula = null;
let documentStrategies = new Map();
let documentText = ''; // the last valid document, also sent to the framed app

function readFormula() {
  try {
    formula = W.scalingFormula($('formula').value);
    $('formula-error').textContent = '';
  } catch (e) {
    $('formula-error').textContent = e.message; // the last valid formula stays in use
  }
}

function readDocument() {
  try {
    documentStrategies = W.loadScalingStrategies($('document').value); // all or nothing
    documentText = $('document').value;
    $('document-error').textContent = '';
  } catch (e) {
    $('document-error').textContent = e.message;
  }
  if (!STRATEGIES.includes(state.strategy) && !documentStrategies.has(state.strategy)) state.strategy = 'scaled';
  const option = (id) => new Option(id, id, false, id === state.strategy);
  const group = (label, ids) => {
    const g = document.createElement('optgroup');
    g.label = label;
    g.append(...ids.map(option));
    return g;
  };
  $('strategy').replaceChildren(group('Built in', STRATEGIES), group('From the JSON below', [...documentStrategies.keys()]));
}

function renderCustom() {
  const preset = W.CustomPresets.READABLE_TEXT;
  const rows = [
    ['product', 'cdp(48, product)', product],
    ['text formula', 'cdp(48, formula)', formula],
    ...[...documentStrategies.values()].map((s) => [s.id, `cdp(48, '${s.id}')`, s]),
    ['preset', 'READABLE_TEXT', preset],
  ];
  const sizes = rows.map(([, , s]) => W.cdp(48, s));
  const max = Math.max(...sizes);
  $('custom-bars').innerHTML = rows.map(([name, code], i) => bar(name, code, sizes[i], max, name === state.strategy)).join('');
  $('explain').textContent = [product, ...documentStrategies.values()].map((s) => s.explain()).join('\n');
}

// ── Resize ────────────────────────────────────────────────────────────────
let fitter = null;
function renderFit() {
  const box = $('fit');
  box.style.width = `${$('fit-w').value}px`;
  box.style.height = `${$('fit-h').value}px`;
  if (fitter) fitter.disconnect();
  const maxLines = Number($('fit-lines').value) || undefined;
  fitter = W.autoResizeText(box, { min: 10, max: 96, step: 1, maxLines });
  showFit();
}
function showFit() {
  const box = $('fit');
  const fits = box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1;
  $('fit-out').textContent = `${fitter.fontSize.toFixed(1)} px${fits ? '' : ', the minimum: the text is too long for this box'}`;
}

// ── Physical units ────────────────────────────────────────────────────────
function renderUnits() {
  const ppi = Number($('ppi').value);
  W.setPhysicalCalibration(ppi);
  $('ppi-out').textContent = String(ppi);
  Object.assign($('card').style, { width: `${W.mm(85.6)}px`, height: `${W.mm(54)}px` });
  table('units', [
    ['mm(7)', 'a comfortable touch target', () => W.mm(7)],
    ['cm(1)', 'one centimetre', () => W.cm(1)],
    ['inch(1)', 'one inch', () => W.inch(1)],
    ['toPxFromMm(7)', 'the same 7 mm in device pixels', () => W.toPxFromMm(7), (v) => `${v.toFixed(2)} dpx`],
    ['toSpFromMm(3)', 'text size for letters of 3 mm, before the font scale', () => W.toSpFromMm(3), (v) => `${v.toFixed(2)} sp`],
    ['radius(24, MM)', 'radius of a 24 mm circle', () => W.radius(24, W.UnitType.MM)],
  ]);
}

// ── Wiring ────────────────────────────────────────────────────────────────
function render(m) {
  $('font-out').textContent = `${state.font.toFixed(2)}×`;
  renderFrame(m);
  renderStrategies();
  renderCurve(m);
  table('conditions', CONDITIONS);
  renderCustom();
  renderUnits();
  renderFit();
}
const refresh = () => render(W.getMetrics());
const on = (id, event, fn) => $(id).addEventListener(event, fn);

$('device').replaceChildren(...Object.entries(DEVICES).map(([id, d]) => new Option(d.name, id, false, id === state.device)));
$('custom-code').textContent = CODE;
$('document').value = $('strategies').textContent.trim();
W.install({ strategies: 'all' });
readFormula();
readDocument();

on('device', 'change', (e) => { state.device = e.target.value; state.rotated = false; applyScreen(); });
on('rotate', 'click', () => { state.rotated = !state.rotated; applyScreen(); });
on('strategy', 'change', (e) => { state.strategy = e.target.value; refresh(); });
on('font', 'input', (e) => { state.font = Number(e.target.value); applyScreen(); });
on('split', 'change', (e) => { state.split = e.target.checked; applyScreen(); });
for (const id of ['value', 'axis', 'kind', 'flag-a', 'flag-i', 'flag-px']) on(id, 'input', renderStrategies);
on('formula', 'input', () => { readFormula(); renderCustom(); });
on('document', 'input', () => { readDocument(); refresh(); });
for (const id of ['fit-w', 'fit-h', 'fit-lines']) on(id, 'input', renderFit);
on('fit', 'input', () => requestAnimationFrame(() => { fitter.refit(); showFit(); }));
on('ppi', 'input', renderUnits);

W.createDimenScope($('panel'), {
  onChange: (m) => { $('scope-out').textContent = `Panel of ${Math.round(m.screenWidthDp)} × ${Math.round(m.screenHeightDp)}: 16 sdp is ${px((16 * m.smallestWidthDp) / 300)}`; },
});
applyScreen();
W.subscribe(render); // the real window, when "This window" is chosen
addEventListener('resize', () => { if (state.device !== 'window') refresh(); });
