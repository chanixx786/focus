# Focus design system

Tokens, Orbi, ambient loops, rendered screens, a clickable prototype, and a static documentation site. Anyone on the team can use them from this folder. The published site does not need a Figma seat or a GitHub login.

Published site, once Pages is enabled: <https://chanixx786.github.io/focus/>

## What’s in this folder

| Path | What it is |
| --- | --- |
| `tokens/focus-tokens.dtcg.json` | Source of truth. W3C DTCG tokens: colour (Dark and Light), materials, space, radius, blur, springs, and SF Pro type styles. |
| `css/` | Generated CSS custom properties, plus `tokens.json` and `tokens.js`. Commit these. Regenerate them; don’t edit them by hand. |
| `scripts/` | `build-tokens.mjs`, `build-site.mjs`, and a local preview server. Node only, no packages to install. |
| `site/` | Documentation site source: page fragments, `site.css`, `site.js`. |
| `dist/` | Built site. Gitignored. This is what GitHub Pages publishes. |
| `docs/` | Design notes, the style-guide and overview boards, and `focus.css` (the stylesheet baked into the prototype). |
| `orbi/` | Mascot SVGs. `mono/` is the dark ink used on light surfaces. `reversed/` is the light ink used as the widget face in dark mode. Each expression is its own file. |
| `screens/` | Rendered product frames, `01`–`07`. |
| `sounds/` | Six original ambient loops, MP3 and OGG, plus a short preview and the Cabin night mix. See `sounds/LICENSE-NOTE.txt`. |
| `prototype/index.html` | The clickable desktop prototype. It loads loops from `../sounds/`. |

## For designers

Open the prototype (`prototype/index.html`, or the Prototype link on the docs site) to click through the timer, the mixer, the music player, and the widget. Orbi’s files are plain SVG: download the expression you need from `orbi/mono/svg/` or `orbi/reversed/svg/`. `mascot.svg` in each set is the idle face.

Colour, type, and motion are the token file. Dark is the working appearance. Light reuses the same roles. The short-break label in light mode is `#248A3D` so it stays readable on white. How each fluid-interface principle landed is written up in `docs/DESIGN-NOTES.md`.

The loops are original, synthesised for Focus, and owned by the team. OGG is the gapless file. MP3 is the fallback. `sounds/README.txt` has length and loudness. The licence note was written when a generator folder sat next to the audio; the files it describes are the ones in `sounds/`.

## For developers

Link the generated stylesheet:

```html
<link rel="stylesheet" href="design-system/css/focus-tokens.css">
```

Dark tokens are the default on `:root`. Light tokens apply when the system is in light mode and the page has not set `data-theme`. Set the attribute to force a mode:

```html
<html data-theme="dark">
<html data-theme="light">
```

Semantic names switch with the theme: `--focus-bg-window`, `--focus-text-primary`, `--focus-accent-default`, `--focus-break-text`. Pinned names do not: `--focus-dark-bg-window`, `--focus-light-break-text`. Primitives (`--focus-gray-900`, `--focus-blue-light-strong`), space (`--focus-space-4`), radius, blur, springs, and type are the same in both themes.

`css/tokens.json` is the resolved token tree. `css/tokens.js` sets `window.FOCUS_TOKENS` to the same object.

Springs are a damping ratio and a response time, not a duration. The prototype and the docs site integrate

```text
k = (2π / response)²
c = 4πζ / response
```

with mass 1. Bounce (damping `0.8`) is only for a flick and for the sheet. Read the values with `getComputedStyle`:

```js
const style = getComputedStyle(document.documentElement);
const damping = parseFloat(style.getPropertyValue('--focus-motion-sheet-damping')); // 0.8
const response = parseFloat(style.getPropertyValue('--focus-motion-sheet-response')); // 300 (ms)
```

Type tokens carry their own tracking. Don’t apply one letter-spacing to every size. The family is SF Pro. The site and the prototype fall back through `-apple-system` to Inter, which is the stand-in used for the rendered screens.

### Rebuild

From the repo root:

```sh
node design-system/scripts/build-tokens.mjs
node design-system/scripts/build-site.mjs
node design-system/scripts/preview.mjs
```

The preview serves the built site at <http://127.0.0.1:4173/>. Commit `css/focus-tokens.css`, `css/tokens.json`, and `css/tokens.js` after a token change. `dist/` is rebuilt in CI and is not committed.

The prototype’s audio base is `../sounds/`, which resolves to `design-system/sounds/` in the repo and to `/sounds/` on the published site (the prototype is served from `/prototype/`).

## GitHub Pages

The workflow `.github/workflows/pages.yml` builds this site and deploys it with `actions/deploy-pages` on every push to `main`.

One-time setup, by someone who can change repository settings:

1. Open the repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

After the first successful run on `main`, the site is at:

<https://chanixx786.github.io/focus/>

The repository is public, so the site is public. Nothing in the workflow publishes from a pull request; only `main` (and a manual run of the workflow) deploys.
