// Weights produced by tools/train-detail.py. A 3→6→1 ReLU network predicts
// the missing midpoint detail. Apply it in both polarities, sharing weights.
const weights = [
  [.8297894,-.0995803,.8995907,.5778198],
  [.8195641,.4988713,-.4811986,.2357792],
  [-.2943742,-.4030638,1.6212482,-.157983],
  [.1997037,.6712829,-.203617,.3652463],
  [.084989,.9797975,-1.0974895,-.7677798],
  [-.7684321,.1665648,.7614547,.7312782],
]
let table
function compile() {
  // The bias-free network scales linearly with contrast. Tabulate the
  // largest feature at 1, so inference reduces to one lookup per axis.
  const lut = new Float32Array(33 ** 3)
  for (let i = 0; i < lut.length; i++) {
    const k = Math.floor(i / 1089), m = Math.floor(i / 33) % 33, n = i % 33
    if (Math.max(k, m, n) !== 32) continue
    let sum = 0
    for (const [a,b,c,d] of weights) {
      const base = m*b + n*c
      sum += d * (Math.max(0,base+k*a) - Math.max(0,base-k*a))
    }
    lut[i] = sum / 32
  }
  return lut
}

export function midpoint(a,b,c,d) {
  const l = b-a, r = d-c, k = l-r
  if (!k) return 0
  const m = Math.abs(c-b), n = Math.abs(l+r)
  const scale = Math.max(Math.abs(k), m, n)
  const q = 32 / scale
  const index = Math.round(Math.abs(k)*q)*1089 + Math.round(m*q)*33 + Math.round(n*q)
  const delta = (table ??= compile())[index]*scale
  // Bound highlights to avoid a bright outline at high contrast steps.
  const limit = .16 * scale
  return Math.sign(k)*Math.max(-limit, Math.min(limit,delta))
}

export function detail(src, p, row, x, y) {
  const h0 = midpoint(src[p-4],src[p],src[p+4],src[p+8])
  const h1 = midpoint(src[p+row-4],src[p+row],src[p+row+4],src[p+row+8])
  const v0 = midpoint(src[p-row],src[p],src[p+row],src[p+2*row])
  const v1 = midpoint(src[p-row+4],src[p+4],src[p+row+4],src[p+2*row+4])
  return 4*(x*(1-x)*(h0+y*(h1-h0)) + y*(1-y)*(v0+x*(v1-v0)))
}
