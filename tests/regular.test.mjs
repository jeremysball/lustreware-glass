import test from 'node:test'
import assert from 'node:assert/strict'
import {renderRegular} from '../src/regular.mjs'

const scene = () => ({
  width:240, height:160,
  data:Uint8ClampedArray.from({length:240*160*4}, (_,i)=>i%4===3 ? 255 : (i>>4)%256)
})
const lens = {x:20,y:20,width:70,height:32,pixelRatio:2}

test('the tile includes the shadow and reads only the supplied frame',()=>{
  const frame = scene(), original = frame.data.slice()
  const first = renderRegular(frame,lens)
  assert.deepEqual([first.x,first.y,first.width,first.height],[20,20,180,104])
  assert.deepEqual(frame.data,original)
  assert.deepEqual(renderRegular(frame,lens),first)
  assert.notDeepEqual(renderRegular(frame,{...lens,refraction:0}).data,first.data)
  frame.data.fill(255)
  assert.notDeepEqual(renderRegular(frame,lens).data,first.data)
})

test('clip every geometry to the backing raster, including fractional scales',()=>{
  for(const shape of ['plate','round','capsule']){
    const tile = renderRegular(scene(),{...lens,x:-6,y:-1,shape,pixelRatio:1.5})
    assert.equal(tile.y,0)
    assert.equal(tile.data.length,tile.width*tile.height*4)
    assert.ok(tile.data.every((v,i)=>i%4!==3 || v===255))
  }
  assert.equal(renderRegular(scene(),{...lens,x:500}),null)
  for(const invalid of [{pixelRatio:0},{width:-1},{tint:[1,2,3]},{shape:'square'}])
    assert.throws(()=>renderRegular(scene(),{...lens,...invalid}),RangeError)
})

import {drawGlassLens} from '../src/draw-glass-lens.mjs'
test('regular mode clips to the canvas and rejects malformed input',()=>{
  const ctx = {canvas:{width:55,height:30},
    getImageData(x,y,width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)}},
    putImageData(tile,x,y){assert.deepEqual([x,y,tile.width,tile.height],[20,20,35,10])}}
  assert.equal(drawGlassLens(ctx,scene(),{...lens,mode:'regular'}),true)
  assert.equal(drawGlassLens(ctx,scene(),{...lens,mode:'regular',x:100}),false)
  for(const data of [new Float32Array(240*160*4),null,'x'.repeat(240*160*4)])
    assert.throws(()=>renderRegular({...scene(),data},lens),RangeError)
})

test('clipping output does not truncate refracted samples outside the target',()=>{
  const width=500,height=300
  const data=Uint8ClampedArray.from({length:width*height*4},
    (_,i)=> i%4===3 || Math.floor(i/4)%width>205 ? 255 : 0)
  const frame={width,height,data}
  const geometry={x:150,y:60,width:240,height:100,refraction:2}
  const full=renderRegular(frame,geometry)
  const clip=renderRegular(frame,geometry,{width:160,height:160})
  for(let row=0;row<clip.height;row++)
    assert.deepEqual(clip.data.subarray(row*clip.width*4,(row+1)*clip.width*4),
      full.data.subarray(row*full.width*4,(row*full.width+clip.width)*4))
})

test('nearby lenses preserve earlier glass outside the second silhouette',()=>{
  const frame=scene()
  frame.data.fill(255)
  const pixels=frame.data.slice()
  const ctx={canvas:frame,getImageData(x,y,width,height){
    const data=new Uint8ClampedArray(width*height*4)
    for(let j=0;j<height;j++){
      const p=((y+j)*frame.width+x)*4
      data.set(pixels.subarray(p,p+width*4),j*width*4)
    }
    return {width,height,data}
  },putImageData({data,width,height},x,y){
    for(let j=0;j<height;j++)
      pixels.set(data.subarray(j*width*4,(j+1)*width*4),((y+j)*frame.width+x)*4)
  }}
  const draw=x=>drawGlassLens(ctx,frame,{mode:'regular',shape:'round',x,y:10,width:40,height:40,tint:[.3,.4,.5]})
  draw(10)
  const index=(30*frame.width+45)*4
  assert.ok(pixels[index]<120)
  const first=pixels[index]
  draw(52)
  assert.equal(pixels[index],first)
})
