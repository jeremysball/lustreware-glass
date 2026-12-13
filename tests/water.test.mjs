import test from 'node:test'
import assert from 'node:assert/strict'
import {cpuTank, dimensions, seed} from '../src/water-state.mjs'

function fixture(){
  let pixels
  const canvas={getContext:()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)}),
    putImageData:frame=>{pixels=frame.data.slice()},
  })}
  const tank=cpuTank(canvas,128,180,true)
  const state={
    red:[1,.04,.17],blue:[.08,.2,1],point:[.52,.55],
    dt:0,time:0,impact:0,motion:[0,0],radius:.2,bend:1,shine:1,bloom:1
  }
  return (changes={})=>{
    tank.draw({...state,...changes})
    return pixels
  }
}

function difference(a,b){
  let sum=0
  for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
  return sum
}

test('bounds the grids and keeps independent flow, pigment and wave seeds',()=>{
  assert.deepEqual(dimensions(390,844,144,320),[144,312])
  assert.deepEqual(dimensions(4096,1024,144,320),[320,80])
  const fields=['flow','ink','wave'].map(name=>seed(32,40,name))
  for(const field of fields){
    assert.equal(field.length,2560)
    assert.ok(field.every(Number.isFinite))
    assert.ok(field.some(n=>n!==0))
  }
  assert.notDeepEqual(fields[0],fields[1])
})

test('pause freezes water while lens and moving speculars can be inspected',()=>{
  const draw=fixture()
  draw({dt:1/30,impact:1})
  const still=draw()
  assert.ok(difference(still,draw({shine:0}))>1000)
  assert.ok(difference(still,draw({bend:0}))>1000)
  assert.deepEqual(still,draw())
})

test('after release, a drop propagates and opposing drags leave distinct wakes',()=>{
  const [calm,drop,left,right]=Array.from({length:4},fixture)
  const dt=1/60
  calm({dt})
  drop({dt,impact:1})
  left({dt,motion:[-.08,0]})
  right({dt,motion:[.08,0]})
  const first=drop()
  for(let i=1;i<=16;i++){
    for(const draw of [calm,drop,left,right])draw({dt,time:dt*i})
  }
  assert.ok(difference(first,drop())>10000)
  assert.ok(difference(drop(),calm())>10000)
  assert.ok(difference(left(),right())>10000)
  // A ring travels away from the impact even without visible dye.
  const lamps={red:[0,0,0],blue:[0,0,0]}
  const a=drop(lamps),b=calm(lamps)
  let outside=0
  for(let i=0;i<a.length;i+=4){
    const x=i/4%64-33,y=Math.floor(i/256)-40
    if(x*x+y*y>81)outside+=Math.abs(a[i+2]-b[i+2])
  }
  assert.ok(outside>1000)
})

test('a close-up shades a moving window without mutating paused water',()=>{
  const draw=fixture()
  const before=draw()
  const camera={zoom:4,left:.25,top:.375}
  const focus=draw({camera})
  const pan=draw({camera:{...camera,left:.55}})
  assert.ok(difference(focus,pan)>10000)
  assert.deepEqual(focus,draw({camera}))
  assert.deepEqual(before,draw())
})
