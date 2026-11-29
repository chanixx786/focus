# Focus

## Project overview

Focus is a floating desktop app for staying in deep work. It puts a Pomodoro timer, ambient sounds, and a music player in one window, plus an always-on-top widget whose face is the Orbi mascot. The widget can be dragged, remembers its corner, and Orbi’s expression follows the timer (focusing, break, paused, done).

Product behaviour is described in `context/features.md`. Interaction and visual decisions follow `.agents/skills/ui-design/SKILL.md` (Apple’s fluid-interface guidance). How those principles were applied is recorded in `design-system/docs/DESIGN-NOTES.md`.

## Technology stack

The application framework is not decided yet. What is in the repo today:

- **Design tokens.** W3C DTCG JSON in `design-system/tokens/focus-tokens.dtcg.json`, built to CSS custom properties (dark and light, via `prefers-color-scheme` and `data-theme`), plus JSON and JS. The build is `design-system/scripts/build-tokens.mjs`. Generated files live in `design-system/css/` and are committed.
- **Documentation site.** Plain HTML, CSS, and JS in `design-system/site/`, assembled by `design-system/scripts/build-site.mjs` and deployed to GitHub Pages from `main`.
- **Clickable HTML prototype.** `design-system/prototype/index.html`, with the original ambient loops in `design-system/sounds/`.

## Design system

Start at `design-system/README.md`.

- Tokens and generated CSS: `design-system/tokens/`, `design-system/css/`
- Site source: `design-system/site/`
- Orbi: `design-system/orbi/` (`mono` for light surfaces, `reversed` for the dark widget)
- Screens: `design-system/screens/`
- Sounds: `design-system/sounds/`
- Prototype: `design-system/prototype/`
- Notes: `design-system/docs/DESIGN-NOTES.md`

Published docs, after GitHub Pages is set to **GitHub Actions**: <https://chanixx786.github.io/focus/>

## Coding standards

- The token JSON is the source of truth. Regenerate the CSS with the build script and commit the output.
- Use the system font stack. Tracking and leading come from the type tokens. Don’t invent one letter-spacing for every size.
- Motion a person can grab uses the spring damping and response in the tokens, starting from the value on screen. Respect `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast`.
- Pressed controls respond on pointer-down.

## Architecture

There is no application shell yet. The prototype is the interaction reference. The documentation site is static and has no framework. When an app framework is chosen, it should consume `design-system/css/focus-tokens.css` (or the JS export) rather than hard-coding colours and springs.
