import {between, camera, clamp, mix, oval, ribbon} from './world.js'
import {drawWalker, footsteps, pivotFeet, planSteps} from './walker.js'
import {createPond,gardenWind} from './pond.js'

const {sin,cos,PI,abs}=Math
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const W=1448, H=1086
// A steeper perspective keeps the original scale at the desk while
// making the walker recede a little faster across the garden.
const horizon=395
const cam=camera(W,1.72,1000,horizon)
cam.shadow=.48
const seat=cam.ground(610,940), desk=cam.ground(718,940), seatedYaw=1.69
const gate=cam.ground(610,687)
const bank=cam.ground(629,560)
const smooth=t=>t*t*(3-2*t)
const phase=(t,a,b)=>smooth(clamp((t-a)/(b-a)))
const gripOffset=254

// Masks are in painting coordinates. The furniture and roof stay part of
// the same photograph-sized backdrop, including when they hide the walker.
const belowRoof=new Path2D('M0 117 L698 238 L1448 178 V1086 H0 Z')
const lantern=new Path2D('M372 534 L394 518 L395 511 L403 507 L412 512 L412 518 L437 530 L436 535 L418 542 L417 555 L391 556 L387 540 Z')
const post=new Path2D('M692 226 L715 226 L717 613 L695 613 Z')
// The shrub is in front of the bank. Its open left edge lets a sleeve
// show between the leaves, while the shadow stays on the grass.
const shrub=new Path2D(`M916 369 Q921 361 925 369 L937 364 L931 375 L940 383
  L941 401 L948 382 L946 360 L953 354 L954 376 L970 372 L989 395
  L1000 515 L976 598 L956 593 L960 576 L947 570 L946 578 L943 567
  L935 563 L948 561 L938 551 L960 548 L954 536 L963 525 L943 507
  L936 514 L930 506 L939 495 L932 492 L947 486 L938 477 L934 483
  L928 474 L910 482 L914 472 L923 466 L912 465 L916 459 L929 457
  L936 446 L930 438 L918 437 L927 432 L915 428 L921 424 L934 429
  L930 417 L922 415 L917 423 L918 414 L927 410 L921 404 L908 412
  Q910 398 922 398 L915 393 L926 391 L923 379 L918 381 L922 374 Z`)
const table=new Path2D(`M680 613 L708 612 L704 549 L866 542 L888 543 L896 601 L995 596
  L995 558 L1018 541 V1086 H595 L610 1063 L655 1038 L682 1028 L691 994 L683 982 L710 966 L710 914
  L718 797 L709 843 L690 845 L682 835 Z`)
const front=new Path2D(`M693 681 L709 676 L722 677 L749 693 L768 687 L862 766 L909 918
  L1001 1086 H718 L714 923 L720 916 L709 784 L723 782 Z`)
// The front rim, hub, spokes and rockers occlude the sliding chair.
// The openings in the wheel still show the chair and slate behind it.
const rocker=new Path2D(`M0 839 L171 859 Q214 818 289 851 Q367 884 315 1012
  L366 989 L390 995 Q388 1035 324 1086 H0 Z
  M249 961 L255 889 L260 873 Q276 875 292 887 L253 961 Z
  M260 957 L295 892 L302 910 Z M266 966 L300 945 L288 999 L265 990 Z
  M248 1016 L280 1032 L261 1059 Z M230 1037 L239 1040 L244 1077 L219 1086 L211 1086 Z`)
const laptop=new Path2D('M755 658 L844 650 L880 563 L948 592 L907 695 L855 702 L805 706 L755 664 Z')
const chairHit=new Path2D('M9 16 L45 5 L90 105 L282 95 L328 176 V442 L48 479 Z')
const nearArm=new Path2D('M41 183 L313 160 L321 174 V443 L304 443 L304 179 L57 201 L65 449 L50 470 Z')

// The original painted cushion and timber are a separate sprite. Leave
// holes between the rails so the slate behind them never slides along.
function chairSprite(image) {
  const sprite=document.createElement('canvas')
  sprite.width=image.width
  sprite.height=image.height
  const g=sprite.getContext('2d')
  const outline=new Path2D(`M6 71 L12 27 L20 23 Q20 9 45 7 L90 109 L276 96 L281 101
    L283 162 L302 160 L305 178 L291 180 L307 201 L313 215 L314 289 L290 292
    L291 342 L65 370 L67 450 L286 424 L291 443 L51 475 L42 183 L49 182 Z
    M92 124 L114 175 L269 164 L267 111 Z
    M65 318 L66 352 L274 328 L274 293 Z`)
  g.save()
  g.clip(outline,'evenodd')
  g.drawImage(image,0,0)
  g.restore()
  // Finish the corner previously obscured by the neighbouring chair.
  const fill=(color,path)=>{
    g.fillStyle=color
    g.fill(new Path2D(path))
  }
  fill('#6a3822','M278 287 L318 280 V337 L306 335 L305 292 L283 295 Z')
  fill('#a85b2c','M277 271 L318 267 V288 L279 293 Z')
  fill('#733616','M278 285 L318 280 V288 L279 293 Z')
  fill('#89431f','M280 426 L311 422 L311 443 L284 445 Z')
  fill('#bd6d33','M278 425 L313 420 L312 431 L285 436 Z')
  fill('#88401e','M301 164 L318 168 L321 439 L307 445 Z')
  fill('#bd672b','M301 165 L311 168 L314 438 L307 444 Z')
  fill('#dd823b','M280 162 L309 160 L318 168 L284 170 Z')
  fill('#9b4922','M282 171 L318 168 L318 177 L282 180 Z')
  return sprite
}

async function load(url) {
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}

// Work on the ground plane in metres. Round the corner by the chair
// before heading across the grass so feet never cut through the table.
function gardenRoute(start,end) {
  const [x1,a]=cam.project(start), [x2,b]=cam.project(end)
  const crossing=(x1>705)!==(x2>705) && Math.max(a,b)>585
  if (crossing || (Math.min(a,b)<665 && Math.max(a,b)>705)) {
    const corner=crossing ? bank : gate
    // Approach the post from the lawn side, clear of the table edge.
    const approach=between(start,corner,.74), exit=between(end,corner,.74)
    return ribbon([[start,between(start,approach,.33),between(start,approach,.67),approach],
      [approach,corner,corner,exit],[exit,between(exit,end,.33),between(exit,end,.67),end]],0)
  }
  const length=Math.hypot(start[0]-end[0],start[2]-end[2])
  const dir=start.map((v,i)=>(end[i]-v)/length)
  return {length,sample:s=>({position:between(start,end,s/length),dir})}
}

// Move the painted laptop toward the chair before caching the patio.
function deskPainting(background,computer) {
  const image=document.createElement('canvas')
  image.width=W
  image.height=H
  const g=image.getContext('2d')
  g.drawImage(background,0,0)
  oval(g,'#48241244',887,684,116,16,-.096)
  g.fillStyle='#391820'
  g.shadowColor='#301319b3'
  g.shadowBlur=6
  g.shadowOffsetY=5
  g.fill(laptop)
  g.clip(laptop)
  g.drawImage(computer,750,554)
  return image
}

export async function createHome(view,canvas) {
  const [background,computer,chair]=await Promise.all([
    load(new URL('./home.webp',import.meta.url)), load(new URL('./laptop.webp',import.meta.url)),
    load(new URL('./chair.webp',import.meta.url)).then(chairSprite)
  ])
  const patio=deskPainting(background,computer)
  const g=canvas.getContext('2d')
  const foliage=gardenWind()
  const pond=createPond({...camera(W,1.88,1000,344),shadow:.48})
  let active=false, previous, frame, time=0, width, height
  let position=seat, target=seat, yaw=seatedYaw, sitting=1
  let walk, pivot, distance=0, pointer
  let world, chairX

  function resize() {
    const w=view.parentElement.clientWidth,h=view.parentElement.clientHeight
    const density=Math.min(2,devicePixelRatio,2048/h,3100/w)
    width=Math.round(w*density)
    height=Math.round(h*density)
    // Choose the crop only when the viewport changes.
    const fw=clamp(H*w/h,646,W), fh=clamp(W*h/w,824,H)
    const cx=clamp(691,fw/2,W-fw/2)
    const cy=clamp(555,fh/2,H-fh/2)
    world=new DOMMatrix([width/fw,0,0,height/fh,width*(.5-cx/fw),height*(.5-cy/fh)])
    pointer=null
    if(active) render()
  }

  // As the chair slides back, shift the weight to one foot at a time.
  // Express each planted foot relative to the moving pelvis.
  function riseFeet(slide) {
    const feet={swing:0}
    for(const s of [-1,1]) {
      const progress=clamp(2*(1-slide)-(s>0 ? 1 : 0))
      const dx=(desk[0]-seat[0])*(smooth(1-slide)-smooth(progress))
      feet[s]=[s*.09+dx*cos(seatedYaw),.05*sin(PI*progress)**2,dx*sin(seatedYaw),0]
    }
    return feet
  }

  // Project each painted contact back to the hand's depth, then turn
  // it into a target in the same local frame as the arm joints.
  function chairPose(at) {
    const reach=phase(sitting,0,.23), typing=phase(sitting,.73,1)
    function hand(side) {
      const near=side<0
      const rail=[chairX+(near ? gripOffset : 250),near ? 725 : 659]
      const keys=near ? [844,679] : [815,659]
      const [u,v]=between(rail,keys,typing)
      const depth=at[2]+side*mix(.294,.109,typing)
      const dx=(u-W/2)*depth/cam.focal-at[0], dz=depth-at[2]
      const height=cam.height-(v-horizon)*depth/cam.focal
      return [dx*cos(seatedYaw)+dz*sin(seatedYaw),height,dx*sin(seatedYaw)-dz*cos(seatedYaw)]
    }
    return {reach,typing,hand}
  }

  function pose() {
    if(pivot) return pivotFeet(pivot)
    return walk && footsteps(walk,distance,yaw)
  }

  function turn(angle) {
    pivot=abs(angle)<.035 ? null : {
      angle,initial:pose(),from:yaw,progress:0,duration:Math.max(.2,abs(angle)/4.8)
    }
  }

  function go(next) {
    if(!next || next===target) return
    pointer=null
    target=next
    if(Math.hypot(next[0]-position[0],next[2]-position[2])<.025) {
      walk=pivot=null
      if(next===seat) faceDesk()
      return
    }
    const route=gardenRoute(position,next)
    const dir=route.sample(0).dir
    const delta=Math.atan2(dir[0],-dir[2])-yaw
    const angle=Math.atan2(sin(delta),cos(delta))
    const continuing=walk && !pivot && abs(angle)<.8 && route.length>.7
    planSteps(route,continuing ? walk : null,distance,yaw)
    if(!continuing) turn(angle)
    distance=0
    walk=route
  }

  function faceDesk() {
    const delta=seatedYaw-yaw
    turn(Math.atan2(sin(delta),cos(delta)))
  }

  function step(dt) {
    if(sitting>0 && target!==seat) {
      sitting=clamp(sitting-dt/1.50)
    } else if(pivot) {
      pivot.progress=clamp(pivot.progress+dt/pivot.duration)
      yaw=pivot.from+pivot.angle*pivot.progress
      if(pivot.progress===1) pivot=null
    } else if(walk) {
      const ramp=clamp(Math.min(walk.continuing ? .35 : distance,walk.length-distance)/.35)
      distance=Math.min(walk.length,distance+dt*1.42*(.42+.58*ramp))
      const point=walk.sample(distance)
      position=point.position
      const delta=Math.atan2(point.dir[0],-point.dir[2])-yaw
      yaw+=clamp(Math.atan2(sin(delta),cos(delta)),-dt*6,dt*6)
      if(distance===walk.length) {
        position=target
        walk=null
        if(target===seat) faceDesk()
      }
    } else if(target===seat) sitting=clamp(sitting+dt/1.58)
  }

  function lawn(x,y) {
    if(y>794) return seat
    // The open strip passes between the flower bed and the table.
    // The bank behind the end chair is visible above its back.
    const u=clamp(x,498,905)
    const aisle=clamp((y-639)/99)
    const left=mix(498,560,aisle), right=mix(905,641,aisle)
    const across=clamp(u,left,right)
    // Stay clear of the support and stop on the grass beside the pond.
    const pastPost=across>705 && y<637
    const xGoal=pastPost ? Math.max(753,across) : Math.min(652,across)
    const v=clamp(y,xGoal<615 ? 581 : pastPost ? 542 : 544,pastPost ? 582 : 738)
    return cam.ground(xGoal,v)
  }

  function pick(e) {
    if(!e || !active) return null
    const rect=canvas.getBoundingClientRect()
    const p=new DOMPoint((e.clientX-rect.left)*width/rect.width,(e.clientY-rect.top)*height/rect.height)
    const {x,y}=p.matrixTransform(world.inverse())
    if(g.isPointInPath(chairHit,x-chairX,y-565) || g.isPointInPath(laptop,x,y)) return seat
    if(y>590 && (g.isPointInPath(table,x,y) || x>1018)) return seat
    if(y<450 || x<362 || x>1040) return null
    return lawn(x,y)
  }

  function ring(point,preview) {
    const [x,y]=cam.project(point)
    const r=clamp(cam.focal/point[2]*.16,13,26)
    g.strokeStyle=preview ? '#fff8e2bb' : '#fff8e2f0'
    g.lineWidth=preview ? 1.6 : 2.5
    g.beginPath()
    g.ellipse(x,y,r,r*.46,0,0,2*PI)
    g.stroke()
    if(!preview) oval(g,'#fff8e2df',x,y,r*.22,r*.11)
  }

  function foreground(mask) {
    g.save()
    g.clip(mask,'evenodd')
    g.drawImage(patio,0,0)
    g.restore()
  }

  function drawChair(armOnly=false) {
    g.save()
    g.translate(chairX,565)
    if(armOnly) {
      g.clip(nearArm)
      // Let the fingers curl around the visible rail.
      const grip=phase(sitting,.19,.23)*(1-phase(sitting,.73,.77))
      if(grip>0) {
        const fingers=new Path2D()
        fingers.rect(0,0,chair.width,chair.height)
        fingers.ellipse(gripOffset,163,19*grip,14*grip,0,0,2*PI)
        g.clip(fingers,'evenodd')
      }
    } else {
      oval(g,'#25202e41',170,395,169,61,-.1)
      oval(g,'#1b16243f',180,451,145,9,-.11)
    }
    g.drawImage(chair,0,0)
    g.restore()
  }

  function render() {
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width
      canvas.height=height
    }
    // The same reversible timeline drives rising and sitting. Only
    // slide while the hands are on the rails, before reaching the keys.
    const slide=clamp((sitting-.25)/.46)
    const seated=phase(sitting,.015,.68)
    chairX=239+161*smooth(slide)
    const hover=pick(pointer)
    canvas.style.cursor=hover ? 'pointer' : ''
    g.setTransform(world)
    g.drawImage(patio,0,0)
    g.save()
    g.clip(belowRoof)
    foliage.behind(g,time)
    g.restore()
    pond(g,time)
    foreground(lantern)
    foliage.fronds(g,time)
    if(walk && target!==seat) ring(target,false)
    if(hover && hover!==seat) ring(hover,!!walk)

    const at=sitting ? between(seat,desk,smooth(slide)) : position
    const [x,y]=cam.project(at)
    const inAisle=y>786
    if(inAisle) drawChair()
    const feet=slide>0 && slide<1 ? riseFeet(slide) : pose()
    drawWalker(g,cam,at,yaw,feet,time,{outfit:'hoodie',seated,desk:sitting ? chairPose(at) : null})
    if(y<625 && x>570) foreground(post)
    foreground(shrub)
    foliage.bank(g,time)
    if(!inAisle) drawChair()
    else drawChair(true)
    foreground(rocker)
    foreground(seated ? front : table)
    if(!seated) foreground(laptop)
    foliage.foreground(g,time)
    g.resetTransform()
  }

  function tick(now) {
    if(!active) return
    frame=requestAnimationFrame(tick)
    const dt=Math.min(.064,(now-previous)/1000)
    const idle=!walk && !pivot && (sitting===0 || sitting===1)
    if(idle && (reduced.matches || dt<.04)) return
    previous=now
    if(!reduced.matches) time+=dt
    step(dt)
    render()
  }

  canvas.addEventListener('click',e=>go(pick(e)))
  canvas.addEventListener('pointermove',e=>{
    if(!active || e.pointerType!=='mouse') return
    pointer=e
    if(reduced.matches) render()
  })
  canvas.addEventListener('pointerleave',()=>{
    pointer=null
    if(active && reduced.matches) render()
  })
  view.addEventListener('keydown',e=>{
    if(!active) return
    const keys={ArrowLeft:[-90,0],ArrowRight:[90,0],ArrowUp:[0,-52],ArrowDown:[0,52]}
    if(e.key==='Home') go(seat)
    else if(e.key==='End') go(lawn(883,562))
    else if(Object.hasOwn(keys,e.key)) {
      const [x,y]=cam.project(target===seat ? gate : target)
      const [dx,dy]=keys[e.key]
      go(dy>0 && y>=738 ? seat : lawn(x+dx,y+dy))
    } else return
    e.preventDefault()
  })
  window.addEventListener('resize',()=>{ if(active) resize() })
  return {
    resize,
    start() {
      const title='Home I'
      view.querySelector('#places span').textContent=title
      view.setAttribute('aria-label',title)
      canvas.setAttribute('aria-label','Click or tap the garden to walk and the chair or laptop to sit. Use the arrow keys to walk, Home to sit and Escape to return.')
      active=true
      resize()
      previous=performance.now()
      frame=requestAnimationFrame(tick)
    },
    stop() {
      active=false
      cancelAnimationFrame(frame)
      position=target=seat
      pivot=walk=pointer=null
      sitting=1
      yaw=seatedYaw
    }
  }
}
