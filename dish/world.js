// Metres, with +z pointing into the landscape. Use a 1000-unit-high film
// plane so brush widths and hit targets are independent of device pixels.
export const H = 1000
export const horizon = 332
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export const mix = (a, b, t) => a + t * (b - a)
export const between = (a, b, t) => a.map((x, i) => mix(x, b[i], t))
export const add = (a, b) => a.map((x, i) => x + b[i])
export const scale = (a, k) => a.map(x => x * k)
export const unit = a => scale(a, 1 / Math.hypot(...a))
export const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a]

export function random(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

export function camera(width) {
  const narrow = clamp((1280 - width) / 830)
  const height = 4.36 + 1.4 * narrow
  const focal = 1000 - 310 * narrow
  const project = ([x,y,z]) => [width/2 + focal*x/z, horizon + focal*(height-y)/z]
  const ground = (u, v) => {
    const z = focal * height / (v - horizon)
    return [(u - width/2) * z / focal, 0, z]
  }
  return { width, narrow, height, focal, project, ground }
}

// Define the bends on the film plane for art direction, then lay the
// ribbon out at constant width in the world, with a centreline in metres.
export function trail(camera) {
  const {width, narrow, ground} = camera
  const half = 1.42 - .42 * narrow
  const at = (x, y) => ground(x * width, y)
  const bends = [
    [at(1.34, 1240), at(.83, 860), at(.19 + narrow*.09, 775), at(.19 + narrow*.09, 668)],
    [at(.19 + narrow*.09, 668), at(.19 + narrow*.09, 574), at(.88, 558), at(1.21, 464)]
  ]
  const points = []
  let length = 0
  for (const [a,b,c,d] of bends) {
    for (let i = points.length ? 1 : 0; i <= 240; ++i) {
      const t = i/240
      const l = between(a,b,t), m = between(b,c,t), r = between(c,d,t)
      const p = between(l,m,t), q = between(m,r,t)
      const position = between(p,q,t)
      const dir = unit(add(q,scale(p,-1)))
      const normal = [-dir[2], 0, dir[0]]
      if (points.length) length += Math.hypot(...add(position, scale(points.at(-1).position,-1)))
      points.push({position, dir, normal, length})
    }
  }
  function sample(s) {
    let i = 1
    while (i < points.length - 1 && s > points[i].length) ++i
    const a = points[i-1], b = points[i]
    const t = clamp((s - a.length) / (b.length - a.length))
    return {position: between(a.position,b.position,t), dir: between(a.dir,b.dir,t)}
  }
  return {points, half, length, sample}
}

export function polygon(g, color, points) {
  g.fillStyle = color
  g.beginPath()
  for (const [x,y] of points) g.lineTo(x,y)
  g.closePath()
  g.fill()
}

export function line(g, color, weight, ...points) {
  g.strokeStyle = color
  g.lineWidth = weight
  g.beginPath()
  for (const [x,y] of points) g.lineTo(x,y)
  g.stroke()
}

export function oval(g, color, x, y, rx, ry, tilt = 0) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x,y,rx,ry,tilt,0,Math.PI*2)
  g.fill()
}
