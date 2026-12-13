// Pass one or more Afterlight dist directories in comparison order.
import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
for(const name of process.argv.slice(2)){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  await page.route('http://localhost/**',r=>r.fulfill({path:name+'/glass/cold-press.mjs',headers:{'access-control-allow-origin':'*'},contentType:'text/javascript'}))
  await page.setContent('<form><lw-press><textarea rows=1 slot=field></textarea><button>Send</button></lw-press></form>')
  await page.addScriptTag({type:'module',url:'http://localhost/element.mjs'})
  await page.evaluate(()=>customElements.whenDefined('lw-press'))
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const before=await metrics()
  const sizes=await page.evaluate(async ()=>{
    const f=document.querySelector('textarea')
    const heights=[f.offsetHeight]
    for(let i=0;i<120;i++){
      f.value+=' tide'
      f.dispatchEvent(new Event('input'))
      if(i%20===19)heights.push(f.offsetHeight)
    }
    f.value=''
    document.querySelector('lw-press').fit()
    heights.push(f.offsetHeight)
    return heights
  })
  const after=await metrics()
  console.log(name,sizes.join('/'),after.LayoutCount-before.LayoutCount,(after.LayoutDuration-before.LayoutDuration)*1000)
  await page.close()
}
await browser.close()
