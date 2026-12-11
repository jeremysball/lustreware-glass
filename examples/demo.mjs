import {drawGlassLens} from '../src/draw-glass-lens.mjs';
import {drawGlassLens as studyGlass} from './transport-density.mjs';

const $ = (id) => document.getElementById(id);
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
const scene=document.createElement('canvas'), s=scene.getContext('2d',{willReadFrequently:true});
const density=$('material'), contrast=$('contrast'), reduce=matchMedia('(prefers-reduced-transparency: reduce)');
const seek=$('seek'), shape=$('shape'), appearance=$('appearance');
let W=0,H=0,r=1,source=null;
const envelope=(u)=>.045+.68*Math.exp(-(((u-.39)/.12)**2))+.50*Math.exp(-(((u-.72)/.055)**2));
function redrawSource(){
 const paper=appearance.value==='light', solid=contrast.checked;
 document.body.classList.toggle('light',paper); document.body.classList.toggle('contrast',solid);
 const rect=canvas.getBoundingClientRect();
 W=rect.width; H=rect.height; r=Math.min(2,devicePixelRatio||1);
 if(W<1||H<1)return;
 canvas.width=scene.width=Math.round(W*r);canvas.height=scene.height=Math.round(H*r);
 s.setTransform(r,0,0,r,0,0);
 s.fillStyle=paper?'#e7dfd0':'#10151c';s.fillRect(0,0,W,H);
 s.strokeStyle=solid?(paper?'#80705d':'#b5aea2'):(paper?'#6a51383b':'#a8b7cd31');
 s.lineWidth=.66;s.beginPath();
 for(let i=12;i<W;i+=(W-24)/12){s.moveTo(i,0);s.lineTo(i,H);}
 for(let i=H/2%16;i<H;i+=16){s.moveTo(0,i);s.lineTo(W,i);}
 s.stroke();
 const n=Math.floor(W/3);
 for(let i=0;i<=n;i++){
  const u=i/n, y=H*.43*envelope(u)*(.5+.5*Math.abs(Math.sin(u*157)));
  const x=12+u*(W-24);
  s.strokeStyle=solid?(paper?'#2b1b0e':'#fff7e6'):i%4===0?(paper?'#994915':'#f7aa6f'):(paper?'#4e423894':'#afbfcc9e');
  s.lineWidth=1;s.beginPath();s.moveTo(x,H*.5-y);s.lineTo(x,H*.5+y);s.stroke();
 }
 source=s.getImageData(0,0,canvas.width,canvas.height);
 paint();
}
function paint(){
 if(!source)return;
 const paper=appearance.value==='light', time=Number(seek.value), x=12+time/12*(W-24);
 const solid=contrast.checked||reduce.matches||density.value==='solid';
 const dim=Math.min(108,H*.58), sizes={plate:[Math.min(160,W*.38),H*.69],capsule:[Math.min(68,W*.22),H*.69],round:[dim,dim]};
 const [width,height]=sizes[shape.value];
 const options={x:x-width/2,y:(H-height)/2,width,height,pixelRatio:r,shape:shape.value,edge:'smooth'};
 ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(scene,0,0);
 if(!solid){
   if(density.value==='stable')drawGlassLens(ctx,source,options);
   else studyGlass(ctx,source,{...options,face:density.value==='dense'?{amount:.6,body:paper?[225,218,204]:[28,33,42]}:null});
 }
 ctx.setTransform(r,0,0,r,0,0);ctx.strokeStyle=paper?'#73390f':'#ffc686';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,29);ctx.lineTo(x,H-10);ctx.stroke();
 $('time').value=time.toFixed(2)+' s';
 seek.setAttribute('aria-valuetext',time.toFixed(2)+' seconds');
 density.disabled=contrast.checked||reduce.matches;
}
seek.oninput=paint;shape.onchange=paint;density.onchange=paint;appearance.onchange=redrawSource;contrast.onchange=redrawSource;
reduce.addEventListener('change',paint);
new ResizeObserver(redrawSource).observe(canvas);
redrawSource();
