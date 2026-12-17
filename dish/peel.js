const corner = document.querySelector('#corner')
const paper = document.querySelector('#paper')
const pull = document.querySelector('#pull')
const walk = document.querySelector('#walk')
const back = document.querySelector('#walk-close')
const page = document.querySelector('.wrap')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let drag, scene, loading, frame
let rest, size

function fold(px) {
  size = px
  corner.style.setProperty('--fold', px + 'px')
}

// The crease is the perpendicular bisector of the corner and its
// reflection. A 45° crease clears the page at width + height.
function sweep(from, to, duration, done) {
  cancelAnimationFrame(frame)
  const start = performance.now()
  function move(now) {
    const t = reduced.matches ? 1 : Math.min(1, (now-start)/duration)
    fold(from+(to-from)*t*t*(3-2*t))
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
  const curl = document.querySelector('#curl')
  const {transform, filter} = getComputedStyle(flap)
  const {d} = getComputedStyle(curl)
  corner.classList.add('dragging')
  rest = paper.offsetWidth
  fold(lifted)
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
  if (!scene) sweep(size, Math.max(size,corner.clientHeight*.4), 620, () => {})
  const result = await prepare()
  if (!result || !page.inert) return
  result.start()
  sweep(size, corner.clientWidth+corner.clientHeight, 680, () => {
    corner.classList.add('open')
    corner.classList.remove('turning')
    walk.inert = false
    walk.querySelector('canvas').focus({preventScroll:true})
    result.hint()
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
  sweep(full ? corner.clientWidth+corner.clientHeight : size, rest, full ? 550 : 280, () => {
    walk.hidden = true
    document.documentElement.style.overflow = ''
    corner.style.removeProperty('--fold')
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
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, start:size}
})
pull.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return
  const dx = drag.x-e.clientX, dy = e.clientY-drag.y
  fold(Math.max(rest, drag.start + (dx+dy)*.5))
})
pull.addEventListener('pointerup', e => {
  if (drag?.id !== e.pointerId) return
  const dx = drag.x-e.clientX, dy = e.clientY-drag.y
  drag = null
  if (Math.hypot(dx,dy)<7 || dx+dy>Math.min(70,corner.clientWidth*.14)) open()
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
