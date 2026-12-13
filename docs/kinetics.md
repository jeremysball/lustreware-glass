# Afterlight gesture and raster profiles

December 13, 2026 • Chromium 158.0.8127.107 • Linux coding workspace

One 390 × 844 viewport at DPR 2. The reference uses the Afterlight
site at a30b3fb and Glass at ec88f03. Each fixed workload draws ten
warm-up poses followed by 80 timed poses with a one-pixel readback
to flush deferred canvas work. The final column is the median of
three run medians. Times are milliseconds per draw.

| Study | Original | Shared reflection | Cached light and shorter paths | Final | Final run medians |
|---|---:|---:|---:|---:|---|
| Suspension | 208.4 | 35.9 | 29.4 | 19.9 | 19.9, 19.3, 19.9 |
| Shutter Pearls | 184.7 | 31.4 | 32.1 | 18.9 | 18.9, 18.7, 19.0 |
| Cold Press | 6.6 | 7.2 | 5.2 | 1.5 | 1.5, 1.5, 1.6 |

## What moved the numbers

The DevTools CPU profiles clustered in drawImage. Every reflection strip
previously sampled the full canvas it was writing into. One reusable
waterline snapshot now feeds all 75 strips. The profile includes raster
work charged to the call that flushes it. The isolated passes establish
which changes help.

- Suspension keeps 30 shards and 86 current lines. Soft falloffs use
  small cached tiles and the fine facets retain native-resolution edges.
  Using source-over for the interior leaves additive light on the rupture.
- Shutter deposits 1,367 rays into a single 26-strip texture, then shears
  each strip at its own phase. A bitmap transfer measured 21.5 ms and
  separately normalizing alpha measured 23.3 ms. The final texture folds
  the amber haze into the same pass.
- Cold Press keeps 54 curves. Source-over and shorter paths reduced draw
  cost. Painting the standalone press straight to the output avoids an
  extra full-screen copy. The other studies retain their reflection surface.

A leaner trial with 72 current lines and fewer highlights, four columns
per strip and 26 intervals per pressure curve measured 18.2, 18.9 and
1.4 ms. We kept the finer detail. These small or absent improvements
place the practical stopping point near the current settings on this host.
The draw benchmark fixes poses independently of the simulation.

## Live input

The separate gesture trace includes the host, simulation and browser.
It samples JS stacks every 350 microseconds and observes requestAnimationFrame
intervals during 55 pointer moves or a press, release and replay.

| Study | Median interval before → after | p95 before → after |
|---|---:|---:|
| Suspension | 233.2 → 33.3 ms | 283.3 → 33.4 ms |
| Shutter Pearls | 216.8 → 33.3 ms | 316.6 → 33.4 ms |
| Cold Press | 16.7 → 16.7 ms | 33.4 → 16.7 ms |

Browser callbacks can outnumber actual artwork updates. The host deliberately
paces idle animation. The two glass scenes still occupied almost all of the
sampled main-thread time on this software path. Measure on real mobile GPUs
before drawing conclusions about battery, touch latency or display cadence.

The WebLLM trial uses a local static production build. The median browser
interval stayed at 16.7 ms with a canceled press and preview. Three runs on
each build gave median main-thread time of 596 versus 572 ms/s, within
run-to-run variability. A separate burst test isolates the shared control.
For 120 input mutations with periodic height reads and one clear, native
field-sizing cut layout passes from 363 to 7 twice. Heights matched at every
checkpoint. Older browsers keep the manual sizing path.

## Motion review

We recorded the gestures separately from the timing runs. Reviewing the
pull in motion exposed a pair of stretched triangles at rupture. Each shard
now translates as a unit and turns around its centroid. The strands carry
the deformation. The seven beads lag and recoil along a spring-coupled
line with lossy end stops. The press travels toward the contact point while
its native hit area stays fixed. Pen pressure drives depth where available.
Mouse and touch use a nominal force. These are tuned visual simulations.

## Repeat

Use Node with playwright-core installed, Chromium and ffmpeg for recordings.
Set CHROMIUM_PATH when needed. Run in a separate output directory per build
to preserve the CPU profiles and clips. Use a fresh browser context and
leave the host idle during timing runs. Use a local test instance for chat.

```sh
node "$GLASS/tools/profile.mjs" "$DIST" bench
node "$GLASS/tools/profile.mjs" "$DIST" trace
node "$GLASS/tools/profile.mjs" "$DIST" record
node "$GLASS/tools/typing.mjs" "$BEFORE_DIST" "$DIST"
CHAT_URL=http://127.0.0.1:18863/wllama/ node "$GLASS/tools/profile.mjs" "$DIST" trace
```

Open each .cpuprofile in the DevTools Performance panel. Record mode
uses DPR 1 and resamples timestamped frames to 24 fps. Its wall-clock
duration includes screen capture overhead.
