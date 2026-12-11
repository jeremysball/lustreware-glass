---
name: lustreware-glass
description: Design, implement, or critique refractive glass, optical controls, and Spectrum-lit materials in Lustreware. Use for Light Table, glass toolbars or playheads, moving lens edges, and the decision between clear and opaque surfaces.
---

# Lustreware glass

Start with the job the control does, and with the Lustreware composition guide (in the design-system repository). Keep ink and paper legible, controls precise, and organic type selective. A material should clarify what floats above the content or what a person is manipulating. If the interface works just as well with a solid surface, glass hasn't earned its place yet.

## Choose the layer

| Situation | Material decision |
| --- | --- |
| Reading, file rows, text-heavy panels | Keep the content matte. Use spacing and tone for hierarchy. |
| A floating control over changing, busy content | Start with an adaptive, more legible material. Add local separation or a scrim if needed, not a dimmer over the whole app. |
| A light-on-content control where seeing through it matters | Choose clear glass. Test over bright, dark, empty, and busy content before committing to it. |
| Several nearby controls need depth | Arrange them on one functional plane. Avoid stacking glass on glass. Use distinct shapes only when their roles differ. |
| Increased contrast, reduced transparency, or no supported renderer | Keep the same affordance and geometry; give text, focus, and state a solid or more opaque surface. |

Glass doesn't have to be round everywhere. Start from touch target and task: a narrow marker identifies a moment, a round loupe inspects a detail, and a broad plate carries a related set of controls. Match each shape to nearby geometry rather than importing Apple's silhouettes into Lustreware. On Apple platforms, use standard system surfaces and accessibility behavior before inventing replacements. The web [Canvas lens](../../src/draw-glass-lens.mjs) is an approximation, not Apple's renderer.

## Make the light do work

- Use pixels from the **same scene** for refraction, not an unrelated texture or a bright overlay. Hold the background still and show a line bend at the boundary. Keep the undistorted scene continuous outside the lens.
- Make thickness readable with a directional edge highlight and an opposing falloff. Use a restrained shadow to separate overlapping information. Fix a noisy or stepped edge before making it brighter.
- Give Spectrum a source: selected content, an active cursor, a signal arriving, or an action being acknowledged. Let a few saturated hues reflect or scatter locally at the edge. Keep quiet surfaces inky or paper-like, and avoid a permanent rainbow strip or generic glow behind every control.
- When motion helps, make the material follow input or the control's state. It should still read as glass when paused; reduced motion should remove decorative movement, not input feedback. Don't signal state through light or color alone. Preserve independent Light/Dark and contrast controls.

## Prove it on the actual task

1. Show the control at rest and in use, in the normal flow, with the same content and geometry. **Remove to learn:** switch to solid and see what became less clear. **Swap to design:** vary one side at a time (shape, translucency, or light), holding the action and composition constant.
2. When the lens moves slowly, compare a short sweep at device-pixel ratios 1 and 2 and at the screen edge. Separate hard pixel coverage, specular brightness, rounding/clipping, and frame scheduling before choosing a fix. Check actual phone Safari if the effect is intended for iPhone; a Chromium pass is not the same.
3. Verify keyboard and touch controls, readable text over extremes of backdrop, visible focus, reduced motion/transparency, and Light + High Contrast together. Keep status and labels in real UI controls; a Canvas effect is not a replacement for semantics.
4. Pick the smallest result that makes the task better. For Light Table, the strongest reference is the glass playhead: it marks where sound will play and lets the waveform remain visible underneath. Compare that with a solid playhead at the same point before adding glass elsewhere.

## Diagnose slow motion before changing the material

- **Coverage:** on a flat field, crawl the lens by 0.2 to 0.5 CSS px and see if edge pixels pop even without detail. Use fractional coverage over one physical pixel, a continuous normal, and a broad enough highlight. That fixes the edge without frosting the lens.
- **Sampling:** hold the playhead still. If fine lines break or form moiré at the bevel while the center remains clear, the warped source footprint is wider than a bilinear tap. Integrate that footprint locally. The shared Canvas implementation integrates the horizontal footprint for the waveform on Plate, Slit and Loupe; don't generalize this shortcut to arbitrary textures without checking both axes. Do not blur the whole lens.
- **Cadence:** hold geometry and lighting fixed first, then compare interaction and frame pacing separately. Browser raster timings are not iPhone measurements. Keep a same-build baseline and test clipped ends and representative bright, dark and empty backgrounds.
- **Transport faces:** try reducing transmission in the face interior and leaving the reflective rim intact before adding an opaque backing or dimming the scene. Keep the surface single-layer, timestamp and labels readable, and hitboxes identical. The dense study remains opt-in rather than the design system default.

See the [runnable comparison](../../examples/) and [measurements and limits](../../docs/evidence.md). Keep the proven rendering separate from unvalidated material experiments.

## Apple references

- [Human Interface Guidelines: Materials](https://developer.apple.com/design/human-interface-guidelines/materials): functional and content layers; adaptive regular versus clear glass.
- [Human Interface Guidelines: Color](https://developer.apple.com/design/human-interface-guidelines/color#Liquid-Glass-color): contextual light and functional tint.
- [Human Interface Guidelines: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility): system preferences, contrast, and alternatives.
- [Meet Liquid Glass, WWDC25](https://developer.apple.com/videos/play/wwdc2025/219/): lensing, motion, adaptivity, and when to keep materials separate.
