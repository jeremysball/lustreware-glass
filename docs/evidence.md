# What held up

The project started with a single sampled lens. On slow scrubs it exhibited two different problems: hard coverage/highlight transitions across the boundary, and high-frequency waveform bars flickering due to insufficient source samples inside compressed bevels. The first was addressed with one physical pixel of fractional coverage, continuous normals, and a broader glint. The second was addressed with a local horizontal area integral: use bilinear samples ordinarily, widen support only when the source footprint crosses multiple pixels. It preserved the original interior. This is not a generic anisotropic filter for arbitrary diagonal textures.

| 390px Chromium, DPR 2 | Previous | Area integration |
|---|---:|---:|
| Slit: static bevel mean absolute RGB error | 2.03 | 0.34 |
| Loupe: static bevel mean absolute RGB error | 3.21 | 0.68 |
| Slit: temporal bevel difference | 8.32 | 4.67 |
| Loupe: temporal bevel difference | 11.39 | 4.97 |
| Slit: warm canvas-copy + lens p50/p90 | 7.7 / 10.1 ms | 7.4 / 9.8 ms |
| Loupe: warm canvas-copy + lens p50/p90 | 7.6 / 11.1 ms | 8.0 / 11.0 ms |

These are measurements from the original Light Table application (390 CSS pixel Chromium frame, 347 CSS pixel plot, Sublevel at around 04.79 seconds, paused); they are not benchmarks of the small example bundled here. Static error was measured against independent 8×8 nonlinear sampling, averaged over positions 0, 0.2 and 0.4 CSS pixels from the starting position, holding lighting and coverage constant. Temporal difference is the mean absolute second difference of red-channel values in a bevel region during a 12-frame, 0.2 CSS pixel sweep across fixed content. Timing is warm, interleaved over 26 paints per variant and includes drawing the source to the destination, not full interaction, RAF latency, or a physical device. A wider/cross-axis estimate had small gains on this waveform and more overhead, so the horizontal candidate won. The user separately confirmed a visible improvement on their phone; we did not measure physical Safari frame timings or claim the absence of every artifact.

Plate's previous area integration was left unchanged. Regression tests compare byte-exact Plate output across DPRs, clipped ends, tinted/reflective inputs and the fallback. Dense transport is opt-in: 60% neutral scattering in the face interior, tapering to zero near the bevel; the unmodified rim and static timestamp are important. Opaque fallback should preserve geometry, labels and hitboxes.
