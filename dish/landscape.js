import {H, add, camera, clamp, line, oval, polygon, random, scale, trail} from './world.js'
import {breeze} from './wind.js'

const {sin,cos} = Math

export function brush(g, x, y, length, height, slope) {
  const dy = length*slope
  g.beginPath()
  g.moveTo(x,y)
  g.lineTo(x+length*.2,y+dy*.2-height*.39)
  g.lineTo(x+length,y+dy)
  g.lineTo(x+length*.81,y+dy*.81+height*.52)
  g.lineTo(x-length*.08,y+height*.61)
  g.fill()
}

function grassland(g, width, rand) {
  const crest = x => 430 - 31*cos(4.2*x/width-.36) + 6*sin(x*.009) + 1.5*sin(x*.033)
  const gold = g.createLinearGradient(0,402,0,H)
  for(const [y,col] of [[0,'#f5d48a'],[.23,'#eabb66'],[.48,'#d69b4e'],[.71,'#f3c568'],[1,'#dfaa56']]) gold.addColorStop(y,col)
  g.save()
  const outline=new Path2D()
  for(let x=-200;x<width+210;x+=2) outline.lineTo(x,crest(x)-rand()*3)
  outline.lineTo(width+210,1150)
  outline.lineTo(-200,1150)
  outline.closePath()
  g.fillStyle=gold
  g.fill(outline)
  // Broad, broken bands of light on the hills, overlaid with progressively
  // smaller streaks of dry brush. Keep the marks aligned with the contours.
  for (const [size, count, opacity] of [[110,2.3,.14],[43,6,.22],[14,13,.37],[5,8,.52]]) {
    g.globalAlpha=opacity
    for(let i=0;i<count*(width+400);i++){
      const x=rand()*(width+400)-200, y=395+rand()*611
      const s=(y-300)/450
      const h=y+30*sin(x*.005)+13*sin(x*.009+y*.007)+.085*x
      const shade=sin(h*.027)+.66*sin(x*.018-y*.032)+.5*cos(h*.048)+.53*cos(.012*x-y*.012)
      const value=shade+rand()*1.75-.8
      g.fillStyle=value>1.7?'#fff0ad':value>.7?'#ffe191':value>-.35?'#e9b153':value>-1.08?'#bf813f':'#975b36'
      const length=size*(.16+rand()*1.68)*s
      brush(g,x,y,length,(.04+rand()*.2)*length,-.2-.14*cos(.005*x)-rand()*.11)
    }
  }
  g.globalAlpha=1
  g.globalCompositeOperation="destination-in"
  g.fill(outline)
  g.restore()
}

// Small clusters of live oaks, built up from cool dark masses to sunlit
// leaves on the right side of each crown.
function oak(g,rand,x,y,r,tips) {
  for(let j=0;j<18;j++){
    g.fillStyle='#75583c44'
    brush(g,x-r*2.4+rand()*r,y+rand()*r*.09,r*2.5,r*.13,-.06)
  }
  line(g,'#4e4336',r*.12,[x,y],[x-r*.08,y-r*.53],[x+r*.15,y-r])
  for(let j=0;j<6;j++){
    const side=rand()-.5
    line(g,'#4c4333',r*.048,[x,y-r*.17],[x+side*r*.6,y-r*.38],[x+side*r*1.5,y-r*.76])
  }
  const leaves=['#263938','#304337','#405237','#596238','#77793e','#929049']
  for(let i=0;i<24;i++){
    const a=rand()*6.28, d=rand()**.45
    const u=cos(a)*d, v=sin(a)*d
    const px=x+u*r*.82, py=y-r*(.93+v*.43)
    const size=r*(.18+rand()*.24)
    for(let j=0;j<24;j++){
      const angle=rand()*6.28, dist=rand()**.6
      const dx=cos(angle)*dist, dy=sin(angle)*dist
      const value=1.1+u+v+dx+dy+rand()*1.6
      const l=size*(.12+rand()*.29)
      const color=leaves[clamp(Math.floor(value),0,5)]
      const leafX=px+size*dx-l*.6, leafY=py-size*dy
      if(j%5===0 && d>.57 && l>1.6) tips.push([leafX,leafY,l,r,color])
      else {
        g.fillStyle=color
        brush(g,leafX,leafY,2*l,1.55*l,-.25)
      }
    }
  }
}

function asphalt(g, camera, path, rand) {
  const {points,half}=path
  const edge=(p,d)=>camera.project(add(p.position,scale(p.normal,d)))
  const shade=g.createLinearGradient(0,488,0,H)
  shade.addColorStop(0,'#6a6769')
  shade.addColorStop(.27,'#4e4e54')
  shade.addColorStop(.77,'#3d3d44')
  shade.addColorStop(1,'#373741')
  for(const [width,color] of [[half*1.24,'#d6a463'],[half*1.105,'#eec784'],[half,shade]]) {
    const side = sign => points.map(p=>edge(p,sign*(width+(rand()-.5)*.026)))
    polygon(g,color,side(-1).concat(side(1).reverse()))
  }
  // Scumbled highlights on pavement and grit along both shoulders.
  for(let i=0;i<11900;i++){
    const p=points[Math.floor(rand()*points.length)]
    const d=(rand()*2-1)
    const [x,y]=edge(p,d*half*1.27)
    const s=camera.focal/p.position[2]
    g.fillStyle=Math.abs(d)>.78 ?
      (rand()<.6?'#885f384f':'#ffefbb8f') : (rand()<.5?'#fcdaaf17':'#1e1f3426')
    brush(g,x,y,s*(rand()**5*.32+.009),s*(rand()*.026+.002),rand()*.22-.11)
  }
  for(const sign of [-1,1]) {
    for(let j=0;j<3800;j++) {
      const p=points[Math.floor(rand()*points.length)]
      const d=.976+rand()**1.22*.48
      const [x,y]=edge(p,d*sign*half)
      const s=camera.focal/p.position[2]*(d-.81)
      const h=s*(.07+rand()**2*.52)
      const color=rand()<.5?'#af723d80':'#ffe59cb3'
      g.fillStyle=color
      brush(g,x,y,h*(rand()-.66),h*.14,-.38)
      polygon(g,color,[[x-s*.018,y],[x+h*(rand()-.67),y-h],[x+s*.03,y]])
    }
  }
}

// Distance determines which tufts can grow alongside the trail.
function verge(camera, path, rand) {
  const samples=path.points.filter((_,i)=>i%5===0)
  const stalks=[]
  for(let i=0;i<27*(camera.width+320);i++){
    const x=rand()*(camera.width+320)-160
    const y=478+rand()*630
    const [px,,pz]=camera.ground(x,y)
    const tall=(y-330)/750
    const patch=sin(x*.029+sin(y*.067))+cos(x*.016-y*.041)+.6*sin(y*.142)
    if(patch<0 && rand()<.87) continue
    const h=(4+rand()**2*25)*tall*(.8+.4*patch)
    const limit=(path.half*1.115)**2
    if(samples.some(({position:p})=>Math.abs(pz-p[2])<2 && (px-p[0])**2+(pz-p[2])**2<limit)) continue
    stalks.push([x,y,h,rand()-.7,rand()])
  }
  return stalks.sort((a,b)=>a[1]-b[1])
}

export function straw(g, [x,y,h,lean,light], wind=0) {
  const dx=h*(lean+wind)
  const color = light>.81?'#ffeeb2':light>.58?'#f5d988':light>.27?'#c88d39':'#99612f'
  if (h>48) {
    const knee=[x+dx*.34,y-h*.58]
    const tip=[x+dx,y-h]
    line(g,color,1.55,[x,y],knee,tip)
    polygon(g,color,[[x,y],[x-9+dx*.25,y-h*.36],[x-26+dx*.23,y-h*.59]])
    const a=lean*1.55+wind
    oval(g,color,...tip,2,h*.107,a)
    line(g,color,.72,tip,[tip[0]+sin(a)*h*.18,tip[1]-cos(a)*h*.18])
    return
  }
  const w=h*.035
  polygon(g,color,[[x-w,y],[x+dx*.4-w*.5,y-h*.6],[x+dx,y-h],[x+dx*.4+w,y-h*.62],[x+w,y]])
  if(h>11 && light>.49) {
    oval(g,color,x+dx,y-h,h*.036,h*.164,lean*1.6+wind)
  }
}

function paintLandscape(g,camera,path) {
  const {width}=camera
  const rand=random(2026)
  grassland(g,width,rand)
  const stalks=[], tips=[]
  for(const [x,y,r,n] of [[.02,468,38,7],[.54,458,11,5],[.72,487,19,6],[.98,473,42,5],[.99,679,58,2],[.86,660,13,3],[.044,584,15,3]]) {
    for(let i=0;i<n;i++){
      oak(g,rand,x*width+(rand()-.5)*r*3,y+rand()*r*.27,r*(.42+rand()*.65),tips)
    }
  }
  asphalt(g,camera,path,rand)
  for(const stalk of verge(camera,path,rand)) {
    if(stalk[2]>21 && rand()<.42) stalks.push(stalk)
    else straw(g,stalk)
  }
  // Foxtails along the near bank, in front of the smaller brush marks.
  const near=width*.32
  for(let i=0;i<260;i++) {
    const x=rand()*near
    const y=H+30*rand()
    const patch=clamp(.95-x/near+.23*sin(x*.034)+.12*cos(x*.094))
    const h=(18+rand()**1.4*137)*patch
    if (h<20) continue
    const seed=[x,y,h,rand()*.8-.64,rand()]
    stalks.push(seed)
  }
  return {tips,stalks}
}

export function hillsideWind(g,{tips,stalks},time) {
  for(const [x,y,l,r,color] of tips) {
    const bend=r*.043*breeze(x,y,time)
    g.fillStyle=color
    brush(g,x+bend,y+bend*.21,2*l,1.55*l,-.25)
  }
  for(const stalk of stalks) {
    const [x,y,h]=stalk
    straw(g,stalk,(h>48 ? .097 : .146)*breeze(x,y,time))
  }
}

// Draw the expensive, static brushwork once per viewport. The extra
// margin supplies the near verge when the camera tracks the walker.
export const margin = 135
export function paint(width, resolution, canvas) {
  canvas.width = Math.ceil((width+margin*2)*resolution)
  canvas.height = Math.ceil(H*resolution)
  const g=canvas.getContext('2d', {willReadFrequently:true})
  g.scale(resolution,resolution)
  g.translate(margin,0)
  const cam=camera(width)
  return paintLandscape(g,cam,trail(cam))
}
