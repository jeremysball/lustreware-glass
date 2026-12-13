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

## Whole-scene zoom

Pinch or scroll around a point, then move the viewport with two fingers or Shift-drag. The magnification button steps through 1×, 2×, 4×, 8× and 12×. Plus and minus adjust the scale. Zero resets the camera. Home also resets the object. Changing scenes returns the camera to 1×.

The camera in [glass-camera.mjs](../src/glass-camera.mjs) stores a normalized top-left corner and a scale. Use `focus(nextZoom, previousCentroid, nextCentroid)` to preserve the world point under the fingers while zooming and panning. The viewport stops at the scene bounds. Apply `camera.point(x, y)` to input before hit testing. Pass the camera in the material for native water. For Canvas 2D, apply the transform once before drawing and reset it before drawing fixed UI.

Ink Tank samples the same evolving simulation through a smaller window. GPU normal estimation and ray-area derivatives use the window coordinates. The software close-up precomputes height derivatives per simulation cell and interpolates those before lighting at up to 390 × 844 in portrait. It uses the same resolution during a drag as after release. The rim cache rounds its sampling density upward in half-octaves. Beyond a 3072-pixel tile, the renderer caches a padded crop and refreshes it when the view leaves the crop or the material or scale changes. Ferroglass computes the visible part of the surface with a guard band for normals.

The host keeps the high-quality lens path active above 1×. Procedural edges and vector facets are redrawn. Existing sky, light field, nacre and pigment textures have finite source resolution. Zoom cannot recover frequencies absent from those textures. The camera has a 12× limit.

To repeat the 4× drag trial set `INK_ZOOM=4 INK_TANK=1` when running the trace command. The initial 4× prototype measured 92.1 ms median and 117 ms p95 on the same software machine. Caching the coating reduced this to 44.1 and 49.1 ms. Reusing height derivatives yielded 34.3 and 39.7 ms in one run, then 34.4 and 39.1 ms in a second. The final 1× recheck measured 16.5 and 19.6 ms. These timings apply to the default finish without fireworks or Overdrive.

## Close-up lighting and motion

A software close-up can split the visible rows across two to four module workers. Each worker reuses its input and output buffers. While a frame is in flight, the pool retains only the latest replacement. The host presents a complete water frame with its matching lens pose. Pause cancels obsolete work. Restricted browsers and callers without a presentation callback use synchronous lighting.

At high zoom, both lighting paths trace fine bands along the pigment concentration field. These bands move with the simulated dye. They add visual contrast without increasing the physical grid resolution. Stillwater evaluates the visible portion of its sheets at the projected scale. Luminous lenses redraw fine reflections separately from the bloom.

Run the drag trace above with `INK_ZOOM=4` or `INK_ZOOM=12`. Same software setup and default finish. Each pair below is the median and p95 time in milliseconds between water uploads.

| Scale | daa48a4 | Updated run 1 | Updated run 2 |
| --- | ---: | ---: | ---: |
| 1× | 16.7 / 21.8 | 16.6 / 18.7 | — |
| 4× | 35.6 / 40.0 | 18.9 / 38.4 | 17.6 / 31.9 |
| 12× | 66.8 / 72.3 | 16.7 / 32.7 | 17.1 / 39.5 |

A WebAssembly trial at 4× measured 39.0 / 44.1 and 38.9 / 43.7. The shipped version uses JavaScript. At 12×, the workers alone measured 49 / 59 before caching the cropped coating. Some long intervals remain during movement. Test physical presentation and touch response on target hardware separately.
