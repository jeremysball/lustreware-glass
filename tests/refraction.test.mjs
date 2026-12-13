import test from 'node:test'
import assert from 'node:assert/strict'
import { drawGlassLens } from '../src/draw-glass-lens.mjs'
import { drawGlassLens as before } from './fixtures/v9-area.mjs'
function render(options, draw = drawGlassLens) {
  const w = 96,
    h = w,
    data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) data.set([(i % w) * 2, Math.floor(i / w), 0, 255], i * 4)
  const dest = data.slice()
  const ctx = {
    canvas: { width: w, height: h },
    getImageData() {
      return { width: w, height: h, data: dest }
    },
    putImageData() {},
  }
  draw(
    ctx,
    { width: w, height: h, data },
    { x: 0, y: 0, width: w, height: h, shape: 'round', edge: 'smooth', ...options },
  )
  return dest
}
test('default and explicit 1 preserve the previous loupe', () => {
  for (const edge of ['smooth', 'legacy']) {
    const expected = render({ edge }, before)
    assert.deepEqual(render({ edge }), expected)
    assert.deepEqual(render({ edge, refraction: 1 }), expected)
  }
})
test('zero holds the sample still and higher refraction bends it farther', () => {
  const p = (48 * 96 + 70) * 4
  const low = render({ refraction: 0 }),
    high = render({ refraction: 2 })
  assert.ok(Math.abs(low[p] - 146) <= 1) // scene red plus original shading
  assert.ok(high[p] < render({})[p] && render({})[p] < low[p])
  assert.deepEqual(render({ refraction: 2, mode: 'solid' }), render({ mode: 'solid' }))
})
test('invalid refraction is rejected', () => {
  for (const refraction of [NaN, -1, 2.01, Infinity, '1', null]) {
    assert.throws(() => render({ refraction }), RangeError)
  }
})

import { createLuminousLens } from '../src/luminous-lens.mjs'
test('a lens rejects feedback, mismatched surfaces and invalid materials before drawing', () => {
  const lens = createLuminousLens()
  const canvas = { width: 128, height: 128 },
    dest = { canvas },
    src = { ...canvas }
  const options = { x: 50, y: 60, radius: 32 }
  assert.throws(() => lens(dest, canvas, options), TypeError)
  assert.throws(() => lens(dest, { ...src, width: 42 }, options), TypeError)
  assert.throws(() => lens(dest, src, { ...options, tone: 'red' }), TypeError)
  for (const props of [
    { shine: -0.2 },
    { bloom: 2 },
    { refraction: -1 },
    { radius: 0 },
    { time: NaN },
  ])
    assert.throws(() => lens(dest, src, { ...options, ...props }), RangeError)
})

test('moving lights reuse the bevel but refresh the refracted scene', () => {
  const saved = globalThis.document
  const samples = []
  let polishes = 0
  function sheet() {
    const canvas = { width: 256, height: 256 }
    const gradient = { addColorStop() {} }
    const context = {
      canvas,
      getImageData(x, y, width, height) {
        return { width, height, data: new Uint8ClampedArray(width * height * 4) }
      },
      putImageData(tile) {
        samples.push(tile.width)
      },
      createConicGradient() {
        polishes++
        return gradient
      },
      createRadialGradient() {
        return gradient
      },
      save() {},
      restore() {},
      resetTransform() {},
      clearRect() {},
      translate() {},
      rotate() {},
      scale() {},
      beginPath() {},
      clip() {},
      arc() {},
      fillRect() {},
      drawImage() {},
      stroke() {},
    }
    canvas.getContext = () => context
    return canvas
  }
  globalThis.document = { createElement: sheet }
  try {
    const lens = createLuminousLens(),
      dest = sheet().getContext(),
      src = sheet()
    const opts = { x: 128, y: 128, radius: 100, fast: true }
    lens(dest, src, opts)
    lens(dest, src, { ...opts, time: 1 })
    assert.deepEqual(samples, [168])
    lens(dest, src, { ...opts, revision: 1 })
    lens(dest, src, { ...opts, revision: 1, fast: false })
    assert.deepEqual(samples, [168, 168, 200])
    assert.equal(polishes, 1)
    lens(dest, src, { ...opts, revision: 1, fast: false, shine: 0 })
    assert.equal(polishes, 2)
  } finally {
    if (saved === undefined) delete globalThis.document
    else globalThis.document = saved
  }
})
test('neural detail bypasses zero power and keeps linear fields intact', () => {
  assert.throws(()=>render({detailMode:'invalid'}), RangeError)
  for (const refraction of [0,1,2]) {
    assert.deepEqual(render({refraction, detailMode:'neural'}),render({refraction}))
  }
})
