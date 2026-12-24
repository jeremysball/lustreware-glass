// Portable regular glass. All lengths are in logical pixels except the backing
// raster coordinates. Input is an opaque, composited sRGB scene, never the
// previous glass frame. No platform filters, DOM, reference images or assets.
const clamp = (v, hi=1) => Math.min(hi, Math.max(0,v))

// A running box sum writes its transpose. Three horizontal/vertical pairs
// approximate the wide diffusion lobe without a per-pixel convolution.
function sweep(src, dst, w, h, radius) {
  const norm = 1/(2*radius+1)
  for (let y=0;y<h;y++) {
    const start = y*w*3
    for (let c=0;c<3;c++) {
      let sum=0
      for (let x=-radius;x<=radius;x++) sum+=src[start+3*clamp(x,w-1)+c]
      for (let x=0;x<w;x++) {
        dst[3*(x*h+y)+c]=sum*norm
        sum+=src[start+3*Math.min(w-1,x+radius+1)+c]-src[start+3*Math.max(0,x-radius)+c]
      }
    }
  }
}

function diffuse(source, scale, left, top, right, bottom) {
  const {width,height,data}=source
  const step=Math.max(1,Math.round(3.4*scale))
  const radius=Math.max(1,Math.round(15.5*scale/step-.5))
  const margin=(3*radius+2)*step
  const x0=Math.max(0,Math.floor((left-margin)/step)*step)
  const y0=Math.max(0,Math.floor((top-margin)/step)*step)
  const w=Math.ceil((Math.min(width,right+margin)-x0)/step)
  const h=Math.ceil((Math.min(height,bottom+margin)-y0)/step)
  const a=new Float32Array(w*h*3), b=new Float32Array(a.length)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const x1=x0+x*step, y1=y0+y*step
    const x2=Math.min(width,x1+step), y2=Math.min(height,y1+step)
    let r=0,g=0,blue=0
    for(let j=y1;j<y2;j++) for(let p=4*(j*width+x1);p<4*(j*width+x2);p+=4) {
      r+=data[p]; g+=data[p+1]; blue+=data[p+2]
    }
    const norm=1/((x2-x1)*(y2-y1)*255), i=3*(y*w+x)
    a[i]=r*norm; a[i+1]=g*norm; a[i+2]=blue*norm
  }
  for(let i=0;i<3;i++) {
    sweep(a,b,w,h,radius)
    sweep(b,a,h,w,radius)
  }
  return {data:a,width:w,height:h,x0,y0,step}
}

function sample(image, channels, x, y, out) {
  const {width,height,data}=image
  x=clamp(x,width-1); y=clamp(y,height-1)
  const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j
  const p=channels*(j*width+i), dx=i+1<width?channels:0, dy=j+1<height?channels*width:0
  for(let c=0;c<3;c++) {
    out[c]=(1-v)*((1-u)*data[p+c]+u*data[p+c+dx])+v*((1-u)*data[p+c+dy]+u*data[p+c+dy+dx])
  }
}

const luma = rgb => .213*rgb[0]+.715*rgb[1]+.072*rgb[2]

// Quadratic response fitted to the two spatial bands in the simulator.
// Separate luma and chroma so a neutral backdrop stays neutral at any scale.
function material(a,b,c,e) {
  return 132.6+a*(28.1+43.1*a-70.4*b)+b*(108.2+12*b)
    +c*(60.1+169.1*a-156.4*b+80.9*c-165.5*e)
    +e*(208.4-160*a+87.3*b+78.4*e)
}

// Optional target dimensions bound writes without cropping the sampled scene.
// Returns a clipped, composited RGBA tile. A host can upload it to a texture
// or copy its scanlines directly. No Canvas dependency in the rendering path.
export function renderRegular(source,{x,y,width,height,pixelRatio:scale=1,shape='capsule',refraction=1,tint=null},target=source,readDestination=null) {
  if(![x,y,width,height,scale,refraction].every(Number.isFinite) || width<=0 || height<=0 ||
     (tint!==null && (tint.length!==3 || !Array.from(tint).every(v=>Number.isFinite(v)&&v>=0&&v<=1))) ||
     scale<=0 || refraction<0 || refraction>2 || !['plate','capsule','round'].includes(shape) ||
     !Number.isSafeInteger(target?.width) || !Number.isSafeInteger(target?.height) ||
     target.width<0 || target.height<0 ||
     !(source?.data instanceof Uint8ClampedArray || source?.data instanceof Uint8Array) ||
     !Number.isSafeInteger(source.width) || !Number.isSafeInteger(source.height) ||
     source.width<1 || source.height<1 || source.data?.length!==4*source.width*source.height)
    throw new RangeError('Invalid regular glass geometry or RGBA source')
  if(!Number.isFinite((Math.abs(x)+Math.abs(y)+width+height+100)*scale))
    throw new RangeError('Glass geometry exceeds the backing coordinate range')
  const cx=x+width/2,cy=y+height/2,r=Math.min(width,height)/2
  const a=shape==='round'?r:width/2,b=shape==='round'?r:height/2
  const radius=shape==='plate'?Math.min(17,r):r
  const left=Math.max(0,Math.floor((cx-a-10)*scale)),top=Math.max(0,Math.floor((cy-b-10)*scale))
  const right=Math.min(target.width,source.width,Math.ceil((cx+a+10)*scale))
  const bottom=Math.min(target.height,source.height,Math.ceil((cy+b+10)*scale))
  const w=right-left,h=bottom-top
  if(w<=0 || h<=0) return null
  // Clipping the write rectangle must not clip the refraction footprint.
  const reach = Math.ceil(43*scale*refraction)
  const fog=diffuse(source,scale,left,top,right+reach,bottom+reach)
  const tile=readDestination?.(left,top,w,h)
  const data=tile?.data ?? new Uint8ClampedArray(w*h*4)
  const sharp=[0,0,0],soft=[0,0,0],tap=[0,0,0]
  for(let j=top;j<bottom;j++) for(let i=left;i<right;i++) {
    const dx=(i+.5)/scale-cx,dy=(j+.5)/scale-cy
    const qx=Math.abs(dx)-a+radius,qy=Math.abs(dy)-b+radius
    const px=Math.max(qx,0),py=Math.max(qy,0),len=Math.sqrt(px*px+py*py)
    // A continuous corner leaves a circular arc before reaching the straight
    // edge. Blend the tangent over the last half-radius on either side.
    const tangent = shape === 'plate' ? Math.min(qx,qy)/radius
      : a===b ? -1 : (a>b ? qx : qy)/radius
    const shoulder=clamp(1-Math.abs(tangent-.15)/(tangent < .15 ? .74 : .35))
    const correction=radius*(.014*shoulder*shoulder*(3-2*shoulder)+.003*clamp(tangent*3))
    const d=radius-len-Math.min(0,Math.max(qx,qy))-correction
    const nx=Math.sign(dx)*(len?px/len:+(qx>qy))
    const ny=Math.sign(dy)*(len?py/len:+(qy>=qx))
    const coverage=clamp(d*scale+.5),depth=Math.max(0,d)
    const offset=4*(j*source.width+i), dest=4*((j-top)*w+i-left)
    if(coverage>0) {
      // Bend along the nearest boundary normal. A steep lip rolls into a
      // shallow shoulder, leaving the centre of larger plates undistorted.
      const bend=refraction*scale*Math.min(1,r/30)*(8*Math.exp(-depth/5.4)+35*clamp((.94-depth)*2.25))
      const u=i-nx*bend,v=j-ny*bend
      sample(source,4,u,v,sharp)
      const spread=.48*scale
      for(let k=0;k<4;k++) {
        sample(source,4,u+(k&1?spread:-spread),v+(k&2?spread:-spread),tap)
        for(let c=0;c<3;c++) sharp[c]+=.22*tap[c]
      }
      for(let c=0;c<3;c++) sharp[c]/=1.88
      sample(fog,3,(u+.5-fog.x0)/fog.step-.5,(v+.5-fog.y0)/fog.step-.5,soft)
      const local=luma(sharp)/255,wide=luma(soft)
      const lip=clamp(1-depth/1.16)*(.15+.85*Math.abs(ny))
      const glint=lip*(32-12*wide)+9*Math.exp(-depth/2.5)-2.15*Math.exp(-(((depth-10)/6.9)**2))
      for(let c=0;c<3;c++) {
        const body=material(local,wide,sharp[c]/255-local,soft[c]-wide)
        const value=body*(tint?.[c] ?? 1)+glint
        data[dest+c]=coverage*clamp(value,255)+(1-coverage)*source.data[offset+c]
      }
    } else {
      const contact=clamp(1.28+d*1.34),shadow=.013*clamp(.5+ny)*clamp(1+d/9)
      for(let c=0;c<3;c++) {
        const base=tile ? data[dest+c] : source.data[offset+c]
        data[dest+c]=base*(1-shadow)-contact*(5+.077*base+11*Math.sin(Math.PI*base/255))
      }
    }
    if(!tile || coverage>0) data[dest+3]=source.data[offset+3]
  }
  return {x:left,y:top,width:w,height:h,data,tile}
}
