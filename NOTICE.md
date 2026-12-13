# Source notice

This repository preserves the supplied Lustreware lens implementation and its in-source Astra prototype credit. The original Canvas 2D sampled-lens proof was produced in a Codex Astra exploration for Jeremy Ball's Lustreware work. The later Light Table iterations introduced smooth coverage and lighting, localized bevel sampling, and opt-in transport density. The demo and test fixtures are project-authored. No fonts or Apple artwork are included. Apple design references are linked for comparative study only; this project is not affiliated with Apple.

No open-source license was present on the supplied lens source. No new license or public redistribution permission is asserted for that source.

## Water shaders

[src/water-kernels.mjs](src/water-kernels.mjs) includes the MIT notices for both upstream projects. Keep these notices with any distributed copies.

- [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation/tree/a2d292931f19d9b3b9f564e23e6c32729d2121c3) by Pavel Dobryakov. Extracted vertex, advection, pressure, projection, divergence, curl, vorticity and clear shaders from script.js.
- [WebGL Water](https://github.com/evanw/webgl-water/tree/73eda8be832b649367b25ea5690c1f0181bb56ad) by Evan Wallace. Adapted the height and velocity update in water.js with different damping, propagation speed and sampler bindings.

The software solver in src/water-state.mjs implements the same numerical methods in JavaScript.
