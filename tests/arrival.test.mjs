import test from 'node:test'
import assert from 'node:assert/strict'
import {arrivalTrace} from '../src/standing-wave.mjs'
test('a reply records delivery clusters and gaps in 125 ms bins',()=>{
  const trace=arrivalTrace()
  trace.sample(25)
  trace.sample(55)
  assert.deepEqual(trace.sample(260).slice(-3),[2,0,1])
  assert.equal(trace.sample(8500).reduce((a,b)=>a+b),1)
  trace.clear()
  assert.equal(trace.sample(8550).at(-1),1)
})
