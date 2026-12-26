/**
 * Smart-TV engines run years-old Chromium (webOS 4 → 53, Tizen 4 → 56, webOS 5 → 68), and bundlers
 * lower syntax but never add missing built-ins. The runtime therefore sticks to ES2015 built-ins:
 * no `Object.values/entries` (54), `padStart` (57), `flat/flatMap` (69)… `scripts/tv-check.mjs` enforces it.
 */

/** `Object.values` for engines without it. */
export function valuesOf<T>(object: Readonly<Record<string, T>>): T[] {
  return Object.keys(object).map((key) => object[key]!);
}
