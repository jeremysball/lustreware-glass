import { glow as radial, star } from './luminous-lens.mjs'

const {sin, cos, min, max, PI, exp, abs} = Math
const clamp = n => min(1,max(0,n))
const tau = PI*2

// Bake the soft falloff once per hue. Fine caustics stay at device resolution.
const lights=new WeakMap()
function glow(g,x,y,r,color,alpha=1,ratio=1){
  if(r<.1 || alpha<.002)return
  if(r<24)return radial(g,x,y,r,color,alpha,ratio)
  let cache=lights.get(g)
  if(!cache)lights.set(g,cache=new Map())
  if(!cache.has(color)){
    if(cache.size>=6)cache.clear()
    const tile=g.canvas.ownerDocument?.createElement('canvas')??new OffscreenCanvas(128,128)
    tile.width=tile.height=128
    radial(tile.getContext('2d'),64,64,64,color)
    cache.set(color,tile)
  }
  const old=g.globalAlpha
  g.globalAlpha=min(1,old*alpha)
  g.drawImage(cache.get(color),x-r,y-r*ratio,r*2,r*2*ratio)
  g.globalAlpha=old
}

const mass=(x=0,y=0)=>({x,y,vx:0,vy:0})
function spring(p,x,y,k,d,h){
  p.vx+=((x-p.x)*k-d*p.vx)*h
  p.vy+=((y-p.y)*k-d*p.vy)*h
}
function drift(p,h){
  p.x+=p.vx*h
  p.y+=p.vy*h
}
// All lengths are fractions of the aperture. Bound the catch-up after
// backgrounding, then integrate in small semi-implicit steps.
export function advanceGlass(kind,p,dt,held){
  if(p.motion?.kind!==kind){
    const shutter=kind==='shutter'
    p.motion={kind,rail:shutter?mass(p.x,p.y):mass(),
      nodes:Array.from({length:shutter?7:31},()=>mass())}
  }
  const {rail,nodes}=p.motion
  const duration=min(.1,max(0,dt)),count=Math.ceil(duration*240)
  if(!count)return
  const h=duration/count
  const grab=Math.round((p.anchor??.5)*30)
  for(let step=0;step<count;step++){
    if(kind==='suspension'){
      const a=nodes[grab]
      const loose=clamp((Math.hypot(a.x,a.y)-.215)*14)
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i]
        if(i===grab && held){
          spring(n,p.pullX,p.pullY,2300,78,h)
          continue
        }
        spring(n,0,0,157,12,h)
        for(const j of [i-1,i+1]){
          const adj=nodes[j]
          if(!adj)continue
          const k=(i===grab||j===grab)?1040*(1-.96*loose):1040
          spring(n,adj.x,adj.y,k,0,h)
        }
      }
      for(const n of nodes)drift(n,h)
    }else if(kind==='shutter'){
      if(held||rail.aim)spring(rail,p.x,p.y,1720,72,h)
      else {
        rail.vx*=exp(-8*h)
        rail.vy*=exp(-11*h)
      }
      drift(rail,h)
      // Yield at the two stops, losing energy on impact.
      if(rail.x<.055 || rail.x>.945){
        rail.x=max(.055,min(.945,rail.x))
        rail.vx*=-.26
      }
      if(rail.y<.19 || rail.y>.62){
        rail.y=max(.19,min(.62,rail.y))
        rail.vy*=-.26
      }
      for(let i=0;i<7;i++){
        const n=nodes[i],offset=(i+1)/8-rail.x
        const focus=exp(-offset*offset*26)
        const lift=(.031*rail.vy+.022*rail.vx*offset)*(.28+focus)
        spring(n,0,-lift,470-195*focus,12,h)
        n.vy+=h*300*((nodes[i-1]?.y??0)+(nodes[i+1]?.y??0)-2*n.y)
      }
      for(const n of nodes)drift(n,h)
      if(rail.aim && Math.hypot(p.x-rail.x,p.y-rail.y)<.001 &&
         Math.hypot(rail.vx,rail.vy)<.015)rail.aim=false
      if(!held&&!rail.aim){p.x=rail.x;p.y=rail.y}
    }else if(kind==='press'){
      spring(rail,p.pressure??0,p.touch??.28,530,28,h)
      drift(rail,h)
    }
  }
}

// Spatial hysteresis would make a reverse scrub land on a different picture.
export function strain(distance) {
  return {travel:clamp(distance/.255),broken:distance>=.255}
}
export function exposure(clock, scrub, pane) {
  return clock + 12*(scrub-.5) + 3.8*(pane-.5)
}
function ramp(g,x,y,X,Y,colors){
  const grad=g.createLinearGradient(x,y,X,Y)
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color))
  return grad
}
function line(g,points,color,width=1){
  g.beginPath()
  for(const p of points)g.lineTo(...p)
  g.strokeStyle=color
  g.lineWidth=width
  g.stroke()
}
function facet(g,a,b,c,colors,shine){
  const paint=ramp(g,...a,...b,colors)
  g.beginPath()
  g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath()
  g.fillStyle=paint;g.fill()
  g.strokeStyle=colors[0];g.lineWidth=.52;g.stroke()
  line(g,[a,b,c],ramp(g,...a,...c,['#ffffffae','#68edff15','#f8ffffaf']),shine)
}
function fuse(g,a,b,load,s,t,color){
  const [x,y]=a,[X,Y]=b
  const between=u=>[x+(X-x)*u,y+(Y-y)*u+s*sin(PI*u)*.023*(1-load.travel)]
  const end=load.broken?max(.02,.5*(1-load.recoil)):1
  const p=Array.from({length:23},(_,i)=>between(end*i/22))
  if(load.broken){
    const curl=load.recoil*s*.068
    for(let j=0;j<2;j++){
      const dir=j?-1:1
      const q=p.map((_,i)=>{
        const u=i/22
        const [xx,yy]=between(j?1-u*end:u*end)
        return [xx+dir*curl*sin(3*u)*u,yy+curl*dir*(cos(4*u)-1)*u]
      })
      line(g,q,color,s*.002)
      line(g,q,'#fff',max(.5,s*.0007))
      glow(g,...q.at(-1),s*.02,color,.9)
    }
    return
  }
  line(g,p,color+'88',s*.004)
  line(g,p,'#ecffff',max(.55,s*.0012))
  const hot=between(load.travel*.8+.1)
  glow(g,...hot,s*.063,color,.75)
  star(g,...hot,s*.028,'#edffff')
  if(load.travel<.6){
    for(let j=1;j<5;j++){
      const r=s*(.6-load.travel)*(.006+.008*sin(t+j)**2)
      const [cx,cy]=between(j/5)
      pearl(g,cx,cy,r,color)
    }
  }
}
function pearl(g,x,y,r,color){
  const grad=g.createRadialGradient(x-r*.15,y-r*.27,r*.04,x,y,r)
  for(const [d,c] of [[0,'#01010400'],[.56,'#01041423'],[.78,'#00010ac9'],
    [.92,color+'88'],[.965,'#031528'],[1,'#f4ffff']]) grad.addColorStop(d,c)
  g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,tau);g.fill()
  g.beginPath();g.arc(x,y,.87*r,3.82,4.62)
  g.strokeStyle='#ffffff';g.lineWidth=max(.6,r*.05);g.stroke()
  glow(g,x+r*.38,y+r*.72,r*.42,color,.92,.48)
  star(g,x-r*.58,y-r*.68,r*.27,'#ffffff')
}

// Follow the crest from the waterline, around the lip and into the barrel.
function section(u) {
  const a=4.95*u
  const r=.325-.18*u
  const rise=(1-u)**4
  return [.11-r*cos(a)-.255*rise, .027-r*sin(a)*.94+.234*rise]
}
export function nearestFacet(x,y,nodes){
  let best=Infinity,anchor=.5
  for(let i=1;i<30;i++){
    const [cx,cy]=section(i/30)
    const d=Math.hypot(cx+(nodes?.[i].x??0)-x,cy+(nodes?.[i].y??0)-y)
    if(d<best){best=d;anchor=i/30}
  }
  return anchor
}
function crest(g,s,t,dx,dy,anchor,material,nodes){
  if(nodes)({x:dx,y:dy}=nodes[Math.round(anchor*30)])
  const {tone,edge}=material.colors||{tone:'#00efff',edge:'#1767ff'}
  const strength=material.bloom??1
  const distance=Math.hypot(dx,dy)
  const tension=strain(distance)
  const recoil=clamp((distance-.255)*9)
  const n=30
  const grab=Math.round(anchor*n)
  const dim=material.shine??1
  const lift=.019*sin(t*1.63)
  function point(i,v,smooth=false,rigid=i){
    const u=i/n
    const [x,y]=section(u)
    const a=4.95*u
    const w=sin(PI*u)**.74
    const thickness=(.19+.035*cos(t+u*13))*w*v
    const index=Math.floor(rigid),f=rigid-index
    const left=nodes?.[index],right=nodes?.[index+1]??left
    const spread=left?0:exp(-abs(rigid-grab)*(.28+recoil*.88))
    const mx=left?left.x+(right.x-left.x)*f:dx*spread
    const my=left?left.y+(right.y-left.y)*f:dy*spread
    const wobble=smooth?0:.017*sin(i*52+t*.83)*w
    return [s*(x+mx+wobble-thickness*cos(a)),
      s*(y+my+wobble+lift*w-thickness*sin(a))]
  }
  const pieces=[]
  for(let i=0;i<n;i++){
    const v=sin(i*35.2+t*.43)*.4
    const a=point(i,.5+.3*v),b=point(i,-.57+v*.4)
    const c=point(i+1,.57-v*.32,false,i),d=point(i+1,-.52+v*.65,false,i)
    const mid=a.map((_,j)=>(a[j]+b[j]+c[j]+d[j])/4)
    const gap=.13+.24*sin(i*32.3+t*.5)**2+.1*tension.travel
    // Rotate about the centroid. Translating individual vertices would
    // stretch a shard into a spike when its last link gives way.
    const node=nodes?.[i]
    const turn=node?node.x*1.3-node.y*.85+node.vy*.028:0
    const cs=cos(turn),sn=sin(turn)
    function shrink(p,k){
      const x=(p[0]-mid[0])*(1-k),y=(p[1]-mid[1])*(1-k)
      return [mid[0]+x*cs-y*sn,mid[1]+x*sn+y*cs]
    }
    pieces.push([shrink(a,gap),shrink(b,gap*.5),shrink(c,gap*.57),shrink(d,gap)])
  }
  const gain=clamp(strength*.52)
  g.save();g.globalCompositeOperation='source-over'
  glow(g,0,-s*.13,s*.59,edge,gain*.28,.56)
  for(let i=0;i<n-1;i++){
    if(tension.broken && (i===grab||i===grab-1))continue
    const [,,c,d]=pieces[i], [a,b]=pieces[i+1]
    const bright=sin(i*34.6+t)**8
    glow(g,...a,s*.086,tone,gain*bright)
    line(g,[d,b],tone+'99',max(.6,s*.001))
    if(i%2===0)line(g,[c,a],'#c6ffff9e',max(.6,s*.0007))
  }
  g.restore()
  for(let i=0;i<n;i++){
    const [a,b,c,d]=pieces[i]
    const mid=a.map((x,j)=>(x*.37+b[j]*.15+c[j]*.22+d[j]*.26))
    const colors=['#000914',edge+'60','#020811','#00050e',tone+'c9','#f1ffff',
      '#061223','#000713',tone+'77','#040e18','#020715']
    const white=['#ceffff',tone+'67','#000513','#023551','#000207',
      '#020e16','#000000',tone+'85','#e4ffff','#011823','#000104']
    const shine=max(.5,s*.0011)*dim+.05
    facet(g,a,c,mid,colors,shine)
    facet(g,b,a,mid,white,shine)
    facet(g,d,b,mid,colors.slice().reverse(),shine)
    facet(g,c,d,mid,white,shine)
    g.save();g.globalCompositeOperation='source-over'
    for(let j=0;j<9;j+=2){
      const k=j*.031+.014*sin(i+t+j*.28)
      const from=a.map((q,h)=>q+(b[h]-q)*k)
      const to=c.map((q,h)=>q+(d[h]-q)*k)
      line(g,[from,to],ramp(g,...from,...to,[edge+'03',tone+'92','#ffffff07']),.65)
    }
    if(sin(i*78+t)**8>.43)star(g,...a,s*.028*strength,'#e2ffff')
    g.restore()
  }
  // Flow through the facets, breaking into shorter curls at the fracture.
  g.save();g.globalCompositeOperation='source-over'
  for(let k=0;k<86;k++){
    const start=(k*79%71)*.009
    const end=min(.997,start+.13+.31*sin(k*33)**2)
    const path=[]
    for(let j=0;j<=26;j++){
      const u=start+(end-start)*j/26
      if(tension.broken && abs(u-anchor)<.059)break
      const v=.62*sin(k*41+u*6+.24*t)+.16*sin(k+u*13+t)
      const [x,y]=point(u*n,v,true)
      path.push([x,y])
    }
    if(path.length<2)continue
    const c=k%4===0?'#edffff':k%2?edge:tone
    line(g,path,c+'3a',s*.00084)
  }
  for(let i=0;i<44;i++){
    const [x,y]=point((i*13%n)+.2,.75+.5*sin(i*38+t*.31))
    const r=s*(.0014+.004*cos(i*35)**8)
    pearl(g,x,y,r,tone)
  }
  g.restore()
  const j=min(n-1,max(1,grab))
  const a=pieces[j][0]
  const from=pieces[max(0,j-5)][2]
  const to=pieces[min(n-1,j+6)][1]
  g.save();g.globalCompositeOperation='lighter'
  fuse(g,from,a,{...tension,recoil},s,t,tone)
  fuse(g,a,to,{...tension,recoil},s,t,tone)
  g.restore()
}

// Evaluate the same travelling light field at a different time in each
// slice. A pearl samples a narrower interval of space at its own timestamp.
// Deposit every spectral line into a narrow additive strip. Project the
// common slope with the canvas transform, keeping the residual shear in
// the strip. One upload for all panes and lens samples, no per-ray clips.
const strips=new WeakMap()
function lightField(g,s,t,scrub,bend,tone,edge){
  const width=8,h=Math.ceil(s*.54),w=26*width
  let field=strips.get(g)
  if(!field || field.tile.height!==h){
    const tile=g.canvas.ownerDocument?.createElement('canvas')??new OffscreenCanvas(w,h)
    tile.width=w;tile.height=h
    const ctx=tile.getContext('2d',{willReadFrequently:true})
    field={tile,ctx,pixels:ctx.createImageData(w,h),rays:[]}
    strips.set(g,field)
  }
  const {pixels,ctx,tile,rays}=field
  const data=pixels.data
  data.fill(0)
  const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
  const warm=rgb(tone),cool=rgb(edge),white=[255,255,255]
  for(let k=0;k<26;k++){
    const pane=k<19
    const u=pane?(k+.5)/19:(k-18)/8
    const clock=exposure(t,scrub,u)
    const a=6*u-clock,b=14*u+clock*1.4
    const slope=(.966*cos(a)-.756*sin(b))*bend
    const y=s*(.161*sin(a)+.054*cos(b))
    const dx=s*(pane?.026:.16)
    const count=pane?48:65
    if(pane){
      for(let row=0;row<h;row++){
        const falloff=abs(row-h*.5)/(s*.145)
        const gain=.29*max(0,1-falloff)**2
        if(gain<=0)continue
        let p=(row*w+k*width)*4
        for(let j=0;j<width;j++,p+=4){
          data[p]=warm[0]*gain
          data[p+1]=warm[1]*gain
          data[p+2]=warm[2]*gain
          data[p+3]=255
        }
      }
    }
    const span=s*(.18+.125*cos(8*u+clock))
    const radius=max(.51,s*.00115*Math.hypot(1,slope))
    for(let i=0;i<count;i++){
      const z=i/count-.5
      const depth=sin(z*13+clock+u*8)
      const center=h*.5+z*span+s*.018*depth
      const power=.042+.87*cos(z*11+u*5+clock)**12
      const color=i===Math.floor(count/2)?white:depth<0?cool:warm
      for(let j=0;j<width;j++){
        const v=center+slope*.26*z*dx*((2*j+1)/width-1)
        const start=max(0,Math.floor(v-radius))
        const stop=min(h,Math.ceil(v+radius))
        for(let row=start;row<stop;row++){
          const gain=power*(min(row+1,v+radius)-max(row,v-radius))
          const p=(row*w+k*width+j)*4
          data[p]+=gain*color[0]
          data[p+1]+=gain*color[1]
          data[p+2]+=gain*color[2]
          data[p+3]=255
        }
      }
    }
    rays[k]={dx,y,slope}
  }
  ctx.putImageData(pixels,0,0)
  return k=>{
    const {dx,y,slope}=rays[k]
    if(k>=19)glow(g,0,y,s*.22,tone,.29,.66)
    g.save()
    g.transform(1,slope,0,1,0,y)
    g.drawImage(tile,k*width,0,width,h,-dx,-h*.5,2*dx,h)
    g.restore()
  }
}
function shutter(g,s,t,p,material){
  const {tone,edge}=material.colors||{tone:'#ff5900',edge:'#ffbe1e'}
  const n=19, step=s/n
  const scrub=p.motion?.rail.x??p.x, power=material.bloom??1
  const bend=material.refraction??1
  const focus=(scrub-.5)*1.11
  const beam=lightField(g,s,t,scrub,bend,tone,edge)
  const h=s*.55
  for(let i=0;i<n;i++){
    const u=(i+.5)/n,x=(u-.5)*s
    const clock=exposure(t,scrub,u)
    const y=(.32*sin(PI*u)+.055*sin(u*8+clock))*.26*s
    const top=-h*.36-y, tall=h*.8+y
    g.save();g.translate(x,0)
    g.beginPath();g.roundRect(-step*.47,top,step*.94,tall,step*.09)
    g.fillStyle=ramp(g,0,top,0,top+tall,['#090407','#010104','#030207','#150603'])
    g.fill()
    g.beginPath();g.rect(-step*.47,top,step*.94,tall);g.clip()
    g.globalCompositeOperation='lighter'
    beam(i)
    g.fillStyle=ramp(g,-step*.47,0,step*.47,0,
      ['#fff9da','#ff731809','#00000000','#00000000','#6a291606','#ffdeac55'])
    g.fillRect(-step*.47,top,step*.94,tall)
    g.beginPath();g.roundRect(-step*.47,top,step*.94,tall,step*.09)
    g.lineWidth=max(.7,s*.0014);g.strokeStyle='#ffe8ba77';g.stroke()
    g.restore()
  }
  const mid=((p.motion?.rail.y??p.y)-.4)*s*.75
  const cord=Array.from({length:9},(_,i)=>[s*(i/8-.5),mid+s*(p.motion?.nodes[i-1]?.y??0)])
  line(g,cord,'#ffc55c88',1)
  for(let i=0;i<7;i++){
    const u=(i+1)/8,[x,y]=cord[i+1]
    const r=s*(.029+.052*exp(-((u-.5-focus)**2)*135))*(material.size??1)
    g.save();g.translate(x,y)
    g.beginPath();g.arc(0,0,r,0,tau);g.clip()
    g.fillStyle='#070203';g.fill()
    const clock=exposure(t,scrub,u)
    g.scale(1+bend*.7,1+bend*.32)
    g.translate(0,-s*(.161*sin(6*u-clock)+.054*cos(14*u+clock*1.4)))
    g.globalCompositeOperation='lighter'
    beam(19+i)
    g.restore()
    pearl(g,x,y,r,tone)
    glow(g,x,y+r,s*.04,edge,.65*power,.32)
  }
}
const mirrors=new WeakMap()
// Self-blits can force a snapshot of the full destination for each strip.
function reflection(source,width,height,bottom,camera){
  let mirror=mirrors.get(source)
  if(!mirror){
    mirror=source.ownerDocument?.createElement('canvas')??new OffscreenCanvas(width,height)
    mirrors.set(source,mirror)
  }
  if(mirror.width!==width)mirror.width=width
  if(mirror.height!==height)mirror.height=height
  const copy=mirror.getContext('2d',{alpha:false,willReadFrequently:true})
  if(camera?.zoom>1){
    const {zoom,left,top}=camera
    copy.clearRect(0,0,width,height)
    copy.drawImage(source,-left*width*zoom,(bottom-height-top*source.height)*zoom,
      width*zoom,height*zoom,0,0,width,height)
  }else copy.drawImage(source,0,bottom-height,width,height,0,0,width,height)
  return mirror
}
export function drawFracture(g,kind,time,p,material={}){
  const {width:w,height:h}=g.canvas
  const s=min(w*.96,h*1.045)
  const t=time*((material.drive&1)?1.65:.71)
  const cy=h*(w<h?.403:.432)
  const floor=cy+s*.263
  const dx=p.pullX||0,dy=p.pullY||0
  g.save()
  g.fillStyle='#000104';g.fillRect(0,0,w,h)
  g.translate(w*.5,cy)
  if(kind==='shutter')shutter(g,s,t,p,material)
  else if(kind==='suspension')crest(g,s*min(1.18,material.size??1),t,dx,dy,p.anchor??.5,material,p.motion?.nodes)
  else {
    const power=clamp(p.motion?.rail.x??p.pressure??0)
    const color=material.colors?.tone||'#ff0849'
    const finger=p.motion?.rail.y??p.touch??.28
    g.globalCompositeOperation='source-over'
    for(let i=0;i<54;i++){
      const q=i/53
      const pts=[]
      for(let j=0;j<=38;j++){
        const u=j/38-.5
        const wave=(.045+power*.15)*sin(t*2+u*9+q*4)*exp(-((u-finger*.54)**2)*11)
        pts.push([u*s,s*(wave+(q-.5)*.21*cos(u*7-t*.5))])
      }
      g.globalAlpha=(.07+.23*power)*sin(q*7+t)**2
      line(g,pts,i%6?color:'#fff6e7',s*.00125)
    }
    g.globalAlpha=1
    glow(g,s*finger,0,s*.37,color,.12+power*.57,.48)
  }
  g.restore()
  if(kind==='press')return
  // Reflect the finished facets in irregular horizontal strips, below source.
  const color=material.colors?.tone||(kind==='shutter'?'#ff6612':'#05deff')
  g.save()
  const y=Math.floor(floor)
  g.fillStyle='#010309';g.fillRect(0,y,w,h-y)
  const lake=reflection(g.canvas,w,Math.ceil(s*.57)+5,y,material.camera)
  for(let i=0;i<75;i++){
    const z=i/75,dy=z*z*s*.20
    g.globalAlpha=.82*(1-z)**1.2*(.35+.65*cos(i*81+t)**2)
    const shift=sin(i*23.7+t*2)*s*(.003+z*.022)
    g.drawImage(lake,0,lake.height-4-z*s*.57,w,4,shift,y+dy,w,1+s*.006*z)
  }
  g.globalCompositeOperation='lighter';g.globalAlpha=1
  glow(g,w*.5,y,s*.65,color,.75,.012)
  for(let i=0;i<7;i++)star(g,w*.5+(i-3)*s*.13,y,s*.034*sin(i*8+t)**4,color)
  g.restore()
}
