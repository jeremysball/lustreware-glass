// Radial surface with two families of magnetic peaks. Estimate the normal
// from the height field, then reflect a strip-lit studio into the coating.
const {sin,cos,max,min,sqrt,abs,exp,atan2,floor}=Math
export function createFerroglass(){
 let tile,grid,depth,frame,last=0
 return (g,{x,y,radius:r,time,tilt=0,shine=1,bloom=1,spark=0,tone='#ff2160',edge='#7460ff',refraction=1,fast=false,camera})=>{
  if(![x,y,r,time,tilt,shine,bloom,spark,refraction].every(Number.isFinite)||
    r<=0||abs(tilt)>1||spark<0||spark>1||min(shine,bloom,refraction)<0||
    ![edge,tone].every(c=>/^#[0-9a-f]{6}$/i.test(c)))
    throw new RangeError('Invalid ferroglass geometry')
  // Crop the projected disk before computing normals. One extra sample
  // on each side supplies finite differences at the viewport boundary.
  const z=camera?.zoom||1
  const n=z>1?Math.ceil(r*2.64*z):min(fast?232:400,max(56,Math.round(r*2.6)))
  const unit=r*2.64/n
  let w=n,h=n,left=0,top=0
  if(z>1){
   const a=(camera.left*g.canvas.width-x)/unit+n*.5
   const b=(camera.top*g.canvas.height-y)/unit+n*.5
   left=max(0,floor(a)-2);top=max(0,floor(b)-2)
   w=min(n,Math.ceil(a+g.canvas.width/z/unit)+2)-left
   h=min(n,Math.ceil(b+g.canvas.height/z/unit)+2)-top
   if(w<3||h<3)return
  }
  const key=[n,w,h,left,top].join(',')
  if(last!==key){
   last=key
   if(tile?.width!==w||tile?.height!==h){
    tile??=document.createElement('canvas');tile.width=w;tile.height=h
    frame=tile.getContext('2d').createImageData(w,h)
    grid=new Float32Array(w*h*2);depth=new Float32Array(w*h)
   }
   for(let i=0;i<w*h;i++){
    const u=(left+i%w+.5)/n*2-1,v=(top+floor(i/w)+.5)/n*2-1
    grid[i*2]=sqrt(u*u+v*v);grid[i*2+1]=atan2(v,u)
   }
  }
  const t=time*.58+tilt*.48,spin=sin(t)*.08
  const field=.66+.27*sin(t*1.27)+spark*.32
  for(let i=0;i<w*h;i++){
   const q=grid[2*i]
   if(q>.999){depth[i]=0;continue}
   // A continuous central dome keeps all radial branches tangent at the pole.
   const u=min(1,q/.57),weight=u*u*(3-2*u)
   const a=grid[2*i+1]
   const twist=a+spin+.094*sin(5*q-t)+.02*sin(4*a-t)
   const rise=1+.21*sin(a*3+t)+.15*cos(6*a-t*.86)
   const spike=(.5+.5*cos(15*twist))**5
   const side=(.5+.5*cos(30*twist+1.2))**4
   const radius=.68+.042*sin(5*a+t)+field*rise*(.226*spike+.065*side)
   if(q>=radius){depth[i]=0;continue}
   const ridges=.132*exp(-((q-.55)**2)*33)*rise*(spike+.24*side)
   const center=.057*cos(a*6+t)*q*sin(11*q+t)
   const peaks=sqrt(radius-q)*(.58+.27*q)+.15*(1-q)+ridges+center
   depth[i]=(1-weight)*(.668-.84*q*q)+weight*peaks
  }
  const px=frame.data
  const rgb=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)/255)
  const lo=rgb(edge),hi=rgb(tone)
  const skew=(x/g.canvas.width-.5)*.63+.13*tilt
  const f=n*(.11+.14*refraction)
  for(let i=w;i<w*(h-1);i++){
   const j=4*i
   if(!depth[i]){px[j+3]=0;continue}
   const a=(depth[i-1]-depth[i+1])*f,b=(depth[i-w]-depth[i+w])*f
   const inv=1/(1+a*a+b*b),u=2*a*inv+skew,v=2*b*inv
   const fresnel=(1-sqrt(inv))**2
   const h=abs(v+.57-.37*u+.22*u*u)
   const softbox=max(0,1-h*5.2)
   const flank=max(0,1-abs(u+.83+.18*v)*14)
   const luster=shine*(softbox**2*216+flank**2*160+fresnel*104+max(0,1-abs(v-.7)*19)**2*83)
   const purple=exp(-abs(v+.25+u*.83)*7)*bloom*153
   const red=exp(-abs(v-.42+.2*u)*10)*bloom*212
   for(let k=0;k<3;k++)px[j+k]=4+luster+lo[k]*purple+hi[k]*red
   px[j+3]=min(255,depth[i]*6500)
  }
  tile.getContext('2d').putImageData(frame,0,0)
  g.save()
  try{
   g.globalCompositeOperation='source-over'
   g.drawImage(tile,x-r*1.32+left*unit,y-r*1.32+top*unit,w*unit,h*unit)
  }finally{g.restore()}
 }
}
