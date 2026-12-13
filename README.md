# Lustreware Glass

A dependency-free Canvas 2D lens for sharp, functional controls over matte content. The lens bends actual pixels from an existing scene; it does not blur a CSS box, tint an opaque plate, or claim to be Apple's private renderer.

[Ink Tank](docs/ink-tank.md) adds WebGL2 water, two advected pigments, and a Canvas 2D fallback. Its vendored shaders and upstream revisions are listed in [NOTICE.md](NOTICE.md).

[Whole-scene zoom](docs/ink-tank.md#whole-scene-zoom) keeps a shared camera for painting, pointer input and pinch gestures. The camera is independent of the lens radius and refraction settings.

**Run the example:** serve this folder with `python3 -m http.server 8000`, then open `http://localhost:8000/examples/`. It needs no install, network assets, account, or audio permissions. **Test:** `node --test tests/*.test.mjs`.

```js
import { drawGlassLens } from './src/draw-glass-lens.mjs';

// Capture the matte source once, not the scene with a previous lens applied.
const snapshot = sceneCtx.getImageData(0, 0, scene.width, scene.height);
targetCtx.drawImage(scene, 0, 0);
drawGlassLens(targetCtx, snapshot, {
  x: 28, y: 12, width: 110, height: 80, pixelRatio: 2,
  shape: 'round', edge: 'smooth',
});
```

- Coordinates and dimensions are CSS pixels. Pass the actual backing-to-CSS pixel ratio; both contexts must have the same backing alignment. Positive finite width, height and ratio required. The lens is clipped against the destination and returns `false` for a fully offscreen lens.
- Shapes: `plate` (wide inspection), `capsule` (slit), `round` (loupe; uses the smaller dimension). `edge: 'smooth'` enables antialiased coverage, continuous specular lighting, and local waveform sampling. Default `legacy` retains the original render for callers that omit it.
- Optional `tint` is a three-channel transmission multiplier in [0,1]; `reflection` is an optional RGB triple in [0,255]. Both are independent of shape. Keep the optional `support` comparison parameter at its default 1 in applications.
- Keep source ImageData **immutable**. Smooth mode caches the horizontal integral by source object; acquire a new ImageData object when the underlying pixels change. This module assumes an opaque scene, does not create semantically accessible controls, and does not inspect OS preferences. In high contrast or reduced transparency, prefer rendering real opaque controls rather than relying on the `mode: 'solid'` pixel fallback.
- Draw text, click/focus targets, and progress/state indicators separately. Draw each lens from the same matte snapshot; don't refract one control through another. Never render labels into the snapshot.
- `examples/transport-density.mjs` is a separately maintained study, not part of the stable API. It explores neutral internal scattering at the face while leaving the bevel clear; its `face: {amount, body}` option is deliberately not in the library. Try it using the demonstration selector. No tint or layout default changed in the original application.

See [evidence](docs/evidence.md) and the [Lustreware Glass skill](skills/lustreware-glass/SKILL.md). Source attribution and redistribution status are in [NOTICE.md](NOTICE.md).

## Light on round glass

Use the optional luminous lens for a bright edge, two internal reflections and
a traveling highlight. The matte source stays separate from the output.

```js
import {createLuminousLens} from './src/luminous-lens.mjs'

const lens = createLuminousLens()
function paint(ctx, sceneCanvas, x, y, timeSeconds, revision) {
  ctx.drawImage(sceneCanvas, 0, 0)
  lens(ctx, sceneCanvas, {
    x, y, radius: 90, time: timeSeconds, revision,
    tone: '#ff208e', edge: '#9034ff', hot: '#ff895d',
    refraction: 1, bloom: 1, shine: 1
  })
}
```

- Allocate one renderer per loupe. It caches the raster and specular rim.
  Pass two same-size, origin-clean browser canvases. Center and radius use
  backing pixels. Multiply CSS coordinates by the device scale.
- Increment `revision` when the source pixels change in place. Set `fast`
  during drags or animated sampling to cap the pixel pass at 168 px. Restore
  full quality when the content settles. The rim stays at output resolution.
- `refraction` scales both displacement and the sampling footprint from 0
  through 2. Zero keeps source positions, with surface shading intact.
  This option works on the base renderer too. Its default of 1 preserves
  existing pixels. The base renderer never adds bloom.
- `bloom` controls emission from 0 to 1.8. `shine` scales specular highlights
  from 0 to 1. Both default to 1. Colors are six-digit hex. `angle` rotates
  the glints in radians. Decay `spark` from 1 to 0 for a release glint.
- The host owns time and scheduling. For still glass hold time constant
  and leave spark at zero. Keep labels and focus indicators outside this pass.

Run `node --test tests/*.test.mjs` for the pixel regressions. The
[Afterlight study](https://lustreware-afterlight.jeremyball898.chatgpt.site/)
uses this renderer with lights and reflections in an animated landscape.

## Black crystal and liquid glass

Both finishes call `drawGlassLens` on the matte pixels. The crystal confines
color to a thin bevel. The liquid finish keeps the top dark and draws moving
light through the middle of a clear, rounded capsule.

```js
import { createDarkLens } from './src/dark-lens.mjs'

const render = createDarkLens()
function draw(ctx, scene, time, tilt, revision) {
  ctx.drawImage(scene, 0, 0)
  render(ctx, scene, {
    x: 180, y: 140, radius: 90, finish: 'liquid',
    time, tilt, revision, refraction: 1, shine: 1, bloom: 1,
    edge: '#26bbff', tone: '#ff655b', hot: '#ffbc63'
  })
}
```

Use one renderer per lens. The canvas requirements, units and `fast` option
match the luminous lens. The default finish is `crystal`. The `liquid`
capsule has half-height 0.755 times its radius. Pass a signed `tilt` between
−1 and 1 for movement, and `spark` between 0 and 1 for a release pulse.
Hold time, tilt and spark constant for a still image. The moving light reuses
the sampled scene. Change `revision` when the underlying image changes.
The module uses browser Canvas 2D, Path2D.roundRect and conic gradients.

## Model activity and Ferroglass

These two Canvas 2D renderers draw onto the current surface without a backdrop
image. Create one instance per object to reuse its buffers. Supply time in
seconds and positions and radii in drawing coordinates.

```js
import { createActivityGlass } from './src/activity-glass.mjs'
import { createFerroglass } from './src/ferroglass.mjs'

const activity = createActivityGlass()
const metal = createFerroglass()
activity(ctx, { x: 24, y: 24, radius: 21, time: 2, phase: 'loading', progress: .6 })
metal(ctx, { x: 240, y: 240, radius: 140, time: 2, fast: true })
```

The activity face accepts idle, loading, processing, generating and complete.
Pass progress from 0 to 1 when known, otherwise null. Drive energy from 0 to 1
with new output. The host decides when to animate or freeze the image.
Use interior mode to composite pigment inside a larger lens. The standalone
activity file also ships in WebLLM. It has no dependency on the sampled lenses.

Ferroglass uses finite differences on a changing height field to reflect
strip lights. Use tilt from −1 to 1, spark from 0 to 1, nonnegative shine,
bloom and refraction, and six-digit hex tone and edge colors. Fast mode caps
the working tile at 232 pixels per side. Pause at full quality for inspection.

### Magnified detail

Pass `detailMode` to either sampled finish. The default `classic` preserves
the previous sampling caps. `native` retains up to 768 backing pixels across
a resting lens or 256 in fast mode. `neural` uses those same caps and
reconstructs detail at the fractional source coordinates *during* refraction.
The displacement, coverage and optical rim stay independent of reconstruction.
Bump the source revision for any scene change. The detail mode is a cache key.

The 3-input, 6-unit residual network uses local differences, with mirrored
polarity and a 33³ lookup table compiled lazily on first use. No weights
download, WebGPU or inference engine. Reproduce weights with NumPy and
`OPENBLAS_NUM_THREADS=1 python tools/train-detail.py`. The shipped approximation
is tested on a separate set of synthetic highlights via
`node --test tests/neural-detail.test.mjs`. This measures reconstruction of
known signals, not photos or device speed. Watch fine lettering for halos.

### Model finishes and controls

Use `createModelFinish()` from `src/model-finishes.mjs` once per lens.
Call the returned painter with a Canvas 2D context and a frame object.
Supply `x`, `y`, `radius` in backing pixels. Set `small` for a docked icon.
Choose `finish` from undertow, eclipse and echo. The host clears the canvas
and supplies phase, time in seconds, progress (0–1 or null), tilt (−1 to 1),
energy (0–1), bloom (0–1.5), intensity (.25–1.5) and recent output ages
in seconds. No prompt or answer content is needed. Use a zero clock, empty
ages, zero tilt and zero energy for reduced motion. Keep a text status.

Import `components/model-glass-picker.ts` in a bundler with Lit 3 and
Web Awesome 3 to register `<lw-model-glass>`. Its original choice is the
host renderer. Set finish, tuning (percentage levels), busy and preview
as properties. Listen for `lw-glass-change` (finish, bloom, motion,
intensity) and `lw-glass-preview` (toggle). Storage, theme, preview
timing and model lifecycle belong to the host. WebLLM is the reference
integration. The picker accepts --text, --muted, --reading and --mono.

### Overdrive

Import `createOverdrive`, `MOTION`, `COLOR`, `GLASS` and `ALL` from
`src/overdrive.mjs`. Keep one painter per lens. Redraw the clean base each
frame before invoking it. The mode mask is zero by default and can combine
any independent passes with bitwise OR. The Lit picker emits it as `drive`
in the tuning payload. Its active colors use --text and --page.

    const finish = createOverdrive()
    finish(ctx, {mode: COLOR | GLASS, x, y, radius, time,
      pair: ['#1745ff','#00ffcb']})

Coordinates are in backing pixels. Pass a pair of six-digit hex colors,
a radius, an optional capsule aspect ratio, and a horizontal half-span
in radii. Compact hosts can set small. Glass uses a reusable canvas to
resample just the local bevel. Keep controls and status outside the pass.
Motion requires a visible host clock in seconds. Freeze the clock for
reduced motion, pause playback when hidden, and offer an off control.
No automatic timers or global event handlers are installed.

### New cuts

Import `src/cold-press.mjs` in a browser to register `lw-press`. Give it a
native textarea with `slot="field"`, optional `slot="details"` content,
a submit button and a disabled Stop button, all inside the host form.
Keep accessible names on the buttons. Swap the two disabled states and
toggle the element's `busy` attribute during a request. Call `begin()` on
accepted submission, `first()` on the first output, and `reset()` at rest
or cancellation. Call `fit()` after changing a draft programmatically.
The element leaves form events, storage and network access to its host.
Use `still` to suppress motion. Reduced motion is respected automatically.

For the canvas studies call `drawFracture(ctx, kind, seconds, pose, material)`
from `src/fracture.mjs`. Kinds are suspension, press and shutter.
Pass normalized x and y for the time scrubber. For suspension use
`nearestFacet(x,y)` at pointer down in wave-local units, then pass the
returned anchor and signed pullX and pullY in units of the shorter scene
span. The host advances time and restores the pull on release. The shutter
evaluates a procedural ribbon at multiple timestamps. It stores no video.

For inertia, keep one pose per surface. Call
`advanceGlass(kind, pose, secondsSinceFrame, held)` before drawing.
Set the pull target relative to the selected shard's current displacement.
Pass `pose.motion?.nodes` as the third argument to `nearestFacet` to
re-grab a moving shard. While scrubbing, set `pose.x` and `pose.y`
from the pointer. On release the rail updates them until it stops.
For a tap set `pose.motion.rail.aim = true` until the rail settles.
For press set `pressure` between 0 and 1 and `touch` between −.5 and .5
relative to the center. Delete `pose.motion` for a reset or static rendering.
See [renderer profiles and controls](docs/kinetics.md).

### Standing wave and the writing edge

Use createStandingWave from src/standing-wave.mjs for the wide model
button. Keep one instance per host. It caches full-density glass folds
and runs a small Ink Tank simulation for the pigment. Pass normalized tilt,
energy, progress and pulse ages in seconds. A still frame freezes the solver.
The host should schedule visible animation at display refresh and stop at
rest. Budget 16.67 ms for the whole frame at 60 Hz, including text updates.

Cold Press exposes a decorative .current canvas in its shadow root. Set
the flow attribute when supplying paintCurrent, and size its backing
store with a ResizeObserver. Keep the native text field and buttons.
The --lw-cool and --lw-hot properties carry the two finish colors.

arrivalTrace samples output delivery events into 48 bins of 125 ms.
Each sample advances the six-second window to the newest event. Feed
it monotonic timestamps. Clear it for a new request. It stores no text.
Reasoning and batched output each count as one event per callback.
