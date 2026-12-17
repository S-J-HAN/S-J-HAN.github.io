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

export function camera(width, eyeHeight, lens, skyline=horizon) {
  const narrow = clamp((1280 - width) / 830)
  const height = eyeHeight ?? 4.36 + 1.4 * narrow
  const focal = lens ?? 1000 - 310 * narrow
  const project = ([x,y,z]) => [width/2 + focal*x/z, skyline + focal*(height-y)/z]
  const ground = (u, v) => {
    const z = focal * height / (v - skyline)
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
  return {...ribbon(bends,half),hairpin:true}
}

export function ribbon(bends,half) {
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
  function sample(s, offset=0) {
    const {a,b,t}=segment(points,s)
    const dir=unit(between(a.dir,b.dir,t))
    const position=between(a.position,b.position,t)
    position[0]-=dir[2]*offset
    position[2]+=dir[0]*offset
    return {s,offset,position,dir}
  }

  // A point on the asphalt has two coordinates: distance along the
  // trail and signed distance across it. Use the same normals as the paint.
  function locate([x,,z]) {
    let nearest, best=Infinity
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i]
      const dx=x-a.position[0], dz=z-a.position[2]
      const u=b.position[0]-a.position[0], v=b.position[2]-a.position[2]
      const t=clamp((dx*u+dz*v)/(u*u+v*v))
      const d=(dx-t*u)**2+(dz-t*v)**2
      if (d>=best) continue
      best=d
      nearest=i
    }
    // Interpolate between the two cross sections to avoid snapping
    // the pointer to individual vertices on the bend.
    const a=points[nearest-1], b=points[nearest]
    const along=p=>(x-p.position[0])*p.dir[0]+(z-p.position[2])*p.dir[2]
    const u=along(a), v=along(b)
    const s=mix(a.length,b.length,u===v ? 0 : clamp(u/(u-v)))
    const {position,dir}=sample(s)
    const offset=(z-position[2])*dir[0]-(x-position[0])*dir[2]
    return sample(s,clamp(offset,-half,half))
  }
  return {points, half, length, sample, locate}
}

function segment(points,distance) {
  let lo=0, hi=points.length-1
  while(hi-lo>1) {
    const mid=(lo+hi)>>1
    if (points[mid].length<distance) lo=mid
    else hi=mid
  }
  const a=points[lo], b=points[hi]
  return {a,b,t:clamp((distance-a.length)/(b.length-a.length || 1))}
}

// Measure the selected route in metres, including sideways travel. This
// keeps the feet planted even when crossing the road at the same station.
export function route(path,from,to) {
  const span=Math.abs(to.s-from.s)
  const count=Math.max(1,Math.ceil(Math.hypot(span,to.offset-from.offset)/.08))
  const points=[]
  let length=0
  for(let i=0;i<=count;i++) {
    const t=i/count
    // Ease in from the shoulders on long walks through the hairpin.
    const weight=path.hairpin ? Math.min(1,Math.min(t,1-t)*span/3)*clamp((span-3)/4) : 0
    const offset=mix(from.offset,to.offset,t)*(1-weight)
    const p=path.sample(mix(from.s,to.s,t),offset)
    if(i) length+=Math.hypot(...add(p.position,scale(points[i-1].position,-1)))
    points.push({...p,length})
  }
  for(let i=0;i<=count;i++) {
    const a=points[Math.max(0,i-1)], b=points[Math.min(count,i+1)]
    points[i].dir=unit(add(b.position,scale(a.position,-1)))
  }
  function sample(distance) {
    const {a,b,t}=segment(points,distance)
    return {s:mix(a.s,b.s,t), offset:mix(a.offset,b.offset,t),
      position:between(a.position,b.position,t),dir:unit(between(a.dir,b.dir,t))}
  }
  return {length,sample}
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
