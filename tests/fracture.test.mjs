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
