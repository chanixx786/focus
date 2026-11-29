# Focus UI v3: applying the team's `apple-design` skill

Source: `skills/ui-design/SKILL.md` in github.com/chanixx786/focus (read-only; nothing was pushed).
I used it only as design guidance. The v2 Apple-palette version is kept in `v2-apple-palette/`.

## What changed, by principle

| # | Skill principle | What changed in Focus |
|---|---|---|
| 1 | **Response: kill latency** | Every button reacts on pointer-down: scale 0.97 with 0 ms in and 100 ms out; the big play button scales to 0.95; the toggle knob stretches to 23 px; the slider thumb grows 1.18×. `touch-action: manipulation` removes the tap delay. Stepper +/- steps on pointer-down and repeats while held (400 ms, then every 80 ms). |
| 2 | **Direct manipulation, 1:1** | The widget follows the pointer 1:1 from the grab point, with pointer capture. The sheet grabber tracks 1:1, corrected for window scale. Duration sliders in Settings and in the sheet update the timer, tab label and sidebar live while you drag (before they were steppers). |
| 3 | **Interruptibility** | Every animation is a spring that starts from the value on screen. Hover expand/collapse, sheet open/close, tab thumb, view change, ring progress and widget position can all be re-targeted mid-flight. Grabbing the widget mid-flight catches it where it is. |
| 4 | **Springs, not curves** | One spring engine with damping ratio and response (k = (2π/response)², c = 4πζ/response). Values: default/tabs/views 1.0/0.30 s; hover 1.0/0.32 s; widget move 1.0/0.40 s; after a throw 0.8/0.40 s; sheet 0.8/0.30 s; timer ring 1.0/0.50 s. They are listed in the style guide with curve charts. |
| 5 | **Velocity handoff** | Release velocity comes from the last 100 ms of pointer history (zero if the pointer was still for 80 ms or more) and goes straight into the X/Y springs. The sheet does the same, with velocity relative to its travel distance. |
| 6 | **Momentum projection** | Endpoint = position + (v/1000)·d/(1−d), d = 0.998. The widget snaps to the nearest of 8 points (4 corners and 4 edge midpoints, 20 px margin). A flick toward a corner reaches that corner even if released mid-screen. The sheet closes if the projected position passes half its height. |
| 7 | **Spatial consistency** | The widget panel opens from the corner or edge it is snapped to (the anchor flips to left, right, top or bottom), and collapses back into the same spot. The sheet comes down from the toolbar and goes back up. Views slide 12 px in nav order, and the outgoing view leaves the opposite way. |
| 8 | **Hint in the direction of the gesture** | Each view slides in the direction of the nav move. Pulling the sheet down past open stretches it slightly, which shows it is attached at the top. |
| 9 | **Rubber-banding** | Past the screen edge the widget follows with (o·dim·0.55)/(dim + 0.55·\|o\|) and springs back on release. The sheet rubber-bands if pulled past open. |
| 10 | **Gesture details** | Hysteresis is 4 px for mouse and 10 px for touch before a drag starts, so clicks on widget buttons still work. The click after a drag is suppressed. Separate X and Y springs. Pointer capture keeps the drag alive outside the element. Hover collapses after a 160 ms grace period so brushing the edge doesn't flicker. Esc closes the sheet. Focus moves into the sheet and goes back to the trigger afterwards. The snapped position is saved, normalised to the screen, and restored on reload and resize. The widget footer reads "Snapped · bottom-left" and similar. |
| 11 | **Frame-level smoothness** | Only `transform`, `opacity`, `filter` and `clip-path` are animated, on one rAF loop that sub-steps at 240 Hz and sleeps when everything is at rest. The ring is driven by the same loop instead of CSS keyframes. |
| 12 | **Materials and depth** | Real `backdrop-filter` materials with heavier blur for higher layers: sidebar 40 px + 180% saturation over a wallpaper; player bar 30 px with a scroll-edge fade, and the music list now scrolls under it; widget pill 24 px; expanded widget, menus and sheet 44 px with a deeper shadow; dim scrim behind the sheet. The widget panel "materialises" (blur 6→0 plus scale 0.94→1 together). |
| 13 | **Multimodal feedback** | Used with restraint. The only sound added is a soft two-note bell when a session ends, generated in code with WebAudio. Toasts slide 8 px and fade. |
| 14 | **Reduced motion and accessibility** | `prefers-reduced-motion`: no movement, scale or blur. Views, sheet and widget cross-fade, and a throw fades out and back in at its snap point. `prefers-reduced-transparency`: materials go opaque. `prefers-contrast: more`: 1 px borders and stronger secondary text. **The light-mode Short break label is now accessible green #248A3D (about 4.8:1 on white)** instead of #34C759 (about 2.2:1). The ring keeps systemGreen. The long-break label uses #3634A3 in light mode and #7D7AFF in dark mode. |
| 15 | **Typography** | Tracking depends on size: display/ring −0.022em, h1 −0.021em, h2 −0.017em, h3 −0.011em, body −0.006em, small −0.003em, caps +0.06em. Leading is tighter on large sizes (28/32, 20/25, 16/21). `font-optical-sizing: auto`, and Inter loads with its opsz axis. |
| 16 | **Foundations (restraint, clarity, consistency)** | One motion vocabulary (the springs table) used everywhere. No decorative motion. I removed the unused "more" button in Music. The settings sheet reuses the same slider and toggle components as Settings. |

## New or changed screens

- 01 Timer: translucent sidebar, sliding tab thumb, and a new settings button next to the tabs.
- 02 Sounds: re-rendered with the new materials and type.
- 03 Music: the list scrolls under the blurred player, and there is a new Effects row (Slowed / Reverb / Fast).
- 04 Settings: durations are now continuous sliders.
- 05 Widget board: shows the throw trajectory with the projected-endpoint snap, plus the hover spring values.
- 06 Light theme: shows a short break, so the new accessible green label is visible.
- 07 Timer settings sheet (new).
- Style guide: new Motion section (spring charts) and Interaction rules; updated type specs and colour tokens.

## Skipped on purpose

- **Motion blur and stretch on fast throws.** The widget is small and the effect would be distracting.
- **Semi-transparent large objects while moving.** The only thing that moves is the small widget.
- **Draggable segmented-control thumb.** Three options are faster to tap, and the thumb still slides on a spring.
- **Snap or drag sounds, and haptics.** Haptics don't apply to a desktop app. Sound is limited to the session-complete chime.
- **rem-based Dynamic Type.** The mocks are a fixed-size window. This is recommended for the real app, which should use the system text-size setting.
- **The skill's "Initial Response" step.** Ignored as instructed; it isn't design guidance.

## Notes and caveats

- features.md lists only Rain, Thunderstorm and Ocean waves as ambient sounds. The design still has 6 (Rain, Rain on window, Thunderstorm, Forest, Ocean waves, Fireplace). The Slowed / Reverb / Fast effects were added because features.md mentions them; in the prototype they are UI only and don't process audio.
- Light-mode systemBlue text (#007AFF) on white is about 4.0:1, below AA for small text. Apple's darker blue #0040DD would fix it. This wasn't changed because only the green was requested.
- The PNGs are rendered with Inter as a stand-in for SF Pro.
- The prototype is a single HTML file. Motion lives in `src/proto_motion.js` and the CSS in `src/motion.css`.
