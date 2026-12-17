import {H, camera, clamp, horizon, mix, oval, polygon, trail} from './world.js'
import {margin, paint, straw} from './landscape.js'
import {telescope} from './telescope.js'
import {drawWalker, footsteps, pivotFeet} from './walker.js'

const {sin,cos,abs,PI} = Math
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

async function hillside(width, resolution) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    let worker
    try {
      worker = new Worker(new URL('./paint-worker.js',import.meta.url), {type:'module'})
      return await new Promise((resolve, reject) => {
        worker.onmessage = ({data}) => resolve(data)
        worker.onerror = reject
        worker.postMessage({width,resolution})
      })
    } catch {
      // Older versions of Safari may expose OffscreenCanvas only on the main thread.
    } finally {
      worker?.terminate()
    }
  }
  const ground = document.createElement('canvas')
  return {ground, grass:paint(width,resolution,ground)}
}

function swifts(g,width,t) {
  for(const [dx,dy,s] of [[0,0,1],[41,14,.71],[63,-10,.55]]) {
    const x=(width*.69+dx+120-t*18%(width+240)+width+240)%(width+240)-120
    const y=181+dy+sin(t*.62+dx)*8
    const wing=-5+sin(t*7+dx)*Math.max(0,cos(t*1.5+dy))*10
    g.save()
    g.translate(x,y)
    g.rotate(.15*sin(t+dy))
    g.scale(s,s)
    polygon(g,'#374968',[[-15,wing+1],[-6,wing*.5-2],[0,-1],[6,wing*.66-2],[15,wing-1],[6,wing*.53],[0,3],[-5,wing*.4]])
    g.restore()
  }
}

export async function createScene(view) {
  const canvas = view.querySelector('canvas')
  const tip = view.querySelector('p')
  const g = canvas.getContext('2d')
  let width, height, resolution, cam, path, field, distance, target
  let first, last, time=1, start, yaw=-.43, pivot=null
  let frame, previous, tipTimer, resizing, revision=0, dirty=true
  let pan=0, zoom=1, hover=null, marker=null, active=false
  const peaks = document.createElement('canvas')

  async function resize() {
    const w=view.parentElement.clientWidth, h=view.parentElement.clientHeight
    const rev=++revision
    if (width===w/h*H && height===h) return
    const aspect=w/h
    const density = Math.min(2, devicePixelRatio, 2048/h, 3100/w)
    const next = await hillside(aspect*H,h*density/H)
    if (rev!==revision) {
      next.ground.close?.()
      return
    }
    field?.ground.close?.()
    field=next
    height=h
    width=aspect*H
    resolution=h*density/H
    cam=camera(width)
    // Keep both walker and destination on the same part of the bend on rotation.
    const before=path
    path=trail(cam)
    const oldFirst=first, oldLast=last
    const remap = s => {
      if (!before) return path.points[100].length
      if (s===oldFirst) return first
      if (s===oldLast) return last
      const index=before.points.findIndex(p=>p.length>=s)
      return path.points.at(index).length
    }
    first=path.points.find(p=>cam.project(p.position)[1]<1160).length
    last=path.points.find(p=>cam.project(p.position)[0]>width+155 && p.length>path.length*.5)?.length ?? path.length
    start=clamp(remap(start),first,last)
    distance=clamp(remap(distance),first,last)
    target=clamp(remap(target),first,last)
    marker=hover=null
    canvas.width=peaks.width=Math.round(w*density)
    canvas.height=Math.round(h*density)
    peaks.height=Math.round(502*resolution)
    const bg=peaks.getContext('2d')
    bg.scale(resolution,resolution)
    telescope(bg,cam)
    render()
  }

  function render() {
    if (!field) return
    g.setTransform(resolution,0,0,resolution,0,0)
    g.clearRect(0,0,width,H)
    const center=width/2
    g.translate(center,horizon)
    g.scale(zoom,zoom)
    g.translate(-center,-horizon)
    g.drawImage(peaks,0,0,width,502)
    swifts(g,width,time)
    // For a level film plane, moving the eye by x translates a point by
    // -x*f/z. On the ground f/z = (screenY - horizon) / eyeHeight.
    g.save()
    g.transform(1,0,-pan/cam.height,1,pan*horizon/cam.height,0)
    g.drawImage(field.ground,-margin,0,width+margin*2,H)
    for(const stalk of field.grass) {
      straw(g,stalk,.14*sin(stalk[0]*.017+time*2.26)+.12*sin(time*3))
    }
    g.restore()
    const eye=p=>[p[0]-pan,p[1],p[2]]
    if (hover!==null || marker!==null) {
      const s=marker ?? hover
      const p=eye(path.sample(s).position)
      const [x,y]=cam.project(p)
      const r=clamp(cam.focal/p[2]*.215,12,28)
      g.strokeStyle='#fff8e2e6'
      g.lineWidth=2
      g.beginPath()
      g.ellipse(x,y,r,r*.48,0,0,2*PI)
      g.stroke()
      oval(g,'#fff8e2df',x,y,r*.21,r*.11)
    }
    drawWalker(g,cam,eye(path.sample(distance).position),yaw,pose(),time)
  }

  function pose() {
    return pivot ? pivotFeet(pivot) : footsteps(path,start,target,distance,yaw)
  }

  function heading() {
    const {dir}=path.sample(distance)
    const sign=Math.sign(target-distance)
    return sign ? Math.atan2(dir[0]*sign,-dir[2]*sign) : yaw
  }

  function turnToFace(initial) {
    const delta=heading()-yaw
    const angle=Math.atan2(sin(delta),cos(delta))
    pivot={angle,initial,from:yaw,progress:0,duration:Math.max(.23,abs(angle)/4.6)}
  }

  function tick(now) {
    if (!active) return
    frame=requestAnimationFrame(tick)
    const dt=Math.min(.064,(now-previous)/1000)
    const moving=distance!==target
    if (!moving && !pivot && dt<1/26-.001) return
    if (!moving && !pivot && reduced.matches && !dirty) {
      previous=now
      return
    }
    dirty=false
    previous=now
    if (!reduced.matches) time+=dt
    const {position}=path.sample(distance)
    if (pivot) {
      pivot.progress=clamp(pivot.progress+dt/pivot.duration)
      yaw=pivot.from+pivot.angle*pivot.progress
      if (pivot.progress===1) pivot=null
    } else if (moving) {
      // Ease into the first half-step and out of the last one.
      const pace=1.42+.34*clamp((position[2]-8)/11)
      const remaining=abs(target-distance)
      const ramp=clamp(Math.min(abs(distance-start),remaining)/.4)
      const advance=dt*pace*(.42+.58*ramp)
      if (remaining<=advance) {
        distance=target
        marker=null
      } else {
        distance+=Math.sign(target-distance)*advance
        yaw=heading()
      }
    }
    if (!reduced.matches) {
      const depth=clamp((position[2]-8)/14)
      pan=mix(pan,cam.narrow>.75 ? 0 : clamp((position[0]-1.45)*.073,-.62,.48),dt*2.7)
      zoom=mix(zoom,1+.085*depth,dt*2.8)
    }
    render()
  }

  function pick(e) {
    if (!active) return null
    const k=H/height
    const v=(e.clientY*k-horizon)/zoom+horizon
    const x=(e.clientX*k-width/2)/zoom+width/2+pan*(v-horizon)/cam.height
    if(v<410) return null
    const [wx,,wz]=cam.ground(x,v)
    let best=Infinity, s=null
    for(const p of path.points) {
      const [u,y]=cam.project(p.position)
      const d=Math.hypot(u-x,y-v)
      if(d<best) {
        best=d
        s=p.length
      }
    }
    // Allow a fingertip's worth of slop, even on the far side of the bend.
    if(best>Math.max(22*k,16) && !path.points.some(({position:p})=>
      Math.hypot(wx-p[0],wz-p[2]) < path.half*1.15)) return null
    const edge=Math.max(32*k,width*.04)
    if(v<620 && width-e.clientX*k<edge) return last
    if(v>765 && (width-e.clientX*k<edge || H-e.clientY*k<Math.max(38,30*k))) return first
    return clamp(s,first,last)
  }

  function go(s) {
    if(s===null) return
    tip.classList.remove('show')
    if (s===target) return
    const initial=pose()
    start=distance
    target=clamp(s,first,last)
    turnToFace(initial)
    marker=target===distance || target===first || target===last ? null : target
    hover=null
  }
  canvas.addEventListener('click', e=>go(pick(e)))
  canvas.addEventListener('pointermove', e=>{
    if(e.pointerType!=='mouse') return
    dirty=true
    hover=pick(e)
    canvas.style.cursor=hover===null?'':'pointer'
  })
  canvas.addEventListener('pointerleave', ()=>{ hover=null; dirty=true })
  view.addEventListener('keydown',e=>{
    const keys={ArrowUp:target+2, ArrowRight:target+2, ArrowDown:target-2, ArrowLeft:target-2, Home:first, End:last}
    if(Object.hasOwn(keys,e.key)) {
      e.preventDefault()
      go(keys[e.key])
    }
  })
  window.addEventListener('resize',()=>{
    if (!active) return
    clearTimeout(resizing)
    resizing=setTimeout(resize,135)
  })
  await resize()
  return {
    render,
    start() {
      dirty=true
      active=true
      resize()
      previous=performance.now()
      frame=requestAnimationFrame(tick)
    },
    hint() {
      tip.textContent=matchMedia('(pointer:coarse)').matches?'Tap the path to walk':'Click the path to walk'
      tip.classList.add('show')
      tipTimer=setTimeout(()=>tip.classList.remove('show'),4800)
    },
    stop() {
      active=false
      cancelAnimationFrame(frame)
      clearTimeout(tipTimer)
      tip.classList.remove('show')
      start=distance=target=path.points[100].length
      marker=hover=pivot=null
      pan=0
      zoom=1
      yaw=-.43
    }
  }
}
