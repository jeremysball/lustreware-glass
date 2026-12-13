// Usage: node profile.mjs /path/to/afterlight/dist [record|bench|trace]
// Run with playwright-core, Chromium and (for recording) ffmpeg installed.
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
import {spawnSync} from 'node:child_process'
const [root,mode='bench']=process.argv.slice(2)
const dir=resolve(root)
const water=!!process.env.INK_TANK
if(water&&mode==='bench')throw Error('Ink Tank needs trace or record')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const pct=(list,p)=>Number([...list].sort((a,b)=>a-b)[Math.floor(list.length*p)]?.toFixed(2))
const stats=list=>[pct(list,.5),pct(list,.95),list.length]
const pressUrl=process.env.CHAT_URL
try{
for(const kind of pressUrl?['chat']:water?['ink-tank']:['suspension','shutter-pearls','cold-press']){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:mode==='record'?1:2,serviceWorkers:'block'})
  page.on('pageerror',e=>console.error(e.message))
  if(!pressUrl)await page.route('http://localhost/**',async r=>{
    const path=resolve(dir,'.'+new URL(r.request().url()).pathname)
    if(!path.startsWith(dir+sep))return r.abort()
    await r.fulfill({path,contentType:path.endsWith('.mjs')?'text/javascript':undefined})
  })
  await page.goto(pressUrl||'http://localhost/index.html#'+kind)
  await page.evaluate(()=>document.fonts.ready)
  if(water&&['4','12'].includes(process.env.INK_ZOOM)){
    await wait(800)
    await page.evaluate(zoom=>{
      const b=document.querySelector('#magnify')
      b.click()
      b.click()
      if(zoom==='12'){b.click();b.click()}
      if(b.textContent!==zoom+'×')throw Error('Unexpected zoom setting')
    },process.env.INK_ZOOM)
    await wait(1000)
  }else await wait(water?1400:900)
  if(mode==='bench'&&!pressUrl){
    const timings=await page.evaluate(async kind=>{
      const {drawFracture}=await import('./glass/fracture.mjs')
      const types={'shutter-pearls':'shutter','cold-press':'press'}
      const c=document.createElement('canvas')
      c.width=780;c.height=1688
      const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true})
      const samples=[]
      for(let i=-10;i<80;i++){
        const t=(i+10)/60
        const pose={anchor:.42,x:.5+.31*Math.sin(t*5),y:.4,pullX:.32*Math.sin(t*5),
          pullY:.08,pressure:.55+.45*Math.cos(t*5)}
        const start=performance.now()
        drawFracture(ctx,types[kind]||kind,t,pose,{})
        ctx.getImageData(390,675,1,1)
        if(i>=0)samples.push(performance.now()-start)
      }
      return samples
    },kind)
    console.log(kind,'draw ms median, p95, n',stats(timings))
    await page.close()
    continue
  }
  const cdp=await page.context().newCDPSession(page)
  const path='proof-'+kind
  const records=[]
  if(mode==='record'){
    cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
      cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
      records.push([metadata.timestamp,Buffer.from(data,'base64')])
    })
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:84})
  }
  const target=page.locator('lw-press button[type=submit]')
  if(pressUrl)await page.locator('#prompt').fill('Show me the tide')
  const isPress=kind==='cold-press'||kind==='chat'
  const box=isPress?await target.boundingBox():null
  const x=box?box.x+26:kind==='suspension'?170:193
  const y=box?box.y+26:kind==='suspension'?292:340
  await page.mouse.move(x,y)
  if(mode==='trace'){
    await cdp.send('Performance.enable')
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval',{interval:350})
    await cdp.send('Profiler.start')
    await page.evaluate(()=>{
      const samples=window.timing=[]
      function tick(t){samples.push(t);requestAnimationFrame(tick)}
      requestAnimationFrame(tick)
    })
  }
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const before=mode==='trace'?await metrics():{}
  await wait(250)
  if(water&&mode==='trace')await page.evaluate(()=>{
    // Count frames doing the actual main-canvas or live surface render.
    window.inkDraws=[]
    const surface=document.querySelector(".water canvas")
    const original=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      if(!surface&&this.canvas.id==='view'&&args[1]===0&&args[2]===0)
        window.inkDraws.push(performance.now())
      return original.apply(this,args)
    }
    const put=CanvasRenderingContext2D.prototype.putImageData
    CanvasRenderingContext2D.prototype.putImageData=function(...args){
      if(this.canvas===surface)window.inkDraws.push(performance.now())
      return put.apply(this,args)
    }
  })
  await page.mouse.down()
  if(isPress){
    await wait(610)
    if(pressUrl)await page.mouse.move(x-85,y)
  }else{
    const start=Date.now()
    for(let j=1;j<=55;j++){
      const a=j/55
      const u=kind==='suspension'?a:Math.sin(a*5.4)
      if(water)await page.mouse.move(x+108*u,y+88*Math.sin(a*7))
      else await page.mouse.move(x+130*u,y+(kind==='suspension'?72*a:40*Math.sin(a*4)))
      await wait(Math.max(0,start+1100*a-Date.now()))
    }
  }
  await page.mouse.up()
  if(water&&mode==='trace'){
    const stamps=await page.evaluate(()=>window.inkDraws)
    const gaps=stamps.slice(1).map((n,i)=>n-stamps[i])
    if(gaps.length)console.log('Software drag draw gaps (ms)',stats(gaps))
  }
  if(pressUrl){
    await page.getByRole('button',{name:'Tune glass'}).click()
    await page.getByText('Preview reply',{exact:true}).click()
  }
  await wait(water?1350:isPress?1790:940)
  if(mode==='record'){
    await cdp.send('Page.stopScreencast')
    const frames=[]
    let next=0
    for(let t=records[0][0];t<=records.at(-1)[0];t+=1/24){
      while(records[next+1]?.[0]<=t)next++
      frames.push(records[next][1])
    }
    const ff=spawnSync('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','pipe:0','-vf',pressUrl?'scale=320:-2':'crop=390:440:0:130,scale=288:-2','-c:v','libx264','-pix_fmt','yuv420p','-crf','26',path+'.mp4'],{input:Buffer.concat(frames)})
    if(ff.status)throw Error(String(ff.stderr))
    console.log(kind,records.length,frames.length)
  }else{
    const after=await metrics()
    const {profile}=await cdp.send('Profiler.stop')
    const stamps=await page.evaluate(()=>window.timing)
    const gaps=stamps.slice(1).map((n,i)=>n-stamps[i])
    const dur=(after.Timestamp-before.Timestamp)
    const cpu={}
    for(const key of ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount'])
      cpu[key]=Math.round((after[key]-before[key])*(key==='LayoutCount'?1:1000)/dur)
    await writeFile(kind+'.cpuprofile',JSON.stringify(profile))
    const hot=profile.nodes.sort((a,b)=>b.hitCount-a.hitCount).filter(n=>n.hitCount).slice(0,9).map(n=>[n.callFrame.functionName,n.hitCount])
    console.log(kind,JSON.stringify({raf:stats(gaps),cpu,hot}))
  }
  await page.close()
}
}finally{await browser.close()}
