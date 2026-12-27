import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configure, dimen, DimenMetrics, flush, install, sdp, sem, setMetrics, ssp, sspPx, uninstall } from '../src';
import { assp } from '../src/auto';
import { spaceW, spaceWSp } from '../src/percent';
import { defineScalingStrategy } from '../src/custom';

interface Win { width: number; height: number; dpr: number; outer?: [number, number]; screen?: number }

/** A desktop window of 1280 × 900 with 100 px of toolbars, unless told otherwise. */
function show({ width, height, dpr, outer = [1280, 900], screen = 1920 }: Win): void {
  const set = (o: object, k: string, value: number) => Object.defineProperty(o, k, { value, configurable: true, writable: true });
  set(window, 'innerWidth', width);
  set(window, 'innerHeight', height);
  set(document.documentElement, 'clientHeight', height);
  set(window, 'devicePixelRatio', dpr);
  set(window, 'outerWidth', outer[0]);
  set(window, 'outerHeight', outer[1]);
  set(window.screen, 'width', screen);
  set(window.screen, 'availWidth', outer[0]);
  window.dispatchEvent(new Event('resize'));
}

const FULL: Win = { width: 1280, height: 800, dpr: 1 };
const ZOOMED: Win = { width: 640, height: 400, dpr: 2 };

beforeEach(() => {
  uninstall();
  show(FULL);
  install();
});
afterEach(() => {
  uninstall();
  vi.restoreAllMocks();
});

describe('page zoom', () => {
  it('enlarges text like ordinary px text and leaves the layout to the window', () => {
    const before = { ssp: ssp(16), assp: assp(16), px: sspPx(16), sdp: sdp(16), sem: sem(16) };
    show(ZOOMED);
    expect(ssp(16)).toBeCloseTo(before.ssp, 9); // the same CSS px, which the browser draws twice as large
    expect(assp(16)).toBeCloseTo(before.assp, 9);
    expect(sspPx(16)).toBeCloseTo(before.px * 2, 9);
    expect(dimen('16ssp')).toBeCloseTo(before.ssp, 9);
    expect(sdp(16)).toBeCloseTo(before.sdp / 2, 9);
    expect(sem(16)).toBeCloseTo(before.sem / 2, 9);
    show(FULL);
    expect(ssp(16)).toBeCloseTo(before.ssp, 9);
  });

  it('reaches the CSS variables, the percentages and custom strategies', () => {
    const brand = defineScalingStrategy({ id: 'zoom-brand', curve: 'power' });
    const fixed = defineScalingStrategy({ id: 'zoom-ignore', fontScale: 'ignore' });
    const before = { css: getComputedStyle(document.documentElement).getPropertyValue('--ssp'), text: spaceWSp(10), brand: brand.sp(16), dp: brand.dp(16), fixed: fixed.sp(16) };
    show(ZOOMED);
    flush();
    expect(getComputedStyle(document.documentElement).getPropertyValue('--ssp')).toBe(before.css);
    expect(spaceWSp(10)).toBeCloseTo(before.text, 9);
    expect(spaceW(10)).toBeCloseTo(64, 9);
    expect(brand.sp(16)).toBeCloseTo(before.brand, 9);
    expect(brand.dp(16)).toBeLessThan(before.dp);
    expect(fixed.sp(16)).toBeCloseTo(before.fixed / 2, 9);
  });

  it('follows several steps, zooming out and Firefox, whose screen shrinks with the zoom', () => {
    const start = ssp(16);
    for (const [width, height, dpr] of [[1164, 727, 1.1], [853, 533, 1.5], [427, 267, 3], [1422, 889, 0.9], [1280, 800, 1]] as const) {
      show({ width, height, dpr, screen: 1920 / dpr });
      expect(Math.abs(ssp(16) / start - 1)).toBeLessThan(0.003);
    }
  });

  it('is not mistaken for another change of the window', () => {
    const cases: Array<[string, Win]> = [
      ['resize', { width: 640, height: 400, dpr: 1, outer: [640, 500] }],
      ['a side panel', { width: 800, height: 800, dpr: 1 }],
      ['another monitor', { width: 1280, height: 800, dpr: 2, screen: 1440 }],
      ['the scale of the system, window maximized', { width: 1024, height: 620, dpr: 1.25, outer: [1024, 720], screen: 1536 }],
    ];
    for (const [name, win] of cases) {
      uninstall();
      show(FULL);
      install();
      show(win);
      expect(ssp(16), name).toBeCloseTo(sdp(16), 9);
    }
  });

  it('is recognised in a page that opens zoomed, and only there', () => {
    const open = (win: Win): number => {
      uninstall();
      show(win);
      install();
      return ssp(16) / sdp(16);
    };
    expect(open(ZOOMED)).toBeCloseTo(2, 9);
    expect(open({ width: 853, height: 533, dpr: 1.5 })).toBeCloseTo(1.5, 9);
    expect(open({ width: 800, height: 700, dpr: 1 })).toBe(1); // developer tools at the side
    expect(open({ width: 411, height: 891, dpr: 2.625, outer: [411, 891] })).toBe(1);
  });

  it('works in Safari, which keeps devicePixelRatio', () => {
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.');
    const before = ssp(16);
    show({ width: 640, height: 400, dpr: 1 });
    expect(ssp(16)).toBeCloseTo(before, 9);
  });

  it('can be forced, turned off and given in a snapshot', () => {
    configure({ pageZoom: 1 });
    show(ZOOMED);
    expect(ssp(16)).toBeCloseTo(sdp(16), 9);
    configure({ pageZoom: () => 2 });
    expect(ssp(16)).toBeCloseTo(sdp(16) * 2, 9);
    const m = new DimenMetrics({ screenWidthDp: 640, screenHeightDp: 400, density: 2, pageZoom: 2 });
    expect([m.textMetrics.screenWidthDp, m.textMetrics.density]).toEqual([1280, 1]);
    expect(m.equals(new DimenMetrics({ screenWidthDp: 640, screenHeightDp: 400, density: 2 }))).toBe(false);
    setMetrics(m);
    expect(ssp(16)).toBeCloseTo(sdp(16) * 2, 9);
  });
});
