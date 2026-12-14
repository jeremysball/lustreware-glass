# [![Lustreware Glass](docs/glass.png)](https://jeremyball.me/glass/)

**[Try the player](https://jeremyball.me/glass/)** · [Watch the 12-second video](https://jeremyball.me/glass/preview.mp4) · [Run the local example](#run-it-locally)

I've been working on using glass in controls. In this case the control is a playhead.

Pause it and drag it slowly across a peak. Switch between Luminous, Crystal and Liquid, then turn the glass off. The waveform hasn't moved. What changes is where the lens samples it.

You can use the 12-second loop or open an audio file of your own. The file stays on your device.

[The lens in the image](src/luminous-lens.mjs) · [Design skill](skills/lustreware-glass/SKILL.md) · [Measurements](docs/evidence.md) · [MIT license](LICENSE.md)

## Run it locally

The example in this repo uses the base renderer. You can compare the way it samples the same lines with different shapes and edge settings.

```sh
git clone https://github.com/jeremysball/lustreware-glass.git
cd lustreware-glass
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the waveform](http://127.0.0.1:8000/examples/) and try the plate, slit and loupe.

The example runs in the browser without any dependencies or microphone access. You can run the pixel tests separately with `node --test tests/*.test.mjs`.

## How it works

I keep a copy of the scene before any glass is drawn. Each lens samples that copy. If you were to sample the previous frame instead, you'd be refracting the last position of the lens as well.

Draw the label and the focus indicator last so neither gets distorted.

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

## Other finishes

| Lens | Example use |
| --- | --- |
| [Luminous](#light-on-round-glass) | A round lens with moving highlights |
| [Crystal and liquid](#black-crystal-and-liquid-glass) | A dark bevel or a capsule with light passing through it |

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

[Source and attribution](NOTICE.md) · [MIT license](LICENSE.md)
