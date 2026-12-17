const corner = document.querySelector('#corner')
const sky = document.querySelector('#sky')
const paper = document.querySelector('#paper')
const curl = document.querySelector('#curl')
const restingCurve = curl.getAttribute('d')
const shade = document.querySelector('#back')
const pull = document.querySelector('#pull')
const walk = document.querySelector('#walk')
const back = document.querySelector('#walk-close')
const page = document.querySelector('.wrap')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let drag, scene, loading, frame
let rest, tip

// Measure left and down from the original corner. The perpendicular
// bisector between that corner and the pulled tip is the paper crease.
function fold(x, y) {
  tip = {x,y}
  const w = corner.clientWidth, h = corner.clientHeight
  const k = (x*x+y*y)/2
  const top = Math.min(w,k/x), right = Math.min(h,k/y)
  const left = Math.max(0,(k-w*x)/y), bottom = Math.max(0,(k-h*y)/x)
  sky.style.clipPath = `polygon(${w-top}px ${left}px, ${w-top}px 0, 100% 0, 100% ${right}px, ${w-bottom}px ${right}px)`

  // Reflect the exposed area into the paper's 100-unit SVG. Include
  // the extra corners when the crease runs off the left or bottom edge.
  const size = Math.max(x,y)
  corner.style.setProperty('--fold', size+'px')
  const shadow = 10/Math.hypot(x,y)
  paper.style.setProperty('--cast', `${-x*shadow}px ${y*shadow}px`)
  const point = (u,v) => [100-100*u/size,100*v/size]
  function reflect(u,v) {
    const t = 1-(u*x+v*y)/k
    return point(u+t*x,v+t*y)
  }
  const bend = Math.min(top,right,180)*.1
  const inset = bend*.4
  let path = `M${point(top,left)}`
  if (left>0) path += `L${reflect(w,0)}`
  path += `Q${reflect(top*.61,bend)} ${reflect(inset,inset)}`
  path += `Q${reflect(bend,right*.61)} ${reflect(0,right)}`
  if (bottom>0) path += `L${point(bottom,right)}`
  curl.setAttribute('d',path+'Z')
  const [gx,gy] = point(x,y)
  shade.setAttribute('x1',gx)
  shade.setAttribute('y1',gy)
}

// A reach of 1 means the tip or either end of the crease is halfway
// across the page. Past that point the fold slides without rotating.
function pullTo(x,y) {
  const w = corner.clientWidth, h = corner.clientHeight
  const reach = (u,v) => Math.max(2*u/w, 2*v/h, (u*u+v*v)/Math.min(w*u,h*v))
  const amount = reach(x,y)
  if (!drag.axis && amount >= 1) {
    // Find the crossing even when a fast swipe skips over the midpoint.
    const dx = x-tip.x, dy = y-tip.y
    let lo = 0, hi = 1
    for (let i=0; i<16; i++) {
      const t = (lo+hi)/2
      if (reach(tip.x+t*dx,tip.y+t*dy) < 1) lo = t
      else hi = t
    }
    drag.axis = {x:tip.x+hi*dx, y:tip.y+hi*dy}
  }
  if (!drag.axis) return fold(x,y)

  // Project the pull onto the frozen direction. On the way back, ease
  // sideways motion in again so an off-axis return doesn't snap.
  const {x:u,y:v} = drag.axis
  const scale = (x*u+y*v)/(u*u+v*v)
  const free = Math.min(1,Math.max(0,(1-amount)/.2))
  if (free === 1) drag.axis = null
  const blend = free*free*(3-2*free)
  fold(u*scale+(x-u*scale)*blend, v*scale+(y-v*scale)*blend)
}

// Carry on at the angle of release until the crease clears the far corner.
function fullyOpen() {
  const {x,y} = tip
  const scale = 2*(corner.clientWidth*x+corner.clientHeight*y)/(x*x+y*y)
  return {x:x*scale,y:y*scale}
}

function sweep(from, to, duration, done) {
  cancelAnimationFrame(frame)
  const start = performance.now()
  function move(now) {
    const t = reduced.matches ? 1 : Math.min(1, (now-start)/duration)
    const ease = t*t*(3-2*t)
    fold(from.x+(to.x-from.x)*ease, from.y+(to.y-from.y)*ease)
    if (t < 1) frame = requestAnimationFrame(move)
    else done()
  }
  frame = requestAnimationFrame(move)
}

function prepare() {
  if (!loading) {
    loading = import('./scene.js').then(module => module.createScene(walk)).then(result => {
      scene = result
      return scene
    }).catch(error => {
      console.error('The Dish could not load',error)
      loading = null
      close()
    })
  }
  return loading
}

function peek() {
  const lifted = paper.getBoundingClientRect().width
  const flap = paper.querySelector('svg')
  const {transform, filter} = getComputedStyle(flap)
  const {d} = getComputedStyle(curl)
  corner.classList.add('dragging')
  rest = paper.offsetWidth
  fold(lifted,lifted)
  // A grab can interrupt the hint mid-curl. Let the paper straighten
  // into the drag from its current shape while the crease follows the pointer.
  if (!reduced.matches && transform !== 'none') {
    const release = {duration: 240, easing: 'ease-out'}
    flap.animate([{transform, filter}, {}], release)
    if (d) curl.animate([{d}, {}], release)
  }
  walk.hidden = false
  walk.inert = true
  prepare().then(result => {
    if (!result || walk.hidden) return
    result.render()
    corner.classList.add('ready')
  })
}

async function open() {
  corner.classList.add('turning')
  corner.classList.remove('dragging')
  page.inert = true
  document.documentElement.style.overflow = 'hidden'
  if (!scene) {
    const scale = Math.max(1,corner.clientHeight*.4/Math.max(tip.x,tip.y))
    sweep(tip, {x:tip.x*scale,y:tip.y*scale}, 620, () => {})
  }
  const result = await prepare()
  if (!result || !page.inert) return
  result.start()
  sweep(tip, fullyOpen(), 680, () => {
    corner.classList.add('open')
    corner.classList.remove('turning')
    sky.style.removeProperty('clip-path')
    walk.inert = false
    walk.querySelector('canvas').focus({preventScroll:true})
  })
}

function close() {
  if (walk.hidden) return
  const focus = page.inert
  const full = corner.classList.contains('open')
  drag = null
  page.inert = false
  walk.inert = true
  corner.classList.remove('open','dragging')
  corner.classList.add('turning')
  scene?.stop()
  if (full) {
    const start = fullyOpen()
    fold(start.x,start.y)
  }
  sweep(tip, {x:rest,y:rest}, full ? 550 : 280, () => {
    walk.hidden = true
    document.documentElement.style.overflow = ''
    corner.style.removeProperty('--fold')
    paper.style.removeProperty('--cast')
    sky.style.removeProperty('clip-path')
    curl.setAttribute('d',restingCurve)
    shade.setAttribute('x1',0)
    shade.setAttribute('y1',100)
    corner.classList.remove('turning','ready')
    if (focus) pull.focus({preventScroll:true})
  })
}

// Only fetch the 3D renderer when the corner is discovered.
pull.addEventListener('pointerenter', e => {
  if (e.pointerType === 'mouse') prepare()
})
pull.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return
  pull.setPointerCapture(e.pointerId)
  peek()
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, start:tip.x, moved:false}
})
pull.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return
  const dx = drag.x-e.clientX, dy = e.clientY-drag.y
  const travel = Math.hypot(dx,dy)
  if (!drag.moved && travel>=7) {
    drag.moved = true
    // A quick pull can overtake the hint. Keep the paper on the actual crease.
    for (const animation of paper.getAnimations({subtree:true})) animation.cancel()
  }
  // Start exactly at the lifted corner, then let the tip meet the finger.
  const t = Math.min(1,travel/(2.25*drag.start))
  const weight = 1-t*t*(3-2*t)
  const w = corner.clientWidth
  const x = (drag.start+dx)*weight + (w-e.clientX)*(1-weight)
  const y = (drag.start+dy)*weight + e.clientY*(1-weight)
  pullTo(Math.max(3,x),Math.max(3,y))
})
window.addEventListener('resize', () => {
  if (!drag) return
  drag.axis = null
  pullTo(tip.x,tip.y)
})
pull.addEventListener('pointerup', e => {
  if (drag?.id !== e.pointerId) return
  const dx = drag.x-e.clientX, dy = e.clientY-drag.y
  const tapped = !drag.moved && Math.hypot(dx,dy)<7
  const pulled = Math.hypot(Math.max(0,dx),Math.max(0,dy))
  drag = null
  if (tapped || pulled>Math.min(50,corner.clientWidth*.1)) open()
  else close()
})
pull.addEventListener('lostpointercapture', () => { if (drag) close() })
pull.addEventListener('click', e => {
  // Native keyboard and assistive-technology activation.
  if (!e.detail && walk.hidden) {
    peek()
    open()
  }
})
back.addEventListener('click', close)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (page.inert || drag)) close()
})
corner.hidden = false
