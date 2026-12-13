// Make a separate, opt-in page alongside an existing WebLLM Pages build.
// node examples/compare-press.mjs <built index.html> <new send.html>
import {readFile,writeFile} from 'node:fs/promises'
const [, ,src,dest]=process.argv
const index=await readFile(src,'utf8')
if(!index.includes('<lw-press>')||!index.includes('</body>'))
  throw new Error('This build needs the Cold Press composer.')
const code=await readFile(new URL('press-studies.mjs',import.meta.url),'utf8')
const picker=`
<style>
  #send-cuts{display:flex;align-items:center;gap:.5rem;
    margin:1rem 0 .5rem;justify-content:space-between;max-width:23rem}
  #send-cuts button{display:block;min-height:44px;padding:0 .2rem;
    font:400 .9375rem var(--reading,sans-serif);color:var(--muted);
    background:transparent;border:0;text-decoration:none}
  #send-cuts button:is([aria-pressed=true],:hover){color:var(--text)}
  #send-cuts button[aria-pressed=true]{font-weight:700;
    text-decoration:underline;text-underline-offset:.45em;text-decoration-thickness:2px}
  #send-cuts button:focus-visible{outline:2px solid currentColor}
</style>
<script type="module">
${code}
await customElements.whenDefined('lw-press')
const press=document.querySelector('#chat-form lw-press')
const bar=document.createElement('div')
bar.setAttribute('role','group')
bar.setAttribute('aria-label','Compare Send controls')
bar.id='send-cuts'
const variants=['Vista','Proof','Strike','Return']
const read=()=>new URL(location.href).searchParams.get('cut')||'strike'
function choose(name){
  if(!variants.some(v=>v.toLowerCase()===name))name='strike'
  studyPress(press,name)
  for(const btn of bar.children)btn.setAttribute('aria-pressed',String(btn.value===name))
}
for(const label of variants){
  const btn=document.createElement('button')
  btn.type='button'
  btn.textContent=label
  btn.value=label.toLowerCase()
  btn.addEventListener('click',()=>{
    const url=new URL(location.href)
    url.searchParams.set('cut',btn.value)
    history.replaceState(history.state,'',url)
    choose(btn.value)
  })
  bar.append(btn)
}
choose(read())
document.querySelector('#chat-form').after(bar)
</script>
`
await writeFile(dest,index.replace('</body>',()=>picker+'</body>'),{flag:'wx'})
