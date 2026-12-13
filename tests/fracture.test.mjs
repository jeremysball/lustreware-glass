import test from 'node:test';
import assert from 'node:assert/strict';
import { strain, exposure } from '../src/fracture.mjs';

test('the last filament snaps under tension and rejoins on return',()=>{
  assert.equal(strain(.18).broken,false);
  assert.ok(strain(.19).travel>strain(.12).travel);
  assert.equal(strain(.32).broken,true);
  assert.equal(strain(0).travel,0);
});
test('shutter samples adjacent instants and scrubs their shared clock',()=>{
  assert.ok(exposure(4,.5,.8)>exposure(4,.5,.2));
  assert.ok(exposure(4,.6,.2)>exposure(4,.5,.2));
  assert.equal(exposure(4,.5,.5),4);
});

test('a grab on the left catches the leading edge of the wave', async()=>{
  const { nearestFacet }=await import('../src/fracture.mjs')
  assert.ok(nearestFacet(-.46,.25)<.1)
  assert.ok(nearestFacet(.29,.03)>.6)
})

test('the lake samples one reusable backing surface per canvas', async()=>{
  const {drawFracture}=await import('../src/fracture.mjs')
  const make=()=>({getContext:()=>new Proxy({createRadialGradient:grad},{get:(t,k)=>t[k]??noop})})
  const canvas={width:390,height:844,ownerDocument:{createElement:make}}
  const sources=new Set()
  let copies=0
  const noop=()=>{}
  const grad=()=>({addColorStop:noop})
  const g=new Proxy({canvas,createLinearGradient:grad,createRadialGradient:grad,
    drawImage(source){if(source.width===390){copies++;sources.add(source)}}},
    {get:(t,k)=>t[k]??noop})
  drawFracture(g,'suspension',0,{})
  drawFracture(g,'suspension',1,{})
  assert.ok(copies>=2)
  assert.equal(sources.size,1)
  assert.equal(typeof [...sources][0].getContext,'function')
})

test('the pulled shard transmits load then rebounds without a frame-rate-dependent kick',async()=>{
  const {advanceGlass}=await import('../src/fracture.mjs')
  const at=hz=>{
    const p={anchor:.5,pullX:.4,pullY:0}
    const advance=(duration,grab)=> {
      for(let i=0;i<hz*duration;i++)advanceGlass('suspension',p,1/hz,grab)
    }
    advance(.5,true)
    const nodes=p.motion.nodes
    assert.ok(nodes[15].x>.3 && nodes[14].x>nodes[10].x)
    advance(.25,false)
    const x=nodes[15].x
    assert.ok(x<0)
    advance(2,false)
    assert.ok(nodes.every(n=>Math.abs(n.x)<.001))
    return x
  }
  assert.ok(Math.abs(at(60)-at(120))<.008)
})

test('scrubbing transfers momentum to a bounded carriage and flexes the bead line',async()=>{
  const {advanceGlass}=await import('../src/fracture.mjs')
  const p={x:.5,y:.4}
  advanceGlass('shutter',p,.01,true)
  p.x=.83;p.y=.52
  advanceGlass('shutter',p,.05,true)
  const {rail,nodes}=p.motion
  assert.ok(rail.x>.5 && rail.x<.83)
  assert.notEqual(nodes[3].y,nodes[5].y)
  const x=rail.x
  advanceGlass('shutter',p,.06,false)
  assert.ok(rail.x>x)
  for(let i=0;i<120;i++)advanceGlass('shutter',p,.02,false)
  assert.ok(rail.x<=.945 && rail.x>=.055 && Math.abs(rail.vx)<.001)
})

test('a press builds and dissipates rather than jumping to full pressure',async()=>{
  const {advanceGlass}=await import('../src/fracture.mjs')
  const p={pressure:1}
  advanceGlass('press',p,.016,true)
  assert.ok(p.motion.rail.x>0 && p.motion.rail.x<1)
  p.pressure=0
  for(let i=0;i<60;i++)advanceGlass('press',p,1/60,false)
  assert.ok(Math.abs(p.motion.rail.x)<.001)
})
