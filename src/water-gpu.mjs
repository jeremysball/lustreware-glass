import * as kernel from './water-kernels.mjs'
import {seed, dimensions} from './water-state.mjs'

// The water, flow and pigment live on separate grids. Only velocity is
// pressure projected. A drop can raise a wave without injecting new dye.
const common=`
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D field;
uniform vec2 size,point,motion;
uniform float time,dt,impact;
vec2 offset(vec2 p){return (vUv-p)*size;}
float bell(vec2 p,float k){return exp(-dot(p,p)*k);}
`
const force=common+`
void main(){
  vec2 v=texture2D(field,vUv).xy;
  vec2 d=offset(point);
  vec2 a=offset(vec2(.29,.59)),b=offset(vec2(.71,.59));
  vec2 j=vec2(.74+.34*sin(time*2.),-.89);
  vec2 flow=j*bell(a,145.)+vec2(-j.x,.79)*bell(b,145.);
  float vorticity=bell(a,17.)-bell(b,17.);
  vec2 swirl=offset(vec2(.5,.59));
  flow+=vec2(-swirl.y,swirl.x)*vorticity*2.4;
  v+=flow*dt*145.+motion*bell(d,64.)*260.;
  gl_FragColor=vec4(clamp(v,vec2(-180.),vec2(180.)),0.,1.);
}`
const dye=common+`
void main(){
  vec2 c=texture2D(field,vUv).rg;
  vec2 a=offset(vec2(.29,.59)),b=offset(vec2(.71,.59));
  c+=dt*2.3*vec2(bell(a,740.),bell(b,740.));
  float jet=bell(offset(point),650.)*(impact*.24+length(motion)*2.2);
  c+=jet*vec2(1.-point.x,point.x);
  gl_FragColor=vec4(min(c,vec2(1.5)),0.,1.);
}`
const disturb=common+`
void main(){
  vec2 w=texture2D(field,vUv).rg;
  vec2 d=offset(point);
  float r=length(d);
  w.x+=impact*.058*bell(d,430.);
  w.x+=dot(d,motion)*3.5*exp(-155.*(r-.125)*(r-.125));
  w.x+=dt*.055*(bell(offset(vec2(.27,.61)),790.)*sin(time*6.)+
    bell(offset(vec2(.73,.55)),1150.)*sin(time*4.8));
  gl_FragColor=vec4(w,0.,1.);
}`
const shade=common+`
uniform sampler2D pigment;
uniform vec2 origin;
uniform float span;
uniform vec2 delta;
uniform vec3 red,blue;
uniform float radius,bend,shine,bloom;
void main(){
  vec2 view=origin+vUv*span;
  vec2 d=(view-point)*size;
  float dist=length(d);
  float r=dist/max(.0001,radius);
  float mask=1.-smoothstep(.96,1.,r);
  vec2 uv=view-d/size*(.22+.28*pow(min(r,1.),6.))*mask*bend;
  vec2 dx=vec2(delta.x,0.),dy=vec2(0.,delta.y);
  float left=texture2D(field,uv-dx).x,right=texture2D(field,uv+dx).x;
  float top=texture2D(field,uv+dy).x,bottom=texture2D(field,uv-dy).x;
  vec2 slope=vec2(right-left,top-bottom)*.5/(size*delta);
  vec3 normal=normalize(vec3(-slope,1.));
  vec3 ray=refract(vec3(0.,0.,-1.),normal,1./1.333);
  vec2 floorUV=uv+ray.xy*.195/size;
  // Area compression of the projected rays concentrates the light.
  vec2 u=dFdx(floorUV),v=dFdy(floorUV);
  float area=abs(u.x*v.y-u.y*v.x);
  float focus=clamp(abs(dFdx(view.x)*dFdy(view.y))/max(1.e-10,area),.32,4.);
  vec2 c=texture2D(pigment,floorUV).rg;
  vec2 fringe=fwidth(c)*6.;
  vec2 optical=(1.-exp(-c*2.1))*(.74+.26*cos(22.*c))+.38*min(fringe,vec2(.6));
  if(span<.667){
    // Pigment is the phase coordinate, so these finer bands move with
    // the currents. Drop frequencies too dense for the output pixel.
    vec2 peak=.5+.5*cos(96.*c+.87*sin(39.*c));
    vec2 aa=1.-smoothstep(vec2(.045),vec2(.19),fringe);
    vec2 sheen=.33*pow(peak,vec2(8.))-.042;
    optical+=sqrt(optical)*sheen*aa*clamp((1./span-1.5)*.25,0.,1.);
  }
  vec3 ink=red*optical.r+blue*optical.g;
  vec3 lamp=normalize(vec3(-.4,.32,1.));
  vec3 h=normalize(lamp+vec3(0.,0.,1.));
  float spec=pow(max(0.,dot(normal,h)),155.);
  // Two grazing strip lights reflected by the instantaneous wave normal.
  vec3 env=reflect(vec3(0.,0.,-1.),normal);
  float a=dot(env.xy,vec2(.72,.694));
  float strips=exp(-2100.*(a-.145)*(a-.145))+.6*exp(-3200.*(a+.19)*(a+.19));
  float fresnel=.0204+.9796*pow(1.-normal.z,5.);
  float glint=spec*(fresnel*31.+.24)*shine;
  vec2 q=(view-vec2(.5,.59))*size;
  float fade=exp(-.94*q.x*q.x-3.7*q.y*q.y);
  vec3 rgb=ink*(.86+.44*focus+.23*bloom)+
     vec3(.63,.87,1.)*(glint+.68*shine*strips+.19*max(0.,focus-1.)*shine);
  rgb+=.13*bloom*(red*bell(q+vec2(.22,0.),14.)+blue*bell(q-vec2(.22,0.),14.));
  gl_FragColor=vec4(rgb*fade+vec3(.001,.002,.012),1.);
}`

function program(gl,vertex,fragment){
  function compile(type,code){
    const shader=gl.createShader(type)
    const vertexStage=type===gl.VERTEX_SHADER
    const prefix='#version 300 es\n'+(vertexStage?'':'out highp vec4 frag;\n')
    gl.shaderSource(shader,prefix+code.replaceAll('attribute ','in ')
      .replaceAll('varying ',vertexStage?'out ':'in ')
      .replaceAll('texture2D(','texture(').replaceAll('gl_FragColor','frag'))
    gl.compileShader(shader)
    return shader
  }
  const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment)
  const id=gl.createProgram()
  gl.attachShader(id,vs);gl.attachShader(id,fs)
  gl.bindAttribLocation(id,0,'aPosition')
  gl.linkProgram(id)
  gl.deleteShader(vs);gl.deleteShader(fs)
  if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
    const message=gl.getShaderInfoLog(fs)||gl.getProgramInfoLog(id)
    gl.deleteProgram(id)
    throw Error(message)
  }
  const args=[]
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
    const {name,type}=gl.getActiveUniform(id,i)
    args.push({name,type,loc:gl.getUniformLocation(id,name)})
  }
  return {id,args}
}

export function gpuTank(canvas,w,h,forceGPU=false){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,
    stencil:false,failIfMajorPerformanceCaveat:!forceGPU})
  if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))return null
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  if(!forceGPU&&debug&&/swiftshader|llvmpipe|software/i.test(
    gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))return null
  const [W,H]=dimensions(w,h,144,320)
  const [D,E]=dimensions(w,h,480,1024)
  const [A,B]=dimensions(w,h,600,1280)
  canvas.width=A;canvas.height=B
  const texelSize=[1/W,1/H]
  const size=[w/Math.min(w,h),h/Math.min(w,h)]
  const programs={},targets=[]
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  function dispose(){
    for(const {id} of Object.values(programs))gl.deleteProgram(id)
    for(const {fbo,texture} of targets){
      gl.deleteFramebuffer(fbo)
      gl.deleteTexture(texture)
    }
    gl.deleteBuffer(buffer)
  }
  function target(width=W,height=H,single=false){
    const fbo=gl.createFramebuffer(),texture=gl.createTexture()
    const result={width,height,fbo,texture}
    targets.push(result)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,param,single?gl.NEAREST:gl.LINEAR)
    for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
    gl.texStorage2D(gl.TEXTURE_2D,1,single?gl.R16F:gl.RG16F,width,height)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
      throw Error('Half-float surface unavailable')
    return result
  }
  function pair(width,height,single){
    let read=target(width,height,single),write=target(width,height,single)
    return {get read(){return read},get write(){return write},
      swap(){const prev=read;read=write;write=prev}}
  }
  const screen={width:A,height:B,fbo:null}
  function run(key,target,values){
    const {id,args}=programs[key]
    const out=target.write??target
    gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo)
    gl.viewport(0,0,out.width,out.height)
    gl.useProgram(id)
    let unit=0
    for(const {name,type,loc} of args){
      const value=name==='texelSize'?texelSize:values[name]
      if(type===gl.SAMPLER_2D){
        gl.activeTexture(gl.TEXTURE0+unit)
        gl.bindTexture(gl.TEXTURE_2D,(value.read??value).texture)
        gl.uniform1i(loc,unit++)
      }else if(type===gl.FLOAT)gl.uniform1f(loc,value)
      else if(type===gl.FLOAT_VEC2)gl.uniform2fv(loc,value)
      else gl.uniform3fv(loc,value)
    }
    gl.drawArrays(gl.TRIANGLES,0,3)
    target.swap?.()
  }
  try{
    for(const [key,shader] of Object.entries({...kernel,force,dye,disturb,shade})){
      if(key!=='baseVertexShader')programs[key]=program(gl,kernel.baseVertexShader,shader)
    }
    const velocity=pair(W,H),water=pair(W,H),ink=pair(D,E)
    const curl=target(W,H,true),div=target(W,H,true),pressure=pair(W,H,true)
    for(const [field,name] of [[velocity,'flow'],[water,'wave'],[ink,'ink']]){
      const {width,height,texture}=field.read
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RG,gl.FLOAT,
        seed(width,height,name))
    }
    const flow={texelSize,uVelocity:velocity}
    const jacobi={texelSize,uPressure:pressure,uDivergence:div}
    let carry=0
    return {canvas,dispose,mode:'webgl2',draw(o){
      const {dt,impact}=o
      const arg={...o,texelSize,size,delta:texelSize}
      if(dt>0||impact){
        run('force',velocity,{...arg,field:velocity})
        run('curlShader',curl,flow)
        run('vorticityShader',velocity,{...flow,uCurl:curl,curl:11,dt})
        run('divergenceShader',div,flow)
        run('clearShader',pressure,{uTexture:pressure,value:.78})
        for(let i=0;i<12;i++)run('pressureShader',pressure,jacobi)
        run('gradientSubtractShader',velocity,{...flow,uPressure:pressure})
        run('advectionShader',velocity,{...flow,uSource:velocity,dt,dissipation:.53})
        run('advectionShader',ink,{...flow,uSource:ink,dt,dissipation:.095})
        run('dye',ink,{...arg,field:ink})
        run('disturb',water,{...arg,field:water})
        carry+=dt*60
        while(carry>=1){
          run('waveShader',water,{delta:texelSize,uWater:water})
          carry--
        }
      }
      const span=1/(o.camera?.zoom||1)
      const origin=o.camera?[o.camera.left,1-o.camera.top-span]:[0,0]
      run('shade',screen,{...arg,field:water,pigment:ink,origin,span})
    }}
  }catch(error){dispose();throw error}
}
