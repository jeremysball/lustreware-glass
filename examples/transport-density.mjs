/**
 * Apply Astra's sampled lens over an existing Canvas 2D scene.
 * Geometry is in CSS pixels; source ImageData and destination share backing-pixel
 * alignment. This does not clear the canvas, change transforms, or draw UI.
 */
export function drawGlassLens(ctx,source,{x,y,width,height,pixelRatio=1,mode='refractive',shape='plate',edge='legacy',reflection=null,tint=null,face=null}){
  if (![x,y,width,height,pixelRatio].every(Number.isFinite) || width<=0 || height<=0 || pixelRatio<=0)
    throw new RangeError('Lens geometry and pixel ratio must be finite with positive dimensions and scale');
  if (mode!=='refractive' && mode!=='solid') throw new RangeError('Unknown glass lens mode');
  if (!['plate','capsule','round'].includes(shape)) throw new RangeError('Unknown glass lens shape');
  if (edge!=='legacy' && edge!=='smooth') throw new RangeError('Unknown glass lens edge');
  if (reflection && (reflection.length!==3 || !Array.from(reflection).every(c=>Number.isFinite(c)&&c>=0&&c<=255)))
    throw new RangeError('Reflection must be an RGB triple');
  const smooth=edge==='smooth';
  const sw=source.width,sh=source.height,src=source.data;
  if (!Number.isSafeInteger(sw)||!Number.isSafeInteger(sh)||sw<1||sh<1||src?.length!==sw*sh*4)
    throw new RangeError('Expected non-empty RGBA ImageData');
  const solid=mode==='solid';
  const cx=x+width/2,cy=y+height/2,ratio=pixelRatio;
  const radius=Math.min(width,height)/2;
  const a=shape==='round'?radius:width/2,b=shape==='round'?radius:height/2;
  const r=shape==='plate'?Math.min(17,a,b):radius;
  const left=Math.floor((cx-a-2)*ratio),top=Math.floor((cy-b-2)*ratio);
  const x0=Math.max(0,left),y0=Math.max(0,top);
  const w=Math.min(ctx.canvas.width,left+Math.ceil((2*a+4)*ratio))-x0;
  const h=Math.min(ctx.canvas.height,top+Math.ceil((2*b+4)*ratio))-y0;
  if(w<=0||h<=0)return false;
  const tile=ctx.getImageData(x0,y0,w,h);
  const stride=sw*4, maxU=Math.max(0,sw-1.001),maxV=Math.max(0,sh-1.001);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(x0+i+.5)/ratio-cx,y=(y0+j+.5)/ratio-cy;
    const qx=Math.abs(x)-a+r,qy=Math.abs(y)-b+r;
    const d=r-Math.hypot(Math.max(qx,0),Math.max(qy,0))-Math.min(Math.max(qx,qy),0);
    // Signed distance in CSS pixels; feather only the boundary pixel, not the content.
    const coverage=smooth?Math.max(0,Math.min(1,d*ratio+.5)):+(d>=0);
    if(!coverage)continue;
    const depth=Math.max(0,d),idx=4*(j*w+i),bevel=Math.exp(-depth/7);
    const power=(1-Math.exp(-depth/2.7))*(.18+.42*bevel);
    const u=Math.min(maxU,Math.max(0,(cx+x*(1-power))*ratio-.5));
    const v=Math.min(maxV,Math.max(0,(cy+y*(1-power))*ratio-.5));
    const px=Math.floor(u),py=Math.floor(v),fx=u-px,fy=v-py;
    const p=(py*sw+px)*4,sx=px+1<sw?4:0,sy=py+1<sh?stride:0;
    // The legacy normal picks a different face abruptly along the interior diagonal.
    // Smooth falloff uses an analytic normal and fades axis switching in the fillet.
    const mix=Math.max(0,Math.min(1,.5+(qx-qy)/5));
    const normalX=Math.max(qx,0),normalY=Math.max(qy,0),nlen=Math.hypot(normalX,normalY);
    const plane=smooth?Math.max(0,Math.min(1,nlen/4)):0;
    const legacyX=qx>0&&qy>0?Math.max(qx,0)/Math.hypot(qx,qy):+(qx>=qy);
    const legacyY=qx>0&&qy>0?Math.max(qy,0)/Math.hypot(qx,qy):+(qy>qx);
    const nx=smooth?mix*(1-plane)+(nlen?normalX/nlen:0)*plane:legacyX;
    const ny=smooth?(1-mix)*(1-plane)+(nlen?normalY/nlen:0)*plane:legacyY;
    const light=smooth?
      -.56*Math.max(-1,Math.min(1,x/3))*nx-.85*Math.max(-1,Math.min(1,y/3))*ny:
      -.56*Math.sign(x)*nx-.85*Math.sign(y)*ny;
    // Broader lobe reduces a single subpixel going highlight → black → highlight.
    const rim=smooth?Math.exp(-((depth-1.35)**2)/2.7):Math.max(0,1-Math.abs(d-.72)/.9);
    for(let c=0;c<3;c++){
      const base=solid?(c===0?57:c===1?63:56):
        (1-fy)*(src[p+c]*(1-fx)+src[p+c+sx]*fx)+fy*(src[p+c+sy]*(1-fx)+src[p+c+sy+sx]*fx);
      // Colored material absorbs a little more light in selected channels.
      // Untinted and solid callers retain the original arithmetic.
      const transmitted=tint&&!solid?base*(1-(1-tint[c])*Math.min(1,.42+depth/23)):base;
      // Neutral internal scattering, not a painted layer. Retain full transmission at the bevel.
      const through=face&&!solid?1-face.amount*Math.max(0,Math.min(1,(depth-2)/7)):1;
      const value=(through===1?transmitted:transmitted*through+face.body[c]*(1-through))+(solid?0:6+light*bevel*34)+rim*(smooth?35+light*79:58+light*118)+
        (solid?0:Math.exp(-((depth-5)**2)/5)*(-light)*26)+
        (reflection && !solid ? (reflection[c]-90)*Math.max(0,.35+light*.35)*rim*.46 : 0);
      tile.data[idx+c]=tile.data[idx+c]*(1-coverage)+value*coverage;
    }
  }
  ctx.putImageData(tile,x0,y0);
  return true;
}
