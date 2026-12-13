import assert from 'node:assert/strict';
import test from 'node:test';
import {ALL,GLASS,createOverdrive,readDrive,driveName,toggleDrive}
  from '../src/overdrive.mjs';

test('all combinations round trip, stack independently and clear',()=>{
  for(let n=0;n<=ALL;n++) {
    assert.equal(readDrive(driveName(n)),n);
    for(const bit of [1,2,4]) assert.equal(toggleDrive(toggleDrive(n,bit),bit),n);
    assert.equal(toggleDrive(n,ALL),n===ALL?0:ALL);
  }
  assert.equal(readDrive('broken'),0);
  assert.equal(readDrive(-1),0);
});
test('one bounded lens copy per glass draw, none for color or motion',t=>{
  let depth=0,captures=0,allocs=0;
  const copy={clearRect(){},drawImage(){captures++}};
  const gradient=()=>({addColorStop(){}});
  const ctx={canvas:{},save(){depth++},restore(){depth--},resetTransform(){},
    createRadialGradient:gradient,createConicGradient:gradient,
    createLinearGradient:gradient,clip(){},fill(){},stroke(){},fillRect(){},
    drawImage(){},translate(){},rotate(){},scale(){}};
  globalThis.Path2D=class {
    roundRect(){} rect(){} addPath(){} ellipse(){} lineTo(){}
  };
  globalThis.document={createElement(){allocs++;return {getContext:()=>copy}}};
  t.after(()=>{delete globalThis.document;delete globalThis.Path2D});
  const paint=createOverdrive();
  paint(null,{mode:0});
  for (let mode=1;mode<=ALL;mode++) {
    const before=captures;
    for (const small of [true,false]) {
      paint(ctx,{mode,radius:40,aspect:.755,x:50,y:50,small,time:3.2});
      assert.equal(depth,0);
    }
    assert.equal(captures-before, mode & GLASS ? 2 : 0);
  }
  assert.equal(allocs,1);
  assert.throws(()=>paint(ctx,{mode:8}),RangeError);
});
