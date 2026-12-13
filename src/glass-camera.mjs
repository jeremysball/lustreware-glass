// Normalized coordinates, origin at top left. The world stays fixed as
// the pointer centroid moves. Never allocate a zoom-sized backing store.
const clamp=(x,hi)=>Math.min(hi,Math.max(0,x))
export function glassCamera(max=12){
  let zoom=1,left=0,top=0
  const point=(x,y)=>[left+x/zoom,top+y/zoom]
  function focus(next,from,to=from){
    if(![next,...from,...to].every(Number.isFinite))return
    const [x,y]=point(...from)
    zoom=Math.min(max,Math.max(1,next))
    if(zoom<1.001)zoom=1
    left=clamp(x-to[0]/zoom,1-1/zoom)
    top=clamp(y-to[1]/zoom,1-1/zoom)
  }
  return {
    get zoom(){return zoom},
    get left(){return left},
    get top(){return top},
    point,focus,
    reset(){zoom=1;left=top=0},
    apply(g){
      g.setTransform(zoom,0,0,zoom,-left*zoom*g.canvas.width,-top*zoom*g.canvas.height)
    },
  }
}
