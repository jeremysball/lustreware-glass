# Lustreware Glass

A dependency-free Canvas 2D lens for sharp, functional controls over matte content. The lens bends actual pixels from an existing scene; it does not blur a CSS box, tint an opaque plate, or claim to be Apple's private renderer.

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
