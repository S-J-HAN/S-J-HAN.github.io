import {H, camera, clamp, horizon, mix, oval, polygon, route, trail} from './world.js'
import {hillsideWind, margin, paint} from './landscape.js'
import {telescope} from './telescope.js'
import {drawWalker, footsteps, pivotFeet, planSteps} from './walker.js'
import {loadPark, paintPark, parkTrack} from './park.js'
import {traffic} from './traffic.js'
import {createHome} from './home.js'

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
  const places=view.querySelector('#places')
  const [previous,next]=places.querySelectorAll('button')
  const message=view.querySelector('#place-error')
  const build=[
    ()=>createPlace(view,canvas,false),
    async()=>{ await loadPark(); return createPlace(view,canvas,true) },
    ()=>createHome(view,canvas)
  ]
  const scenes=[await build[0]()]
  let index=0, open=false, errorTimer
  function clearError() {
    clearTimeout(errorTimer)
    message.textContent=''
  }
  function startPlace(i) {
    const focused=document.activeElement
    index=i
    previous.disabled=i===0
    next.disabled=i===build.length-1
    if (places.contains(focused) && focused.disabled) {
      (previous.disabled ? next : previous).focus({preventScroll:true})
    }
    scenes[i].start()
  }
  async function switchPlace(event) {
    if (!open || event.currentTarget.disabled || places.ariaBusy==='true') return
    clearError()
    places.ariaBusy='true'
    const i=index+(event.currentTarget===next ? 1 : -1)
    try {
      scenes[i] ??= await build[i]()
      if (!open) return
      await scenes[i].resize()
      if (!open) return
      // Fade the old painting away while the new one is already interactive.
      if (!reduced.matches) {
        const still=canvas.cloneNode()
        still.removeAttribute('tabindex')
        still.setAttribute('aria-hidden','true')
        still.style.cssText='position:absolute;inset:0;pointer-events:none'
        still.getContext('2d').drawImage(canvas,0,0)
        canvas.after(still)
        still.animate([{opacity:1},{opacity:0}],{duration:310,easing:'ease-out'}).onfinish=()=>still.remove()
      }
      scenes[index].stop()
      startPlace(i)
    } catch (error) {
      console.error('Unable to switch places',error)
      if (open) {
        message.textContent='Couldn’t load this place. Try again.'
        errorTimer=setTimeout(clearError,3600)
      }
    } finally {
      places.ariaBusy='false'
    }
  }
  for (const button of [previous,next]) {
    button.addEventListener('click',switchPlace)
    // Some touch browsers defer :active until the finger lifts.
    button.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch' && e.isPrimary) button.classList.add('pressed')
    })
    button.addEventListener('lostpointercapture',()=>button.classList.remove('pressed'))
  }
  return {
    render:scenes[0].render,
    start() {
      open=true
      startPlace(0)
      loadPark().catch(()=>{}) // Retry on selection if preloading failed.
    },
    stop() {
      open=false
      clearError()
      scenes[index].stop()
    }
  }
}

async function createPlace(view,canvas,park) {
  const label=view.querySelector('#places span')
  const g = canvas.getContext('2d')
  let width, height, resolution, cam, path, field, current, target, walk, travelled=0
  let first, last, time=1, yaw=park ? .67 : -.43, pivot=null
  let frame, previous, resizing, revision=0, dirty=true
  let pan=0, zoom=1, pointer=null, active=false
  let visitors, spawn
  const peaks = document.createElement('canvas')

  async function resize() {
    const w=view.parentElement.clientWidth, h=view.parentElement.clientHeight
    const rev=++revision
    if (width===w/h*H && height===h) return
    const aspect=w/h
    const density = Math.min(2, devicePixelRatio, 2048/h, 3100/w)
    const nextWidth=aspect*H, scale=h*density/H
    const track=park && parkTrack(nextWidth,h)
    const next=park ? {ground:document.createElement('canvas')} : await hillside(nextWidth,scale)
    if (park) next.wind=paintPark(next.ground,await loadPark(),track,scale)
    if (rev!==revision) {
      next.ground.close?.()
      return
    }
    field?.ground.close?.()
    field=next
    height=h
    width=nextWidth
    resolution=scale
    const before=path, oldCamera=cam
    cam=park ? track.cam : camera(width)
    path=park ? track.path : trail(cam)
    if (park) {
      visitors=traffic(path,cam)
      spawn=path.locate(cam.ground(width*.51,track.y+18))
    } else spawn=path.sample(path.points[100].length)
    const oldFirst=first, oldLast=last
    const remap = p => {
      if (!before) return spawn
      if (p.s===oldFirst) return path.sample(first)
      if (p.s===oldLast) return path.sample(last)
      if (park) {
        const x=oldCamera.project(p.position)[0]/oldCamera.width
        const at=path.locate(cam.ground(x*width,track.y))
        return path.sample(at.s,p.offset*path.half/before.half)
      }
      const index=before.points.findIndex(point=>point.length>=p.s)
      const s=path.points.at(index).length
      return path.sample(clamp(s,first,last),p.offset*path.half/before.half)
    }
    first=park ? 0 : path.points.find(p=>cam.project(p.position)[1]<1160).length
    last=park ? path.length : path.points.find(p=>cam.project(p.position)[0]>width+155 && p.length>path.length*.5)?.length ?? path.length
    current=remap(current)
    const destination=remap(target)
    target=current
    pointer=pivot=walk=null
    go(destination)
    if (!park) {
      peaks.width=Math.round(w*density)
      peaks.height=Math.round(502*resolution)
      const bg=peaks.getContext('2d')
      bg.scale(resolution,resolution)
      telescope(bg,cam)
    }
    if (active) render()
  }

  function render(dt=0) {
    if (!field) return
    const w=Math.round(width*resolution), h=Math.round(H*resolution)
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w
      canvas.height=h
    }
    g.setTransform(resolution,0,0,resolution,0,0)
    g.clearRect(0,0,width,H)
    const center=width/2
    g.translate(center,horizon)
    g.scale(zoom,zoom)
    g.translate(-center,-horizon)
    if (park) {
      g.drawImage(field.ground,0,0,width,H)
      field.wind(g,time)
      swifts(g,width,time)
    } else {
      g.drawImage(peaks,0,0,width,502)
      swifts(g,width,time)
      // For a level film plane, moving the eye by x translates a point by
      // -x*f/z. On the ground f/z = (screenY - horizon) / eyeHeight.
      g.save()
      g.transform(1,0,-pan/cam.height,1,pan*horizon/cam.height,0)
      g.drawImage(field.ground,-margin,0,width+margin*2,H)
      hillsideWind(g,field.grass,time)
      g.restore()
    }
    const eye=p=>[p[0]-pan,p[1],p[2]]
    function ring(point, preview) {
      const p=eye(point.position)
      const [x,y]=cam.project(p)
      const r=clamp(cam.focal/p[2]*.215,12,28)
      g.strokeStyle=preview ? '#fff8e2bb' : '#fff8e2f0'
      g.lineWidth=preview ? 1.5 : 2
      g.beginPath()
      g.ellipse(x,y,r,r*.48,0,0,2*PI)
      g.stroke()
      if (!preview) oval(g,'#fff8e2df',x,y,r*.21,r*.11)
    }
    const hover=pointer && pick(pointer,true)
    const marked=walk && target.s!==first && target.s!==last
    if (marked) ring(target,false)
    if (hover && (!marked || separation(hover,target)>.35)) ring(hover,!!marked)
    canvas.style.cursor=hover?'pointer':''
    const draw=()=>drawWalker(g,cam,eye(current.position),yaw,pose(),time,{outfit:park ? 'running' : 'jacket'})
    if (park) visitors(g,reduced.matches ? 0 : dt,current,draw)
    else draw()
  }

  function pose() {
    if (pivot) return pivotFeet(pivot)
    return walk && footsteps(walk,travelled,yaw)
  }

  function heading(dir) {
    return Math.atan2(dir[0],-dir[2])
  }

  function separation(a,b) {
    return Math.hypot(a.s-b.s,a.offset-b.offset)
  }

  function tick(now) {
    if (!active) return
    frame=requestAnimationFrame(tick)
    const dt=Math.min(.064,(now-previous)/1000)
    const moving=!!walk
    if (!moving && !pivot && dt<1/26-.001) return
    if (!moving && !pivot && reduced.matches && !dirty) {
      previous=now
      return
    }
    dirty=false
    previous=now
    if (!reduced.matches) time+=dt
    const {position}=current
    if (pivot) {
      pivot.progress=clamp(pivot.progress+dt/pivot.duration)
      yaw=pivot.from+pivot.angle*pivot.progress
      if (pivot.progress===1) pivot=null
    } else if (moving) {
      // Ease into the first half-step and out of the last one.
      const pace=park ? Math.min(3.25,walk.step*3.5+.55) : 1.42+.34*clamp((position[2]-8)/11)
      const remaining=walk.length-travelled
      const ramp=clamp(Math.min(walk.continuing ? .4 : travelled,remaining)/.4)
      travelled=Math.min(walk.length,travelled+dt*pace*(.42+.58*ramp))
      current=walk.sample(travelled)
      const delta=heading(current.dir)-yaw
      yaw+=clamp(Math.atan2(sin(delta),cos(delta)),-dt*6,dt*6)
      if (travelled===walk.length) {
        current=target
        walk=null
      }
    }
    if (!park && !reduced.matches) {
      const depth=clamp((position[2]-8)/14)
      pan=mix(pan,cam.narrow>.75 ? 0 : clamp((position[0]-1.45)*.073,-.62,.48),dt*2.7)
      zoom=mix(zoom,1+.085*depth,dt*2.8)
    }
    render(dt)
  }

  function pick(e,preview=false) {
    if (!active) return null
    const k=H/height
    const v=(e.clientY*k-horizon)/zoom+horizon
    const x=(e.clientX*k-width/2)/zoom+width/2+pan*(v-horizon)/cam.height
    if(v<410) return null
    // Undo the camera transform, then intersect the whole paved ribbon.
    const point=path.locate(cam.ground(x,v))
    const [u,y]=cam.project(point.position)
    // Give small touch targets on the distant road a little extra room.
    if (Math.hypot(u-x,y-v)>(e.pointerType==='touch' ? 18 : 5)*k) return null
    // Only the ends at the very edge of the screen lead off the trail.
    if (preview) return point
    const edge=Math.max(16*k,width*.018)
    if (park) {
      if (x<edge) return path.sample(first,point.offset)
      if (width-x<edge) return path.sample(last,point.offset)
      return point
    }
    if(v<620 && width-e.clientX*k<edge) return path.sample(last)
    if(v>765 && (width-e.clientX*k<edge || H-e.clientY*k<Math.max(18,16*k))) return path.sample(first)
    return point
  }

  function go(next) {
    if(!next || separation(next,target)<.01) return
    dirty=true
    pointer=null
    if (separation(next,current)<.01) {
      target=current
      walk=pivot=null
      return
    }
    const nextWalk=route(path,current,next)
    const delta=heading(nextWalk.sample(0).dir)-yaw
    const angle=Math.atan2(sin(delta),cos(delta))
    // Keep moving if the new target is ahead. Pivot only to change heading.
    const continuing=walk && !pivot && abs(angle)<.8 && nextWalk.length>.7
    planSteps(nextWalk,continuing ? walk : null,travelled,yaw,park)
    if (!continuing) {
      pivot=abs(angle)<.04 ? null : {
        angle,initial:pose(),from:yaw,progress:0,duration:park ? Math.max(.12,abs(angle)/8) : Math.max(.23,abs(angle)/4.6)
      }
    }
    target=next
    walk=nextWalk
    travelled=0
  }
  canvas.addEventListener('click', e=>go(pick(e)))
  canvas.addEventListener('pointermove', e=>{
    if(!active || e.pointerType!=='mouse') return
    dirty=true
    pointer={clientX:e.clientX,clientY:e.clientY}
  })
  canvas.addEventListener('pointerleave', ()=>{ pointer=null; dirty=true })
  view.addEventListener('keydown',e=>{
    if (!active) return
    const keys={ArrowUp:target.s+2, ArrowRight:target.s+2, ArrowDown:target.s-2, ArrowLeft:target.s-2, Home:first, End:last}
    if(Object.hasOwn(keys,e.key)) {
      e.preventDefault()
      const s=clamp(keys[e.key],first,last)
      go(path.sample(s,s===first || s===last ? 0 : target.offset))
    }
  })
  window.addEventListener('resize',()=>{
    if (!active) return
    clearTimeout(resizing)
    resizing=setTimeout(resize,135)
  })
  await resize()
  return {
    render,resize,
    start() {
      label.textContent=park ? 'Centennial Parklands' : 'The Dish'
      view.setAttribute('aria-label',park ? 'Centennial Parklands, Sydney' : 'The Dish, Stanford')
      canvas.setAttribute('aria-label', (park ? 'Click or tap the track to run.' : 'Click or tap the path to walk.')+
        ' Use the arrow keys to move, Home or End to leave the trail, and Escape to return.')
      dirty=true
      active=true
      resize()
      render()
      previous=performance.now()
      frame=requestAnimationFrame(tick)
    },
    stop() {
      active=false
      cancelAnimationFrame(frame)
      clearTimeout(resizing)
      current=target=spawn
      walk=pointer=pivot=null
      pan=0
      zoom=1
      yaw=park ? .67 : -.43
    }
  }
}
