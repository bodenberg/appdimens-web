# TVs, desktop shells, CMSs and site builders

webdimens runs wherever HTML and CSS draw the screen. This page covers the hosts that need more than `npm install`: what works,
what to configure and what does not apply. For React, Vue, Svelte, Angular and SSR see [Frameworks](./frameworks.md) and
[SSR](./ssr.md).

| Host | Works with | What to do |
|---|---|---|
| Samsung TV (Tizen 4+), LG TV (webOS TV 4+) | the CDN bundle, copied into the app | [Smart TVs](#smart-tvs-tizen-and-webos) |
| Fire TV and Fire tablets, web app | the CDN bundle or npm | [Fire OS and Vega OS](#fire-os-and-vega-os) |
| Electron, Tauri, Wails, Neutralino | npm or the bundle | [Desktop shells](#desktop-shells-electron-tauri) |
| Capacitor, Ionic, Cordova, PWA, browser extension | npm or the bundle | nothing special: the web view is the viewport |
| WordPress | the bundle, enqueued | [WordPress](#wordpress) |
| Wix, Webflow, Squarespace, Shopify and other builders | the CDN `<script>` | [Wix and other site builders](#wix-and-other-site-builders) |
| Astro, Solid, Preact, Qwik, Lit, Alpine, htmx, Blazor, Rails, Django, Laravel | classes, `data-dimen`, `var(--sdp)` | [Any other web framework](#any-other-web-framework) |
| React Native for Web / Vega OS | — | use [appdimens-react-native](https://github.com/bodenberg/appdimens-react-native) |
| Flutter web, Compose for Web | — | they draw their own canvas: use appdimens-flutter or appdimens-kmp |

## Smart TVs (Tizen and webOS)

TV apps are web apps, but the engine is as old as the TV. The CDN bundles are compiled to ES2015 and use only built-ins that
exist in Chromium 53, so they load untranspiled on these models:

| TV year | Samsung (Tizen) | LG (webOS TV) | webdimens |
|---|---|---|---|
| 2026 | 10.0 · Chromium 130 | 26 · Chromium 132 | yes |
| 2025 | 9.0 · 120 | 25 · 120 | yes |
| 2024 | 8.0 · 108 | 24 · 108 | yes |
| 2023 | 7.0 · 94 | 23 · 94 | yes |
| 2022 | 6.5 · 85 | 22 · 87 | yes |
| 2021 | 6.0 · 76 | 6.x · 79 | yes |
| 2020 | 5.5 · 69 | 5.x · 68 | yes |
| 2018–2019 | 4.0 · 56, 5.0 · 63 | 4.x · 53 | yes |
| 2017 and older | 3.0 · 47 | 3.x · 38 | no: these engines have no CSS custom properties |

Engine versions: [Samsung](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html) ·
[LG](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine).

Copy `node_modules/webdimens/dist/webdimens.global.js` into the app package, so it does not depend on the network:

```html
<script src="js/webdimens.global.js"></script>
<main class="p:16sdp">
  <h1 class="fs:20ssp fs@tv:14ssp">Continue watching</h1>
  <button class="p:6sdp_12sdp r:4sdp fs:10ssp">Play</button>
</main>
```

- **Sizes.** The app window is normally 1920 × 1080 CSS px, so the smallest width is 1080 and `sdp(16)` is 57.6 px, 5.3 % of the
  height. Set `"resolution": "1280x720"` in webOS `appinfo.json` for Full HD models and the same layout becomes 38.4 px, still 5.3 %.
- **Same proportion as Android TV for the linear strategies.** Android TV reports 960 × 540 dp at density 2, so `16.sdp` also
  covers 57.6 physical px. The curved strategies (`auto`, `logarithmic`, `power`, `fluid`, …) and the `@sw…` thresholds see 1080
  instead of 540 and give different results. Give TVs their own value with `@tv`, or a [custom strategy](./custom.md).
- **UI mode.** `TELEVISION` is detected from the user agent on both systems, so `@tv` works. Force it with
  `install({ uiModeType: UiModeType.TELEVISION })` if your container changes the user agent.
- **Your own bundle.** The npm entries ship ES2020 syntax: let your bundler lower them (`build.target: 'chrome56'` in Vite). For
  webOS TV 4 (Chromium 53) load the CDN bundle: bundlers lower syntax but do not add missing built-ins.
- **CSS on old engines.** The [pure-CSS fallback](./css.md) uses `min()`, which needs Chromium 79. With the runtime loaded it is not
  needed. Flexbox `gap` needs Chromium 84: use margins on TVs up to 2021 (Tizen 6.0, webOS TV 6.x).

`node scripts/tv-check.mjs` guards this in CI: it parses the bundles as ES2015 and runs them with the newer built-ins removed.

## Fire OS and Vega OS

Amazon devices run two different systems:

| System | Your app is… | Use |
|---|---|---|
| Fire OS (Android based) | Android, Compose or Views | [appdimens-dynamic](https://github.com/bodenberg/appdimens-dynamic): Fire OS 6 (API 25) and later |
| Fire OS | Flutter / React Native | appdimens-flutter / appdimens-react-native |
| Fire OS | a web app in a WebView | webdimens |
| Vega OS | React Native for Vega | [appdimens-react-native](https://github.com/bodenberg/appdimens-react-native) |
| Vega OS | content in the Vega WebView | webdimens |

In a WebView the Fire TV model code (`AFT…`) in the user agent selects `TELEVISION`. Amazon asks apps not to depend on the user
agent of the Vega WebView, so force the mode there:

```js
WebDimens.install({ uiModeType: 'TELEVISION' });
```

## Desktop shells (Electron, Tauri)

The window is the viewport: resizing, moving to a monitor with another scale and zooming all update the values.

```html
<!-- index.html of the renderer -->
<meta http-equiv="Content-Security-Policy" content="default-src 'self'">
<script src="./webdimens.global.js" defer></script>
```

With a bundler, call `install()` once in the renderer entry. Three things to know:

- **Multi-window.** A desktop window narrower than the screen counts as a split window, so the `i` variants (`sdpi`) return the
  unscaled value and `@mw` matches. If your app is not meant to behave like that, turn it off:
  `install({ multiWindow: false })`.
- **Wide windows.** `sdp` follows the smaller side, so a 1400 × 900 window scales by 3. Desktop interfaces usually want calmer
  growth: `ad-auto` or `ad-logarithmic` on the root element, or a [custom strategy](./custom.md) with a maximum.
- **Content Security Policy.** `default-src 'self'` is enough: the generated CSS uses constructable stylesheets, which CSP does
  not block. Older system web views (Tauri on macOS before Safari 16.4) fall back to a `<style>` element; pass `cssNonce` there.

## WordPress

Two ways, with the same class and variable names:

- **CSS only, no script:** the plugin in [appdimens-php](https://github.com/bodenberg/appdimens-php) (folder `wordpress/`), for
  WordPress 6.9 and later. The same repository covers Laravel and Symfony.
- **webdimens, below:** adds the aspect-ratio and multi-window variants, the browser font size, exact curves and automatic device
  modes such as `@tv`. If a page loads both, the webdimens values win.

Enqueue the bundle from a small plugin or the theme's `functions.php`. Copy the file into the plugin so the site does not depend
on a CDN:

```php
<?php
/**
 * Plugin Name: Site webdimens
 */
add_action( 'enqueue_block_assets', function () {
	wp_enqueue_script(
		'webdimens',
		plugins_url( 'webdimens.global.js', __FILE__ ),
		array(),
		'3',
		array( 'in_footer' => false, 'strategy' => 'defer' )
	);
} );
```

`enqueue_block_assets` runs on the site and also inside the block editor's canvas, which is an `<iframe>`, a separate document
that needs its own runtime. Then use any of these:

- **Theme CSS:** `padding: calc(16 * var(--sdp));` in `style.css`, or in *Styles → Additional CSS*. This is the most robust form.
- **Blocks:** *Advanced → Additional CSS class(es)*: `p:16sdp fs@tv:28ssp`.
- **Custom HTML block and templates:** classes or `data-dimen`.

Page caching is safe: the HTML is the same for every visitor and the sizes are computed in the browser. For sizes generated by
the server see [SSR](./ssr.md).

## Wix and other site builders

Any builder that lets you add code to `<head>` can load the runtime:

```html
<script src="https://cdn.jsdelivr.net/npm/webdimens@3/dist/webdimens.global.js"></script>
```

**Wix.** Add it in *Settings → Custom Code*, placed in **Head**, on all pages. The site must be
[published with a connected domain](https://support.wix.com/en/article/wix-editor-embedding-custom-code-on-your-site.md). Limits:

- The Wix editor positions its own elements, so webdimens does not resize them. It applies to markup you control.
- The place for that markup is a [custom element](https://dev.wix.com/docs/velo/velo-only-apis/$w/custom-element/introduction),
  which needs a Premium plan. The CSS variables reach its shadow root: `padding: calc(16 * var(--sdp))`. The class compiler does
  not scan shadow roots; see [Web Components and Shadow DOM](./frameworks.md#web-components-and-shadow-dom).
- An HTML embed is an `<iframe>`: it needs its own `<script>`, and the viewport there is the embed, not the page.
- Sites built as code with Wix's headless tools are ordinary web projects: use npm.

**Webflow, Squarespace, Shopify, Framer and others.** Same script in the site-wide head code (in Shopify, `layout/theme.liquid`). Put
the classes on the elements where the builder accepts custom class names, or write `var(--sdp)` in the custom CSS. If the
builder rewrites `:` or `@` in class names, use `data-dimen` or the CSS variables.

## Any other web framework

No binding is needed for sizes in markup or CSS: install the runtime once in the browser and write the units.

| Framework | Install once | Then |
|---|---|---|
| Astro | `<script>import { install } from 'webdimens'; install();</script>` in the base layout | classes; `import 'webdimens/css'` for the first paint |
| Solid, Preact, Qwik, Lit, Alpine | `install()` in the client entry | classes; for numbers in JavaScript, `subscribe()` |
| htmx, Hotwire, Livewire | the bundle in the base template | classes: a `MutationObserver` compiles markup added later |
| Blazor, Rails, Django, Laravel, Spring, Phoenix | the bundle in the base template | classes or CSS variables; the server never computes sizes |

## Where not to use it

Email HTML (clients drop scripts and CSS variables), PDF and print (use pt or mm), and images with fixed pixels.

Next: [Runtime](./runtime.md) · [Back to the index](./README.md)
