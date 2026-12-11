/**
 * Apply Astra's sampled lens over an existing Canvas 2D scene.
 * Geometry is in CSS pixels; source ImageData and destination share backing-pixel
 * alignment. This does not clear the canvas, change transforms, or draw UI.
 */
export function drawGlassLens(ctx,source,{x,y,width,height,pixelRatio=1,mode='refractive'}){
  if (![x,y,width,height,pixelRatio].every(Number.isFinite) || width<=0 || height<=0 || pixelRatio<=0)
    throw new RangeError('Lens geometry and pixel ratio must be finite with positive dimensions and scale');
  if (mode!=='refractive' && mode!=='solid') throw new RangeError('Unknown glass lens mode');
  const sw=source.width,sh=source.height,src=source.data;
  if (!Number.isSafeInteger(sw)||!Number.isSafeInteger(sh)||sw<1||sh<1||src?.length!==sw*sh*4)
    throw new RangeError('Expected non-empty RGBA ImageData');
  const solid=mode==='solid';
  const a=width/2,b=height/2,cx=x+a,cy=y+b,r=Math.min(17,a,b),ratio=pixelRatio;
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
    if(d<0)continue;
    const idx=4*(j*w+i),bevel=Math.exp(-d/7);
    const power=(1-Math.exp(-d/2.7))*(.18+.42*bevel);
    const u=Math.min(maxU,Math.max(0,(cx+x*(1-power))*ratio-.5));
    const v=Math.min(maxV,Math.max(0,(cy+y*(1-power))*ratio-.5));
    const px=Math.floor(u),py=Math.floor(v),fx=u-px,fy=v-py;
    const p=(py*sw+px)*4,sx=px+1<sw?4:0,sy=py+1<sh?stride:0;
    const nx=qx>0&&qy>0?Math.max(qx,0)/Math.hypot(qx,qy):+(qx>=qy);
    const ny=qx>0&&qy>0?Math.max(qy,0)/Math.hypot(qx,qy):+(qy>qx);
    const light=-.56*Math.sign(x)*nx-.85*Math.sign(y)*ny;
    const rim=Math.max(0,1-Math.abs(d-.72)/.9);
    for(let c=0;c<3;c++){
      const base=solid?(c===0?57:c===1?63:56):
        (1-fy)*(src[p+c]*(1-fx)+src[p+c+sx]*fx)+fy*(src[p+c+sy]*(1-fx)+src[p+c+sy+sx]*fx);
      tile.data[idx+c]=base+(solid?0:6+light*bevel*34)+rim*(58+light*118)+
        (solid?0:Math.exp(-((d-5)**2)/5)*(-light)*26);
    }
  }
  ctx.putImageData(tile,x0,y0);
  return true;
}
