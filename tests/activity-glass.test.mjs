import test from 'node:test'
import assert from 'node:assert/strict'
import { createActivityGlass, phases, p7 } from '../src/activity-glass.mjs'
import { createFerroglass } from '../src/ferroglass.mjs'

const point = {x: 26, y: 26, radius: 22, time: 1}
function context(t) {
  const images = []
  const stack = []
  const gradient = () => ({addColorStop() {}})
  const g = {
    canvas: {width: 52}, globalAlpha: 1, strokes: 0,
    save() { stack.push(this.globalAlpha) },
    restore() { this.globalAlpha = stack.pop() },
    stroke() { this.strokes++ },
    translate() {}, rotate() {}, scale() {}, fill() {}, clip() {},
    drawImage() {}, fillRect() {}, beginPath() {}, arc() {},
    lineTo(x,y) { assert.ok(Number.isFinite(x+y)) },
    createLinearGradient: gradient, createRadialGradient: gradient,
    createImageData(w,h) { return {data: new Uint8ClampedArray(w*h*4)} },
    putImageData(img) { images.push(img.data.slice()) },
  }
  globalThis.document = { createElement: () => ({getContext: () => g}) }
  globalThis.Path2D = class { arc() {} lineTo() {} closePath() {} moveTo() {} ellipse() {} bezierCurveTo() {} }
  t.after(() => { delete globalThis.document; delete globalThis.Path2D })
  return {g, stack, images}
}

test('rejects invalid states before allocating any canvas', () => {
  for (const opts of [{phase:'off'}, {energy:2}, {progress:-1}, {time:NaN}])
    assert.throws(() => createActivityGlass()(null,{...point,...opts}),RangeError)
  for (const opts of [{radius:0}, {tilt:2}, {spark:-1}, {bloom:-1}, {tone:'#bad'}])
    assert.throws(() => createFerroglass()(null,{...point,...opts}),RangeError)
})
test('activity faces share two cached layers and restore the context', t => {
  const {g,stack,images} = context(t)
  const render = createActivityGlass()
  for (const phase of phases) {
    render(g,{...point,phase,progress:.7})
    assert.equal(stack.length,0)
    assert.equal(g.globalAlpha,1)
  }
  render(g,{...point,phase:'loading',time:2})
  assert.equal(images.length,2)
  assert.notDeepEqual(images[0],images[1])
  render(g,{...point,phase:'loading',radius:120})
  assert.equal(images.length,4)
  assert.ok(images[2].length > images[0].length)
  const before = g.strokes
  p7(g,0,.3,.6)
  assert.ok(g.strokes > before)
  g.clip = () => { throw Error('clip') }
  assert.throws(() => render(g,point),/clip/)
  assert.equal(stack.length,0)
})
test('metal has transparent corners, a solid center and deterministic motion', t => {
  const {g,images,stack} = context(t)
  const render = createFerroglass()
  for (const time of [0,0,1]) render(g,{...point,time})
  const n = Math.sqrt(images[0].length/4)
  assert.equal(images[0][3],0)
  assert.equal(images[0][4*Math.floor(n*n/2)+3],255)
  assert.deepEqual(images[0],images[1])
  assert.notDeepEqual(images[1],images[2])
  g.drawImage = () => { throw Error('draw') }
  assert.throws(() => render(g,point),/draw/)
  assert.equal(stack.length,0)
})

import {createModelFinish} from '../src/model-finishes.mjs'
test('responsive finishes restore the caller for every phase and size',t=>{
  const {g,stack}=context(t)
  const render=createModelFinish()
  for (const finish of ['undertow','eclipse','echo']) {
    for (const phase of phases) for (const small of [true,false]) {
      render(g,{...point,finish,phase,small,progress:.6,
        intensity:1.25, ages:[.12,.64],energy:.9})
      assert.equal(stack.length,0)
      assert.equal(g.globalAlpha,1)
    }
  }
  assert.throws(()=>render(g,{...point,finish:'constructor'}),RangeError)
})
