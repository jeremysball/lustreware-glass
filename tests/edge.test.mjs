import test from 'node:test';
import assert from 'node:assert/strict';
import {drawGlassLens} from '../src/draw-glass-lens.mjs';
import {drawGlassLens as original} from './fixtures/original-lens.mjs';
function pixels({ratio=1,x=32.2,y=11.3,width=68,height=62,shape='plate',edge='legacy',variant=drawGlassLens,reflection=null,flat=false}={}){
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
 Variant(ctx,source,{x,y,width,height,pixelRatio:ratio,shape,edge,reflection});
 return out;
 function Variant(...a){return variant(...a);}
}
test('backwards compatibility: default Plate exact at both DPRs and both clipped endpoints',()=>{
 for(const ratio of [1,2])for(const x of [-14.2,32.2,122.4])
  assert.deepEqual(pixels({ratio,x}),pixels({ratio,x,variant:original}));
});
test('continuous coverage reduces large edge steps at 0.2 to 0.5 CSS px, with the same geometry',()=>{
 for(const ratio of [1,2])for(const move of [.2,.35,.5]){
  function measure(edge){
   let hot=0,sum=0,max=0;
   for(let i=0;i<10;i++){
    const x=23.10+i*.13;
    const a=pixels({x,edge,ratio,flat:true}),b=pixels({x:x+move,edge,ratio,flat:true});
    for(let j=0;j<a.length;j+=4){const d=Math.abs(a[j]-b[j]);max=Math.max(max,d);sum+=d;if(d>55)hot++;}
   }
   return {hot,max,sum};
  }
  const legacy=measure('legacy'),smooth=measure('smooth');console.log({ratio,move,legacy,smooth});
  assert.ok(legacy.hot>0&&smooth.hot<legacy.hot,'paired high-delta event reduction');
  assert.ok(smooth.sum<legacy.sum);
 }
});
test('wide plate, narrow slit, and round loupe differ; tint stays local to drawn pixels',()=>{
 const common={edge:'smooth',ratio:2},plate=pixels(common),slit=pixels({...common,width:30,shape:'capsule'}),round=pixels({...common,width:44,height:44,shape:'round'});
 const color=pixels({...common,reflection:[100,205,250]});
 assert.notDeepEqual(plate,slit);assert.notDeepEqual(slit,round);assert.notDeepEqual(plate,color);
 assert.deepEqual(plate.slice(0,256),color.slice(0,256));
 assert.doesNotThrow(()=>pixels({...common,x:-21,y:61,shape:'round'}));
});
