# TVs, apps desktop, CMSs e construtores de sites

O webdimens roda onde HTML e CSS desenham a tela. Esta página cobre os ambientes que pedem mais do que `npm install`: o que
funciona, o que configurar e o que não se aplica. Para React, Vue, Svelte, Angular e SSR veja [Frameworks](./frameworks.md) e
[SSR](./ssr.md).

| Ambiente | Funciona com | O que fazer |
|---|---|---|
| TV Samsung (Tizen 4+), TV LG (webOS TV 4+) | o bundle de CDN, copiado para o app | [Smart TVs](#smart-tvs-tizen-e-webos) |
| Fire TV e tablets Fire, app web | o bundle de CDN ou npm | [Fire OS e Vega OS](#fire-os-e-vega-os) |
| Electron, Tauri, Wails, Neutralino | npm ou o bundle | [Apps desktop](#apps-desktop-electron-tauri) |
| Capacitor, Ionic, Cordova, PWA, extensão de navegador | npm ou o bundle | nada especial: a web view é o viewport |
| WordPress | o bundle, enfileirado | [WordPress](#wordpress) |
| Wix, Webflow, Squarespace, Shopify e outros construtores | o `<script>` de CDN | [Wix e outros construtores de sites](#wix-e-outros-construtores-de-sites) |
| Astro, Solid, Preact, Qwik, Lit, Alpine, htmx, Blazor, Rails, Django, Laravel | classes, `data-dimen`, `var(--sdp)` | [Qualquer outro framework web](#qualquer-outro-framework-web) |
| React Native para Web / Vega OS | — | use o [appdimens-react-native](https://github.com/bodenberg/appdimens-react-native) |
| Flutter web, Compose para Web | — | desenham o próprio canvas: use appdimens-flutter ou appdimens-kmp |

## Smart TVs (Tizen e webOS)

Apps de TV são apps web, mas o motor tem a idade da TV. Os bundles de CDN são compilados para ES2015 e usam apenas funções nativas
que existem no Chromium 53, então carregam sem transpilação nestes modelos:

| Ano da TV | Samsung (Tizen) | LG (webOS TV) | webdimens |
|---|---|---|---|
| 2026 | 10.0 · Chromium 130 | 26 · Chromium 132 | sim |
| 2025 | 9.0 · 120 | 25 · 120 | sim |
| 2024 | 8.0 · 108 | 24 · 108 | sim |
| 2023 | 7.0 · 94 | 23 · 94 | sim |
| 2022 | 6.5 · 85 | 22 · 87 | sim |
| 2021 | 6.0 · 76 | 6.x · 79 | sim |
| 2020 | 5.5 · 69 | 5.x · 68 | sim |
| 2018–2019 | 4.0 · 56, 5.0 · 63 | 4.x · 53 | sim |
| 2017 e anteriores | 3.0 · 47 | 3.x · 38 | não: esses motores não têm propriedades customizadas CSS |

Versões dos motores: [Samsung](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html) ·
[LG](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine).

Copie `node_modules/webdimens/dist/webdimens.global.js` para o pacote do app, para não depender da rede:

```html
<script src="js/webdimens.global.js"></script>
<main class="p:16sdp">
  <h1 class="fs:20ssp fs@tv:14ssp">Continuar assistindo</h1>
  <button class="p:6sdp_12sdp r:4sdp fs:10ssp">Assistir</button>
</main>
```

- **Tamanhos.** A janela do app costuma ter 1920 × 1080 px CSS, então a menor largura é 1080 e `sdp(16)` vale 57,6 px, 5,3 % da
  altura. Com `"resolution": "1280x720"` no `appinfo.json` do webOS, para modelos Full HD, o mesmo layout vira 38,4 px, ainda 5,3 %.
- **Mesma proporção do Android TV nas estratégias lineares.** O Android TV informa 960 × 540 dp com densidade 2, então `16.sdp`
  também cobre 57,6 px físicos. As estratégias curvas (`auto`, `logarithmic`, `power`, `fluid`, …) e os limites `@sw…` enxergam 1080 em
  vez de 540 e dão resultados diferentes. Dê às TVs um valor próprio com `@tv`, ou use uma
  [estratégia personalizada](./custom.md).
- **Modo de UI.** `TELEVISION` é detectado pelo user agent nos dois sistemas, então `@tv` funciona. Force com
  `install({ uiModeType: UiModeType.TELEVISION })` se o seu contêiner mudar o user agent.
- **Seu próprio bundle.** As entradas npm usam sintaxe ES2020: deixe o bundler convertê-las (`build.target: 'chrome56'` no Vite).
  Para webOS TV 4 (Chromium 53) carregue o bundle de CDN: bundlers convertem sintaxe, mas não adicionam funções nativas ausentes.
- **CSS em motores antigos.** O [fallback em CSS puro](./css.md) usa `min()`, que exige Chromium 79. Com o runtime carregado ele não é
  necessário. `gap` em Flexbox exige Chromium 84: use margens em TVs até 2021 (Tizen 6.0, webOS TV 6.x).

O `node scripts/tv-check.mjs` protege isso no CI: analisa os bundles como ES2015 e os executa sem as funções nativas mais novas.

## Fire OS e Vega OS

Os aparelhos da Amazon usam dois sistemas diferentes:

| Sistema | Seu app é… | Use |
|---|---|---|
| Fire OS (baseado em Android) | Android, Compose ou Views | [appdimens-dynamic](https://github.com/bodenberg/appdimens-dynamic): Fire OS 6 (API 25) em diante |
| Fire OS | Flutter / React Native | appdimens-flutter / appdimens-react-native |
| Fire OS | um app web em WebView | webdimens |
| Vega OS | React Native for Vega | [appdimens-react-native](https://github.com/bodenberg/appdimens-react-native) |
| Vega OS | conteúdo na WebView do Vega | webdimens |

Em uma WebView, o código do modelo Fire TV (`AFT…`) no user agent seleciona `TELEVISION`. A Amazon pede que os apps não dependam do
user agent da WebView do Vega, então force o modo nela:

```js
WebDimens.install({ uiModeType: 'TELEVISION' });
```

## Apps desktop (Electron, Tauri)

A janela é o viewport: redimensionar, mudar para um monitor com outra escala e dar zoom atualizam os valores.

```html
<!-- index.html do renderer -->
<meta http-equiv="Content-Security-Policy" content="default-src 'self'">
<script src="./webdimens.global.js" defer></script>
```

Com um bundler, chame `install()` uma vez na entrada do renderer. Três pontos importantes:

- **Multi-janela.** Uma janela desktop mais estreita que a tela conta como janela dividida, então as variantes `i` (`sdpi`) devolvem o
  valor sem escala e `@mw` casa. Se o seu app não deve se comportar assim, desligue: `install({ multiWindow: false })`.
- **Janelas largas.** `sdp` segue o lado menor, então uma janela de 1400 × 900 escala por 3. Interfaces desktop costumam pedir um
  crescimento mais calmo: `ad-auto` ou `ad-logarithmic` no elemento raiz, ou uma [estratégia personalizada](./custom.md) com máximo.
- **Content Security Policy.** `default-src 'self'` basta: o CSS gerado usa folhas construíveis, que a CSP não bloqueia. Web views
  de sistema mais antigas (Tauri no macOS antes do Safari 16.4) recorrem a um elemento `<style>`; passe `cssNonce` nelas.

## WordPress

Há duas formas, com os mesmos nomes de classes e variáveis:

- **Só CSS, sem script:** o plugin do [appdimens-php](https://github.com/bodenberg/appdimens-php) (pasta `wordpress/`), para
  WordPress 6.9 ou mais novo. O mesmo repositório atende Laravel e Symfony.
- **webdimens, abaixo:** acrescenta as variantes de proporção da tela e de multi-janela, o tamanho de fonte do navegador, as curvas
  exatas e os modos de aparelho automáticos, como `@tv`. Se a página carregar os dois, valem os valores do webdimens.

Enfileire o bundle em um plugin pequeno ou no `functions.php` do tema. Copie o arquivo para o plugin, para o site não depender de
uma CDN:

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

O `enqueue_block_assets` roda no site e também dentro do canvas do editor de blocos, que é um `<iframe>`, um documento separado que
precisa do próprio runtime. Depois use qualquer uma destas formas:

- **CSS do tema:** `padding: calc(16 * var(--sdp));` no `style.css`, ou em *Estilos → CSS adicional*. É a forma mais robusta.
- **Blocos:** *Avançado → Classe(s) CSS adicional(is)*: `p:16sdp fs@tv:28ssp`.
- **Bloco HTML personalizado e templates:** classes ou `data-dimen`.

Cache de página é seguro: o HTML é igual para todos os visitantes e os tamanhos são calculados no navegador. Para tamanhos gerados
no servidor veja [SSR](./ssr.md).

## Wix e outros construtores de sites

Qualquer construtor que permita adicionar código ao `<head>` pode carregar o runtime:

```html
<script src="https://cdn.jsdelivr.net/npm/webdimens@3/dist/webdimens.global.js"></script>
```

**Wix.** Adicione em *Configurações → Código personalizado*, posicionado em **Head**, em todas as páginas. O site precisa estar
[publicado e com domínio conectado](https://support.wix.com/en/article/wix-editor-embedding-custom-code-on-your-site.md). Limites:

- O editor do Wix posiciona os próprios elementos, então o webdimens não os redimensiona. Ele vale para a marcação que você controla.
- O lugar dessa marcação é um [elemento personalizado](https://dev.wix.com/docs/velo/velo-only-apis/$w/custom-element/introduction),
  que exige um plano Premium. As variáveis CSS chegam ao shadow root dele: `padding: calc(16 * var(--sdp))`. O compilador de classes
  não analisa shadow roots; veja [Web Components e Shadow DOM](./frameworks.md#web-components-e-shadow-dom).
- Um embed de HTML é um `<iframe>`: precisa do próprio `<script>`, e o viewport ali é o do embed, não o da página.
- Sites feitos em código com as ferramentas headless do Wix são projetos web comuns: use npm.

**Webflow, Squarespace, Shopify, Framer e outros.** O mesmo script no código de head do site (no Shopify, `layout/theme.liquid`). Coloque
as classes nos elementos em que o construtor aceita nomes de classe próprios, ou escreva `var(--sdp)` no CSS personalizado. Se o
construtor reescrever `:` ou `@` nos nomes de classe, use `data-dimen` ou as variáveis CSS.

## Qualquer outro framework web

Tamanhos em marcação ou CSS não precisam de binding: instale o runtime uma vez no navegador e escreva as unidades.

| Framework | Instale uma vez | Depois |
|---|---|---|
| Astro | `<script>import { install } from 'webdimens'; install();</script>` no layout base | classes; `import 'webdimens/css'` para o primeiro paint |
| Solid, Preact, Qwik, Lit, Alpine | `install()` na entrada do cliente | classes; para números em JavaScript, `subscribe()` |
| htmx, Hotwire, Livewire | o bundle no template base | classes: um `MutationObserver` compila a marcação adicionada depois |
| Blazor, Rails, Django, Laravel, Spring, Phoenix | o bundle no template base | classes ou variáveis CSS; o servidor nunca calcula tamanhos |

## Onde não usar

HTML de e-mail (os clientes removem scripts e variáveis CSS), PDF e impressão (use pt ou mm) e imagens com pixels fixos.

Próximo: [Runtime](./runtime.md) · [Voltar ao índice](./README.md)
