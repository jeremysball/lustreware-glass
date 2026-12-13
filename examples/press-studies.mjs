// Opt-in studies for Cold Press. Keep native submit, stop, focus and hit tests.
// Install after lw-press upgrades. The default element remains untouched.
const shapes = {
  proof: 'M-11 -1L0 -12 11 -1 8 2 2 -4V11H-2V-4L-8 2Z',
  strike: 'M-10 7L4 -7H-7V-10H10V7H7V-4L-7 10Z',
  return: 'M-11 2L-2 -7 1 -4 -4 0H7V-10H11V4H-4L1 9 -2 12Z'
}

const common = `
  :host([flow]) .key::before{display:none}
  .mark{stroke:none;fill:var(--ink);filter:none}
  .stop{rx:0;ry:0}
  .key svg{overflow:visible}
  .channel {opacity:0;transition:opacity .42s ease-out}
  :host(:focus-within) .channel{opacity:.42}
  :host([busy]) .channel,:host([data-state=pressure]) .channel,
  :host([data-state=waiting]) .channel,:host([data-state=streaming]) .channel{
    opacity:1;transition-duration:.09s
  }
  .stress{display:none}
  .echo{fill:none;stroke:var(--fire);stroke-linejoin:miter;
    opacity:0;transform-box:fill-box;transform-origin:center;transition:opacity .3s,transform .34s}
  .echo.far{stroke:var(--press-cool)}
  .loaded .echo,:host([data-state=pressure]) .echo{transition-duration:.09s}
  .loaded .near,:host([data-state=pressure]) .near{transform:scale(1.42);opacity:.95}
  .loaded .far,:host([data-state=pressure]) .far{transform:scale(1.8);opacity:.58}
  :host([busy]) .echo{display:none}
  :host([still]) .echo{transition:none}
  @media(prefers-reduced-motion:reduce){.echo{transition:none}}
  @media(forced-colors:active){.echo{display:none}}
  .key:after{content:'';position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(45deg,var(--press-cool),var(--fire));
    opacity:0;transform:scale(.9);transition:transform 420ms ease-out,opacity 380ms}
  .key.loaded:after,:host([data-state=pressure]) .key:after{
    opacity:.88;transform:scale(1.24);transition-duration:95ms
  }
  .key svg{z-index:1}
  :host(:not([busy])) .key:after{display:none}
  :host(:focus-within) .rim {box-shadow:none}
  @media(prefers-reduced-motion:reduce){.key:after,.channel{transition:none}}
  :host([still]) .key:after,:host([still]) .channel{transition:none}
  @media(forced-colors:active){
    .mark,.stop{fill:ButtonText;stroke:none}
    .key:after{display:none}
  }
`
const styles={
proof:`
  .rim{padding:0;background:var(--base);border-radius:29px}
  .rim:before{background:
    radial-gradient(ellipse 38% 3px at 27% 0%,#dadbdf47,transparent),
    radial-gradient(ellipse 46% 4px at 64% 100%,#c9d5ff25,transparent),
    color-mix(in srgb,var(--ink) 5%,var(--base));
    box-shadow:inset 0 1px 0 #9992,inset 0 -1px 0 #9992}
  :host([busy]) .key:after{clip-path:inset(28%)}
  :host(:focus-within) .rim:before{box-shadow:inset 0 0 0 1px #9998}
`,
strike:`
  .rim,.rim:before,.channel{border-radius:0;box-shadow:none}
  .rim{padding:0;background:none}
  .rim:before{background:linear-gradient(108deg,transparent,
    color-mix(in srgb,var(--ink) 6%,var(--base)) 85%,transparent 100%),
    color-mix(in srgb,var(--ink) 4%,var(--base))}
  ::slotted(button){border-radius:0!important}
  ::slotted(textarea){padding-left:16px!important}
  .channel{margin:0;opacity:.48;
    mask-image:linear-gradient(to top,#000 0%,#000 6%,transparent 31%)}
  .rim:before{box-shadow:inset 0 1px 0 #9991}
  .rim:after{content:"";height:1px;position:absolute;inset:0 0 auto;
    background:linear-gradient(90deg,transparent,#aaa6 21%,transparent 53%)}
  .rim{position:relative}
  :host([busy]) .key:after{clip-path:inset(28%)}
  :host(:focus-within) .rim:before{box-shadow:inset 0 -1px #9999}
`,
return:`
  .rim,.rim:before,.channel{border-radius:2px;box-shadow:none}
  .rim{padding:0;background:color-mix(in srgb,var(--ink) 5%,var(--base))}
  .rim:before{background:none}
  ::slotted(textarea){padding-left:16px!important}
  ::slotted(button){border-radius:0!important}
  :host([flow]) .key::before{
    display:block;inset:7px;border-radius:1px;background:var(--ink);
    box-shadow:none
  }
  :host([busy][flow]) .key::before{inset:7px}
  .key:after{clip-path:inset(12%);z-index:-1}
  .key{isolation:isolate}
  .echo{display:none}
  :host([flow]) .key.loaded::before,:host([data-state=pressure][flow]) .key::before{
    box-shadow:0 2px var(--press-cool),0 -2px var(--fire)
  }
  .mark,.stop{fill:var(--base)}
  .channel{margin:0;mask-image:linear-gradient(to top,#000,transparent 26%)}
  :host(:focus-within) .rim:before{box-shadow:inset 0 -1px #9999}
  @media(forced-colors:active){:host([flow]) .key::before{display:none}
    .mark,.stop{fill:ButtonText}}
`
}

export function studyPress(press, name){
  const root=press.shadowRoot
  const mark=root.querySelector('.mark')
  mark.dataset.original??=mark.getAttribute('d')
  root.querySelectorAll('.echo').forEach(node=>node.remove())
  let style=root.querySelector('style[data-cut]')
  if(!Object.hasOwn(shapes,name)){
    mark.setAttribute('d',mark.dataset.original)
    style?.remove()
    return
  }
  mark.setAttribute('d',shapes[name])
  for(const size of ['near','far']){
    const echo=mark.cloneNode(false)
    echo.setAttribute('class','echo '+size)
    echo.setAttribute('stroke-width',size==='near'?'.85':'.5')
    mark.before(echo)
  }
  if(!style){
    style=document.createElement('style')
    root.append(style)
  }
  style.dataset.cut=name
  style.textContent=common+styles[name]
}
