import test from 'node:test';
import assert from 'node:assert/strict';
import {drawGlassLens} from '../src/draw-glass-lens.mjs';
import {drawGlassLens as original} from './fixtures/original-lens.mjs';
function pixels({ratio=1,x=32.2,y=11.3,width=68,height=62,shape='plate',edge='legacy',variant=drawGlassLens,reflection=null,flat=false,face=null,mode='refractive',tint=null}={}){
 const w=150*ratio,h=95*ratio;
 const data=new Uint8ClampedArray(w*h*4);
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
   const p=(yy*w+xx)*4;data[p]=flat?64:(xx*7+yy*3)%80+38;data[p+1]=flat?64:(xx*3+yy*2)%70+30;
   data[p+2]=flat?64:41;data[p+3]=255;
 }
 const source={width:w,height:h,data},out=data.slice();
 const ctx={canvas:{width:w,height:h},getImageData(x,y,ww,hh){
   assert.ok(x>=0&&y>=0&&ww>=1&&hh>=1&&x+ww<=w&&y+hh<=h);
   const t=new Uint8ClampedArray(ww*hh*4);
   for(let j=0;j<hh;j++)t.set(out.subarray(((y+j)*w+x)*4,((y+j)*w+x+ww)*4),j*ww*4);
   return {data:t,width:ww,height:hh};
 },putImageData(t,x,y){
   for(let j=0;j<t.height;j++)out.set(t.data.subarray(j*t.width*4,(j+1)*t.width*4),((y+j)*w+x)*4);
 }};
 Variant(ctx,source,{x,y,width,height,pixelRatio:ratio,shape,edge,reflection,face,mode,tint});
 return out;
 function Variant(...a){return variant(...a);}
}

import {drawGlassLens as dense} from '../examples/transport-density.mjs';
import {drawGlassLens as v9} from './fixtures/v9-glass.mjs';
import {drawGlassLens as plate9} from './fixtures/v9-area.mjs';
test('Plate remains byte identical at DPR1/2 including clipped ends and tint',()=>{
 for(const ratio of [1,2])for(const x of [-14.2,32.2,122.4]){
   const options={ratio,x,edge:'smooth',tint:[.67,.88,1],reflection:[180,70,200]};
   assert.deepEqual(pixels(options),pixels({...options,variant:plate9}));
 }
});
test('dense is opt-in, keeps glass rim intact, and does not touch solid',()=>{
 for(const ratio of [1,2]){
   const opts={ratio,edge:'smooth',shape:'capsule',x:10,y:10,width:80,height:40};
   const face={amount:.60,body:[225,218,204]};
   const before=pixels({...opts,variant:v9});
   assert.deepEqual(pixels({...opts,variant:dense}),before);
   const after=pixels({...opts,variant:dense,face});
   const ix=(x,y)=>4*(y*150*ratio+x);
   const edge=ix(50*ratio,11*ratio), interior=ix(50*ratio,30*ratio);
   assert.deepEqual(after.slice(edge,edge+4),before.slice(edge,edge+4));
   assert.notDeepEqual(after.slice(interior,interior+4),before.slice(interior,interior+4));
   assert.deepEqual(pixels({...opts,variant:dense,mode:'solid',face}),pixels({...opts,variant:v9,mode:'solid'}));
 }
});