import test from 'node:test'
import assert from 'node:assert/strict'
import {lightingPool,shadeRows} from '../src/water-resolve.mjs'

function setup(t){
  const queue=[]
  const frame={width:9,height:11,data:new Uint8ClampedArray(9*11*4)}
  const shown=[]
  const previous=['navigator','Worker'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)])
  t.after(()=>{
    for(const [name,d] of previous){
      if(d)Object.defineProperty(globalThis,name,d)
      else delete globalThis[name]
    }
  })
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{hardwareConcurrency:5}})
  globalThis.Worker=class {
    postMessage(message,transfer){
      const {first,end,buffer,data,job}=structuredClone(message,{transfer})
      const reply=()=>{
        if(this.stopped)return
        const n=job.W*job.H
        const fields=['red','blue','slopeX','slopeY','curvature']
        fields.forEach((key,i)=>job[key]=new Float32Array(buffer,i*n*4,n))
        shadeRows(job,data,first,end)
        this.onmessage({data:{buffer,data}})
      }
      queue.push({reply,error:()=>this.onerror()})
    }
    terminate(){this.stopped=true}
  }
  const pool=lightingPool(frame,()=>shown.push(frame.data.slice()))
  const ready=[]
  const submit=k=>{
    const a=new Float32Array(64)
    const job={width:9,rows:11,W:8,H:8,s:8,originX:.25,originY:.25,
      stepX:.4,stepY:.35,cx:4,cy:4,inv:1,fine:.8,red:a.slice().fill(k/10),
      blue:a,slopeX:a,slopeY:a,curvature:a,bend:1,shine:1,bloom:1,
      R:[1,.2,.2],B:[.1,.2,1],ready:()=>ready.push(k)}
    const expected=new Uint8ClampedArray(frame.data.length)
    shadeRows(job,expected)
    pool.run(job)
    return expected
  }
  const complete=()=>queue.splice(0).reverse().forEach(x=>x.reply())
  return {pool,shown,queue,ready,submit,complete}
}

test('out-of-order worker strips paint one complete frame and skip superseded poses',t=>{
  const {pool,shown,queue,ready,submit,complete}=setup(t)
  const a=submit(1)
  submit(2)
  const b=submit(3)
  assert.equal(queue.length,4)
  queue.pop().reply()
  assert.equal(shown.length,0)
  complete()
  assert.deepEqual(shown,[a])
  complete()
  assert.deepEqual(shown,[a,b])
  assert.deepEqual(ready,[1,3])
  pool.dispose()
})

test('pause, resume and disposal reject obsolete work',t=>{
  const {pool,shown,submit,complete}=setup(t)
  submit(1)
  pool.cancel()
  const b=submit(2)
  complete()
  assert.equal(shown.length,0)
  complete()
  assert.deepEqual(shown,[b])
  submit(3)
  pool.dispose()
  complete()
  assert.equal(shown.length,1)
})

test('denied worker startup paints the latest pose locally and remains usable',t=>{
  const {queue,shown,submit,complete,ready}=setup(t)
  submit(1)
  const b=submit(2)
  queue[0].error()
  complete()
  const c=submit(3)
  assert.deepEqual(shown,[b,c])
  assert.deepEqual(ready,[2,3])
})
