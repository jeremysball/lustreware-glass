import test from 'node:test'
import assert from 'node:assert/strict'
import { midpoint } from '../src/neural-detail.mjs'

test('preserves ramps, reflection and contrast reversal', () => {
  assert.equal(midpoint(20,40,60,80),0)
  assert.equal(midpoint(255,255,255,255),0)
  const p = midpoint(20,140,220,120)
  assert.equal(p,midpoint(120,220,140,20))
  assert.equal(p,-midpoint(235,115,35,135))
})

test('deployed lookup improves held-out midpoint error for luminous lines', t => {
  const err = [0,0,0]
  let n = 0
  for (let i=0; i<53; i++) for (let j=0; j<101; j++) {
    const line = x => 240*Math.exp(-(((x+j*.036-1.8)/(.42+i*.026))**2))
    const sample = (x,w=1) => {
      let v = 0
      for(let k=0;k<16;k++) v+=line(x+((k+.5)/16-.5)*w)
      return v/16
    }
    const [a,b,c,d] = [-1.5,-.5,.5,1.5].map(x=>Math.round(sample(x)))
    const target = sample(0,.5)-(b+c)/2
    const pred = [0,(b+c-a-d)/16,midpoint(a,b,c,d)]
    pred.forEach((v,k)=>{err[k]+=(target-v)**2})
    n++
  }
  t.diagnostic('RGB level RMSE, linear / cubic / neural: '+
    err.map(e=>Math.sqrt(e/n).toFixed(2)).join(' / '))
  assert.ok(err[2]<err[1] && err[1]<err[0])
})
