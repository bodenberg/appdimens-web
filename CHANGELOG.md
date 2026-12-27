# Changelog

## Latest — in production (`main`)

- **Behaviour change (accessibility): text grows with the browser's page zoom.** `ssp`, the `sp` units of every strategy, `csp`, `space*Sp`
  and their CSS variables used to cancel the zoom: at 200 % the text kept its size on the screen, which fails WCAG 1.4.4. Now it is
  twice as large, like ordinary `px` text. At 100 % nothing changes. Layout (`dp`) still follows the window; `sem`, `fontScale: false` and
  custom strategies with `fontScale: 'ignore'` still ignore the user's settings. Check boxes with a fixed height that hold text.
  `configure({ pageZoom: 1 })` restores the old behaviour. New: the `pageZoom` option, `DimenMetrics.pageZoom` and
  `DimenMetrics.textMetrics`. Limits (pages opened already zoomed in some browsers, element scopes, pure CSS) are in
  [Runtime › Page zoom](docs/runtime.md#page-zoom).

- **Security:** very long hostile text can no longer freeze the page: `dimenCss()` and stylesheets with many unclosed `url(`, `data-dimen` values
  with long runs of spaces, and strategy JSON with an unclosed string took seconds, growing with the square of the size. They are now linear,
  with the same results. Development tools (Vite, undici, parse5) updated to patched versions; the package itself has no dependencies.
- **Fix (`webdimens/custom`):** formulas and JSON documents nested without end are refused with the normal error (more than 64 levels, or 300 operators in a formula). They threw `RangeError: Maximum call stack size exceeded`.
- **Fix: the CDN bundles load on older smart TVs.** They failed before running on LG webOS TV 4 and 5 (Chromium 53 and 68) and on
  Samsung Tizen 4 and 5.0 (Chromium 56 and 63): the file had ES2018 syntax and called `flatMap`, `toggleAttribute` and other newer
  built-ins. They are now ES2015 and need only what Chromium 53 has. `scripts/tv-check.mjs` guards it in CI.
- **Fix:** a modifier class alone on its element (`<section class="ad-power">`) already in the page when the runtime starts now
  registers its strategy. It was skipped unless the same element also had a dimension class.
- **Fix:** an Electron app whose name contains "aft" plus a letter ("Draftly") is no longer detected as a Fire TV.
- **Examples:** a complete example app in [examples/app](examples/app/index.html), checked in a real browser in CI.
- **Docs:** new [Platforms](docs/platforms.md) guide: Tizen, webOS, Fire OS and Vega OS, Electron, Tauri, WordPress, Wix, other site
  builders and frameworks.
- **New entry `webdimens/custom`: custom scaling strategies.** Port of the Android module `appdimens-dynamic-custom`.
  - **Config format:** the same as every AppDimens platform (`custom-strategy.schema.json`). It covers reference frame, axis, curves (linear, power, logarithmic, interpolated, constant, breakpoints, free-form text `expression`, function), a per-value text `formula`, factor and value bounds, aspect ratio, font-scale policy, and rules per device class / screen range / orientation / multi-window.
  - **Simplest form — write the math:** typed one-liners whose scope has the same names as the text language, so the editor autocompletes them (`ScreenScope` / `FormulaScope`: `base sw width height ratio aspectRatio`, boolean flags `tablet tv landscape…`, `pow clamp min max lerp…`): `customScaleStrategy(({ width, clamp }) => clamp(width / 360, 0.85, 1.8))` (factor, once per window, auto id `scale#<n>`) and `scalingFormula(({ base, sw, pow }) => base * pow(sw / 360, 0.8))` (final value, auto id `formula#<n>`). As text for JSON / remote config: `scalingFormula('…')` (shared per text; `{ id }` registers it) and `cdp(16, 'base * …')` (any string strategy that is not an id is a formula). Formulas shaped `base * (…)` are screen-only: one multiply per value and a CSS variable for `css()`, bit-identical to evaluating them per value.
  - **Composition:** `extends` built-ins and presets.
  - **APIs:** `cdp` / `csp` / `cdpPx` / `cspPx`, `brand.css(16)`, and the CSS variables `--cdp-<id>` / `--csp-<id>`.
  - **Literals:** `16cdp-brand` works in `dimens()`, `dimenCss()`, `<style data-webdimens>` and the PostCSS plugin.
  - **Framework helpers:** React `ScalingStrategyProvider` / `useScalingStrategy`, Vue `provideScalingStrategy` / `useScalingStrategy` / `useCdp`, Svelte `scalingStrategy()`, Angular `provideScalingStrategy` / `injectScalingStrategy`.
  - **CDN:** included in the global bundle.
  - **Tests:** a cross-platform parity fixture shared with the Kotlin reference engine.

## 3.2.1

- **Fix:** bundlers that honour `sideEffects` (Vite / Rolldown, esbuild) could drop the scaled strategy registration when an app
  only called `install()`, leaving `var(--sdp)` undefined. `install()` now registers the scaled strategy explicitly; a
  regression test bundles the package with Rolldown.
- Strategies register on demand: JS tokens (`dimen('16fsdp')`), dimension classes, `data-dimen` and `ad-<strategy>` classes
  register their strategy automatically (no more "import the strategy module" error).
- `install({ strategies: ['fluid', …] | 'all' })` pre-registers strategies used only by hand-written CSS or PostCSS output;
  unknown ids throw `RangeError`.
- Declarative compiler: per-`<style data-webdimens>` observers, attribute changes re-visit only the element, literal scan skips
  `url()` and quoted strings.
- Complete documentation in `docs/` (English and Portuguese): getting started, concepts, Android migration, declarative units,
  CSS/PostCSS, JavaScript API, API reference, strategies, runtime, frameworks, SSR, resize, units, performance, recipes,
  troubleshooting, contributing.
- Runnable examples (`examples/`) checked in Chromium in CI; documentation link checker (`scripts/docs-check.mjs`).

## 3.2.0 — port of AppDimens Dynamic 3.2.0

Full rewrite. The web library now mirrors [appdimens-dynamic](https://github.com/bodenberg/appdimens-dynamic) 3.2.0 (Android).
The 2.x API (BALANCED/13-strategy builder, `Fixed` / `Dynamic` / `Fluid` classes) has been removed.

- `DimenMetrics` immutable viewport snapshot with the Android derived factors (scale, AR, power/log/diagonal/perimeter/interpolated).
- Runtime (`DimenCache` analogue): event-driven invalidation, precomputed per-strategy factor tables, one-multiply accessors.
- 12 strategies with the Android names and suffix rules (`sdp`, `sdpa`, `sdpi`, `sdpia`, `Px`, inverters `Ph/Lh/Pw/Lw`, `sp`/`em`): scaled, percent, power, fluid, auto, diagonal, fill, fit, interpolated, logarithmic, perimeter, density — 3,828 generated API names (3,816 functions + 12 builder classes).
- Facilitators `Rotate` / `Mode` / `Qualifier` / `Screen` (+ `Px`, sp, h/w axes), `plain*` branches, `toDynamic<Strategy>Dp/Px/Sp/SpPx`.
- Builders `scaledDp()` / `<strategy>Dp()` with `.screen()` priority rules identical to Android, memoized per snapshot.
- CSS custom properties for every token (constructable stylesheet, CSP-safe), pure-CSS fallback stylesheets, SCSS functions.
- Element scopes (`createDimenScope`) — per-container snapshots.
- `webdimens/resize` (step table + binary search, DOM and canvas text fitting, bounds) and `webdimens/units` (mm / cm / inch).
- Percent literal `space*` API.
- React, Vue 3, Svelte and Angular (signals) bindings; CDN global bundles (full ≈10 KB gzip, lite ≈7 KB gzip).
- **Write units instead of px**:
  - classes `p:16sdp`, `fs@landscape:24ssp`, `p@tv@sw600:48sdp`, `m:8sdp_16sdp`, `--gap:12sdp`, `!` for `!important`;
  - `data-dimen="padding: 8sdp 16sdp; font-size@tv: 28ssp"`; `<style data-webdimens>` blocks;
  - Android-qualifier conditions (`@landscape`/`@portrait`, `@sw600`/`@w600`/`@h600`, `@tv` … `@fold-half`, `@mw`) with the `.screen()` priority order;
  - modifier classes `ad-a`, `ad-i`, `ad-ia`, `ad-<strategy>` (flags / strategy for a subtree via custom-property redirection);
  - `<html data-ad-mode / data-ad-orientation / data-ad-multi-window>` kept in sync;
  - `webdimens/postcss` plugin (`padding: 16sdp`, nested `@dimen <conditions> { … }`);
  - JS: `dimen('16sdp')`, `dimenCss()`, `dimens({...})` (responsive style objects), `dimensPx()`, `parseToken()`, `dimenClassesToCss()` for SSR.
- Agent skills (`skills/SKILL.md`, `reference.md`, `library-map.md`) and `LLMS.txt`, shipped in the package.
- Parity test-suite against an independent transcription of the Kotlin kernels; real-browser smoke test.
