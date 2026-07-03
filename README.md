# AETHER — Cinematic WebGL Hero

A scroll-driven, space-inspired premium hero experience for a high-end web
design agency. The hero video is not a background — it is re-photographed
every frame through a WebGL "virtual lens" whose zoom, distortion, grade and
exposure are driven by a single damped scroll timeline shared with the DOM
overlay.

**Zero build step, zero runtime dependencies** — Three.js is vendored, the
film asset lives in the repo. Serve the folder statically and it runs.

```bash
# any static server works
python3 -m http.server 8000
# → http://localhost:8000
```

## Architecture

```
index.html                     layer stack + scroll track (500vh)
styles/main.css                visual language, entrance choreography
src/
  main.js                      boot: autoplay arming, WebGL/fallback, veil
  core/
    App.js                     renderer, frame loop, render order
    ScrollController.js        raw scroll → damped progress [0..1]
    Timeline.js                progress → every cinematic parameter
  webgl/
    VideoPlane.js              film layer: video texture + lens shader
    Starfield.js               additive depth volume, camera travel
  ui/
    Interface.js               DOM acts driven from the same timeline
vendor/three.module.min.js     Three.js r160 (vendored, MIT)
assets/video/cosmos.mp4        hero film (1920×1080, 15 s seamless loop)
```

### Layer stack (bottom → top)

| z | layer        | role                                                    |
|---|--------------|---------------------------------------------------------|
| 0 | `<video>`    | texture source (hidden); visual fallback when no WebGL  |
| 1 | `<canvas>`   | WebGL stage: film quad, then starfield (additive)       |
| 2 | atmosphere   | CSS vignette frame + top/bottom fades                   |
| 3 | UI overlay   | chrome, rails, acts, CTA — pointer-events surgically on |
| 4 | veil         | black cover, lifts only once frames are flowing         |

### One timeline, two worlds

`ScrollController` damps `scrollY` into a frame-rate-independent progress
value. `Timeline.evaluate(p)` maps it to every parameter — shader uniforms
and DOM act opacities alike — so glass UI and lens always move as one body.

| scroll | act              | film                                            | interface                     |
|--------|------------------|--------------------------------------------------|-------------------------------|
| 0%     | 01 / SIGNAL      | film at rest, gentle vignette                    | headline + scroll hint        |
| 25%    | 02 / IMMERSION   | light distortion wakes, subtle zoom              | headline recedes, meta rails  |
| 50%    | 03 / DEPTH       | deeper zoom + parallax, cool deep-space grade    | statement passes through      |
| 75%    | 04 / CLARITY     | distortion resolves, exposure lifts, max clarity | finale + CTA emerges          |

Adjacent acts blend through eased `smoothstep` ranges — nothing switches,
everything settles.

### The lens (VideoPlane shader)

Single fullscreen quad, single pass — no `EffectComposer`, no intermediate
render targets:

- cover-fit UV mapping (`object-fit: cover` in shader space)
- scroll-driven dolly zoom around center
- damped mouse parallax (the plate drifts against the cursor)
- soft barrel distortion + slow refraction shimmer — glass, not glitch
- radial chromatic aberration, strongest at frame edges
- deep-space grade (indigo shadows) that resolves in the clarity act
- single-pass highlight bloom lift, filmic contrast, vignette, live grain

### Performance

- one quad + ~600 additive points (300 on mobile) — trivial draw call count
- DPR clamped to 2; no depth/stencil buffers; no MSAA (nothing to alias)
- loop fully halts and video pauses when the tab is hidden
- `prefers-reduced-motion` honored: lens stays optically at rest, scroll
  damping near-instant

### Fallbacks

- **No WebGL** → raw `<video>` (autoplay·muted·loop·playsinline) promoted to
  the visual layer; DOM overlay still rides the same damped timeline.
- **Slow network** → veil lifts after a 4 s safety timeout regardless.
- **Mobile autoplay** → `play()` re-armed on first touch/click gesture.
