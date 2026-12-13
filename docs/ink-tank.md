# Ink Tank

The Afterlight host owns gestures, time and the glass controls. The renderer owns the persistent fields and a cached Black Crystal coating. It has no runtime downloads.

```js
import { createInkTank } from '../src/ink-tank.mjs'

const water = createInkTank(width, height)
const colors = {tone:'#ff1d57', edge:'#216bff', hot:'#ffa48b'}
const pose = {x:.5, y:.4, r:90, drop:0}
const settings = {refraction:1, shine:1, bloom:1}
function frame(seconds) {
  const field = water.draw(seconds, pose, colors, settings, true)
  const coating = water.coat(null, {...colors, ...settings, radius:pose.r})
  return {field, coating}
}
```

Mount the returned canvases in separate layers. Stretch the field to the full viewport. Center the square coating at the normalized pose and size it to its intrinsic width in backing pixels. Increment `pose.drop` on press and update the point while dragging. The y coordinate starts at the top. Keep time fixed to pause. Use the last argument of draw to enable crystal refraction. Pass false if an external material will handle the lens. Replace the field element if its identity changes during context loss. Call `water.dispose()` on removal and rebuild on resize.

## How it works

The [vendored kernels](../NOTICE.md) do the numerical work on WebGL2. Two pigment channels share a pressure-projected velocity field with 12 Jacobi iterations and vorticity confinement. A separate damped height field steps at 60 Hz, driven by the same taps, drags and jets. The fields share forcing. There is no 3D volume or feedback from waves into velocity.

A fragment shader derives normals from height, refracts the view through water at index 1.333, and estimates light concentration from projected area. Strip reflections and a Fresnel-weighted highlight follow the slopes. The crystal bends sampling coordinates in this same pass. The default host composites the coating without reading the image back to the CPU. Fireworks, alternate finishes and Overdrive use the separate compositor.

Flow and waves fit within 144 × 320 in portrait, pigment within 480 × 1024 and output within 600 × 1280. Axes exchange in landscape. Software GL, missing half-float targets and context loss select a typed-array solver with five Gauss-Seidel sweeps, a smaller pigment grid and a curvature approximation for light concentration. Losing context resets the simulation. Thumbnail rendering uses a smaller CPU grid. Passing `'cpu'` or `'gpu'` as the fourth argument to createInkTank overrides automatic selection for diagnostics where supported. Inspect `water.mode` to confirm.

## Drag profile

Use Chromium with playwright-core, and ffmpeg for video. Serve the Afterlight build through the harness.

```sh
INK_TANK=1 node tools/profile.mjs /path/to/afterlight/dist trace
INK_TANK=1 node tools/profile.mjs /path/to/afterlight/dist record
```

Chromium 158 on the Linux coding workspace with software graphics, 390 × 844 CSS pixels at DPR 2. The trace dispatches 55 moves on the same curved path and collects a CDP CPU profile. It measures gaps between main canvas draws on the former build and software water uploads on this build during the drag. Browser automation can take longer to dispatch the same gesture on the slower build. Counts differ accordingly.

| Build | Draw intervals | Median | p95 |
| --- | ---: | ---: | ---: |
| Afterlight 8f5f606 | 168 | 65.9 ms | 76.7 ms |
| Live water, run 1 | 119 | 16.6 ms | 22.5 ms |
| Live water, run 2 | 130 | 16.7 ms | 22.5 ms |

These are software draw intervals. They do not measure physical display presentation or phone input latency. Separate runs forced WebGL2 on SwiftShader for visual checks, interaction and context loss. No hardware GPU timing was available. The host caps idle animation at approximately 30 Hz.
