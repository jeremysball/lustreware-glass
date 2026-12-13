import {gpuTank} from './water-gpu.mjs'
import {cpuTank} from './water-state.mjs'
import {crystalCoating} from './dark-lens.mjs'
const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
let spare
export function createInkTank(w,h,tiny=false,backend='auto'){
  let solver
  if(!tiny&&backend!=='cpu'){
    const shared=spare??document.createElement('canvas')
    spare=null
    try{solver=gpuTank(shared,w,h,backend==='gpu')}
    catch(error){
      if(backend==='gpu')throw error
      console.warn('Using software water',error)
    }
    if(!solver)spare=shared
  }
  function fallback(){
    solver=cpuTank(document.createElement('canvas'),w,h,tiny)
  }
  if(!solver)fallback()
  let last,previous,contact=0
  const coat=crystalCoating()
  return {
    coat,
    get mode(){return solver.mode},
    dispose(){
      if(!solver)return
      solver.dispose()
      if(solver.mode==='webgl2')spare=solver.canvas
      solver=null
    },
    draw(t,p,world,m,glass,present){
      if(solver.mode==='webgl2'&&solver.canvas.getContext('webgl2').isContextLost()){
        solver.dispose()
        fallback()
      }
      const dt=last==null?0:Math.min(.05,Math.max(0,t-last))
      const point=[p.x,1-p.y]
      const impact=dt&&p.drop!==contact&&p.drop?1:0
      const motion=point.map((x,i)=>dt&&previous?
        Math.max(-.085,Math.min(.085,(x-previous[i])*(i?h:w)/Math.min(w,h))):0)
      last=t;previous=point;contact=p.drop
      const {tone,edge}=m.colors||world
      const ready=present?()=>present(solver.canvas):null
      const deferred=solver.draw({ready,camera:glass?m.camera:null,point,motion,impact,dt,time:t,
        red:rgb(tone),blue:rgb(edge),radius:glass?p.r/Math.min(w,h):0,
        shine:m.shine??1,bloom:m.bloom??1,bend:m.refraction??1})
      if(!deferred)ready?.()
      return solver.canvas
    },
  }
}
