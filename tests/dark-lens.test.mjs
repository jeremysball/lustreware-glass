import test from 'node:test'
import assert from 'node:assert/strict'
import { createDarkLens } from '../src/dark-lens.mjs'
test('dark finishes validate their optics before allocating any browser resources', () => {
  const paint = createDarkLens(),
    source = { width: 400, height: 300 },
    dest = { canvas: { ...source } }
  const options = { x: 200, y: 150, radius: 32 }
  for (const invalid of [
    { shine: 2 },
    { radius: 0 },
    { time: NaN },
    { tilt: -1.1 },
    { refraction: -0.1 },
    { bloom: 2 },
    { finish: 'metal' },
  ]) {
    assert.throws(() => paint(dest, source, { ...options, ...invalid }), RangeError)
  }
  assert.throws(() => paint(dest, dest.canvas, options), TypeError)
  assert.throws(() => paint(dest, source, { ...options, tone: 'blue' }), TypeError)
})
test('the wave moves independently of the cached sample and follows tilt', () => {
  const saved = [globalThis.Path2D, globalThis.document]
  let reads = 0,
    depth = 0,
    wave
  function sheet() {
    const canvas = { width: 240, height: 220 }
    const gradient = { addColorStop() {} }
    const ctx = {
      canvas,
      globalAlpha: 1,
      save() {
        depth++
      },
      restore() {
        depth--
      },
      resetTransform() {},
      translate() {},
      rotate() {},
      scale() {},
      fill() {},
      stroke() {},
      clip() {},
      fillRect() {},
      drawImage() {},
      createRadialGradient() {
        return gradient
      },
      createConicGradient() {
        return gradient
      },
      createLinearGradient() {
        return gradient
      },
      createImageData(width, height) {
        return { width, height, data: new Uint8ClampedArray(width * height * 4) }
      },
      getImageData(x, y, width, height) {
        return this.createImageData(width, height)
      },
      putImageData(img) {
        if (img.height < img.width * 0.5) wave = img.data.slice()
        else reads++
      },
    }
    canvas.getContext = () => ctx
    return canvas
  }
  try {
    globalThis.Path2D = class {
      roundRect() {}
    }
    globalThis.document = { createElement: sheet }
    const source = sheet(),
      dest = sheet().getContext(),
      paint = createDarkLens()
    const o = { x: 120, y: 95, radius: 80, finish: 'liquid' }
    paint(dest, source, o)
    const a = wave
    paint(dest, source, { ...o, time: 1 })
    const b = wave
    assert.notDeepEqual(a, b)
    paint(dest, source, { ...o, time: 1, tilt: 0.75 })
    assert.notDeepEqual(wave, b)
    assert.equal(reads, 1)
    paint(dest, source, { ...o, revision: 1 })
    paint(dest, source, { ...o, revision: 1, finish: 'crystal' })
    assert.equal(reads, 3)
    assert.equal(depth, 0)
  } finally {
    for (const [i, key] of ['Path2D', 'document'].entries()) {
      if (saved[i] === undefined) delete globalThis[key]
      else globalThis[key] = saved[i]
    }
  }
})
