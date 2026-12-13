import test from 'node:test'
import assert from 'node:assert/strict'
import {glassCamera} from '../src/glass-camera.mjs'
test('zoom around the pointer, then pan and map input back to world coordinates',()=>{
  const c=glassCamera()
  c.focus(4,[.25,.5])
  assert.deepEqual(c.point(.25,.5),[.25,.5])
  c.focus(4,[.25,.5],[.5,.25])
  assert.deepEqual(c.point(.5,.25),[.25,.5])
  c.apply({canvas:{width:400,height:800},setTransform(...args){
    assert.deepEqual(args,[4,0,0,4,-200,-1400])
  }})
  c.reset()
  assert.deepEqual(c.point(.5,.25),[.5,.25])
})
test('clamps both corners, ignores invalid input and returns exactly to 1x',()=>{
  const c=glassCamera()
  c.focus(500,[1,1])
  assert.equal(c.zoom,12)
  assert.deepEqual(c.point(1,1),[1,1])
  c.focus(NaN,[0,1])
  assert.equal(c.zoom,12)
  c.focus(2,[0,0],[4,3])
  assert.deepEqual(c.point(0,0),[0,0])
  c.focus(.2,[.8,.4])
  assert.equal(c.zoom,1)
})
