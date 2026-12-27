/** Regression tests for the adversarial review of the declarative runtime. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  compileCssText,
  compileDimenAttribute,
  compileDimenClass,
  dimenClassesToCss,
  dimenCss,
  flush,
  flushDeclarative,
  install,
  modifierCss,
  setMetrics,
  uninstall,
} from '../src/index';
import { parseStrategiesDocument } from '../src/custom/engine';

describe('CSS injection through class / attribute text', () => {
  it('rejects classes whose value could close the rule', () => {
    expect(compileDimenClass('p:16sdp)}body{background:red')).toBeNull();
    expect(compileDimenClass('p:16sdp;color:red')).toBeNull();
    expect(compileDimenClass('p:16sdp/**/')).toBeNull();
    expect(compileDimenClass('p:16sdp\\')).toBeNull();
    expect(dimenClassesToCss(['p:16sdp</style><script>'])).toBe('');
  });

  it('rejects unsafe data-dimen values but keeps ordinary escapes', () => {
    expect(() => compileDimenAttribute('padding: 8px}body{background:red')).toThrow(SyntaxError);
    expect(() => compileDimenAttribute('padding: 8sdp\\')).toThrow(SyntaxError);
    expect(() => compileDimenAttribute('padding:')).toThrow(/empty value/);
    expect(compileDimenAttribute(String.raw`content: "\201C"`)[0]!.css).toContain(String.raw`{content:"\201C"}`);
  });

  it('escapes line breaks in the attribute selector', () => {
    const css = compileDimenAttribute('padding: 8sdp;\nmargin: 4sdp')[0]!.css;
    expect(css).not.toMatch(/\n/);
    expect(css).toContain(String.raw`\a `);
  });
});

describe('literal recognition', () => {
  it('leaves url() and quoted strings alone', () => {
    expect(dimenCss('url(/img/16sdp) 16sdp')).toBe('url(/img/16sdp) calc(16 * var(--sdp))');
    expect(compileCssText(`.a{background:url("16sdp.png");padding:8sdp}`)).toBe(
      `.a{background:url("16sdp.png");padding:calc(8 * var(--sdp))}`,
    );
    expect(compileCssText(`.a::before{content:'16sdp'}`)).toBe(`.a::before{content:'16sdp'}`);
  });

  it('converts literals next to * without spaces', () => {
    expect(dimenCss('calc(8sdp*2)')).toBe('calc(calc(8 * var(--sdp))*2)');
    expect(dimenCss('calc(2*8sdp)')).toBe('calc(2*calc(8 * var(--sdp)))');
  });
});

describe('modifier classes on <html>', () => {
  it('carry enough specificity to beat the :root:root token sheet', () => {
    const css = modifierCss([{ id: 'power', prefix: 'pw' }]);
    for (const cls of ['ad-power', 'ad-a', 'ad-i', 'ad-ia']) expect(css).toContain(`.${cls},:root:root.${cls}{`);
  });
});

describe('DOM runtime robustness', () => {
  beforeEach(() => {
    setMetrics({ screenWidthDp: 600, screenHeightDp: 900 });
    document.body.innerHTML = '';
  });
  afterEach(() => {
    uninstall();
    setMetrics(null);
  });

  const sheetText = (): string => document.getElementById('webdimens-declarative')?.textContent ?? '';

  it('one JS-only class does not stop the rest of the scan', () => {
    document.body.innerHTML = '<p class="fs:14sspLw m:4sdp"></p><p class="r:12sdp"></p>';
    expect(() => install()).not.toThrow();
    expect(sheetText()).toContain('margin:calc(4 * var(--sdp))');
    expect(sheetText()).toContain('border-radius:calc(12 * var(--sdp))');
  });

  it('recompiles a <style data-webdimens> block edited after the first pass', async () => {
    install();
    const style = document.createElement('style');
    style.setAttribute('data-webdimens', '');
    style.textContent = '.card{padding:8sdp}';
    document.head.appendChild(style);
    flushDeclarative();
    expect(style.textContent).toBe('.card{padding:calc(8 * var(--sdp))}');
    style.textContent = '.card{padding:16sdp}';
    await new Promise((r) => setTimeout(r, 0)); // MutationObserver callbacks are microtasks
    expect(style.textContent).toBe('.card{padding:calc(16 * var(--sdp))}');
    flush();
  });
});

/** Quadratic regular expressions took seconds with these inputs; linear code takes a few milliseconds. */
describe('very long hostile text is read in linear time', () => {
  const quick = (run: () => unknown): void => {
    const start = performance.now();
    run();
    expect(performance.now() - start).toBeLessThan(1000);
  };

  it('unclosed url( and quotes', () => {
    const text = 'url('.repeat(100_000);
    quick(() => expect(dimenCss(text)).toBe(text));
    expect(dimenCss(`url(a 16sdp.png) "8sdp" '8sdp' 16sdp`)).toBe(`url(a 16sdp.png) "8sdp" '8sdp' calc(16 * var(--sdp))`);
    expect(dimenCss('"8sdp 16sdp')).toBe('"8sdp calc(16 * var(--sdp))');
    expect(dimenCss('url(8sdp "x 16sdp" 16sdp')).toBe('url(calc(8 * var(--sdp)) "x 16sdp" calc(16 * var(--sdp))');
  });

  it('spaces in a data-dimen value', () => {
    quick(() => compileDimenAttribute(`padding: 8px${' '.repeat(200_000)}8px`));
    expect(compileDimenAttribute('padding: 8px   !important')[0]!.css).toContain('{padding:8px !important}');
  });

  it('an unclosed string in a strategies document', () => {
    quick(() => expect(() => parseStrategiesDocument(`"${'\\"'.repeat(200_000)}`, () => undefined)).toThrow(SyntaxError));
    expect(() => parseStrategiesDocument('['.repeat(65), () => undefined)).toThrow(/nested more than 64/);
    expect(() => parseStrategiesDocument(`{"id":"${'['.repeat(100)}\\"${'{'.repeat(100)}"}`, () => undefined)).not.toThrow(/nested/);
  });
});
