/**
 * Page zoom (Ctrl +). Browsers do not report it, and a size that follows the viewport cancels it: at 200 % the viewport
 * is half as wide, so the text would keep its size on the screen, which fails WCAG 1.4.4 (technique F94).
 *
 * Zooming is told apart from the other changes by what it keeps:
 * - zoom: the window keeps its size in device pixels while `devicePixelRatio` changes;
 * - another monitor or system scale: the size in device pixels changes, or the screen reports another size;
 * - resizing, side panels: `devicePixelRatio` stays, and width and height do not change by the same ratio.
 */
interface WindowState {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly outerWidth: number;
  readonly outerHeight: number;
  readonly screenWidth: number;
}

/** Zoom steps of the browsers, to recognise a page that opens already zoomed. */
const STEPS = [1.1, 1.25, 1.33, 1.5, 1.7, 1.75, 2, 2.4, 2.5, 3, 4, 5, 0.9, 0.8, 0.75, 0.67, 0.5];

let last: WindowState | null = null;
let zoom = 1;

/** Zoom of the page now, 1 when it cannot be known. */
export function currentPageZoom(): number {
  const now: WindowState = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    outerWidth: window.outerWidth || 0,
    outerHeight: window.outerHeight || 0,
    screenWidth: window.screen?.width ?? 0,
  };
  if (!(now.width > 0 && now.height > 0)) return zoom;
  if (!last) zoom = zoomAtStart(now);
  else {
    const change = zoomChange(last, now);
    if (change !== 1) {
      zoom *= change;
      if (Math.abs(zoom - 1) < 0.02) zoom = 1;
    }
  }
  last = now;
  return zoom;
}

export function resetPageZoom(): void {
  last = null;
  zoom = 1;
}

/** How many times the page was zoomed between two states of the window, 1 for any other change. */
function zoomChange(a: WindowState, b: WindowState): number {
  const ratio = b.dpr / a.dpr;
  if (Math.abs(ratio - 1) > 0.01) {
    // One CSS pixel of rounding on each side of the change.
    const slack = a.dpr + b.dpr + 1;
    const sameWindow =
      Math.abs(a.width * a.dpr - b.width * b.dpr) <= slack && Math.abs(a.height * a.dpr - b.height * b.dpr) <= slack;
    // Chromium reports the screen without the zoom, Firefox with it.
    const sameScreen =
      Math.abs(a.screenWidth - b.screenWidth) <= 1 || Math.abs(a.screenWidth * a.dpr - b.screenWidth * b.dpr) <= slack;
    return sameWindow && sameScreen ? ratio : 1;
  }
  // Safari keeps devicePixelRatio: both sides change by the same ratio inside a window that stays the same.
  if (!/^Apple/.test(navigator.vendor || '')) return 1;
  const wide = a.width / b.width;
  const high = a.height / b.height;
  const sameOuter = a.outerWidth > 0 && a.outerWidth === b.outerWidth && a.outerHeight === b.outerHeight;
  return sameOuter && Math.abs(wide - 1) > 0.04 && Math.abs(wide / high - 1) < 0.01 ? wide : 1;
}

/**
 * Browsers remember the zoom of each site. Where the outer size does not include the zoom (Chromium, Safari), a page that
 * opens zoomed is recognised when the whole width of the window is explained by one of the steps. A side panel hides it.
 */
function zoomAtStart(w: WindowState): number {
  try {
    if (window.top !== window.self) return 1; // the outer size is the one of the top window
  } catch {
    return 1;
  }
  const fits = (z: number): boolean => {
    const sides = w.outerWidth - w.width * z;
    const bars = w.outerHeight - w.height * z;
    return sides >= -2 * z && sides <= 20 && bars >= -2 * z && bars <= 250;
  };
  if (!(w.outerWidth > 0) || fits(1)) return 1;
  return STEPS.find(fits) ?? 1;
}
