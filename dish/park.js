import {H, camera, clamp, horizon, line, oval, polygon, random, ribbon} from './world.js'
import {brush} from './landscape.js'
import {breeze,sprigs} from './wind.js'

let backdrop
export function loadPark() {
  if (!backdrop) {
    const image=new Image()
    image.src=new URL('./centennial.webp',import.meta.url)
    backdrop=image.decode().then(()=>image).catch(error=>{
      backdrop=null
      throw error
    })
  }
  return backdrop
}

// A long lens looking down the slope. Lift the track on short screens
// so the place buttons stay below the near edge of the gravel.
export function parkTrack(width,height) {
  const y=805-clamp(93000/height-133,0,122)
  const narrow=clamp((1180-width)/740)
  const cam=camera(width,(y-horizon)/(88-25*narrow),Math.max(1050,width*.96))
  const depth=cam.ground(0,y)[2]
  const half=depth*57/(y-horizon)
  const margin=175
  const at=(x,v)=>cam.ground(x,v)
  const path=ribbon([[
    at(-margin,y-22),at(width*.29,y+17),
    at(width*.69,y+4),at(width+margin,y-82)
  ]],half)
  return {cam,path,y}
}

// Four AFL posts, with the two taller goals flanked by behind posts.
function posts(g,width,y) {
  const spacing=Math.min(91,width*.111)
  const scale=spacing/91
  const x=width*.34-spacing*1.5
  for(let i=0;i<4;i++) {
    const u=x+i*spacing, v=y+i*3
    const h=(i===0 || i===3 ? 122 : 188)*scale
    const r=1.6*scale+.35
    polygon(g,'#554d384f',[[u-r,v-1],[u+r,v+1],[u-h*.82,v-h*.093+1],[u-h*.82,v-h*.093-1]])
    oval(g,'#80714b99',u,v+1,r*3,r*.8)
    line(g,'#827f69',r*2,[u,v],[u,v-h])
    line(g,'#e7e7d4',r*1.44,[u+r*.25,v],[u+r*.25,v-h])
    line(g,'#fffadf',r*.64,[u+r*.77,v],[u+r*.77,v-h])
    line(g,'#72787a',r*2.5,[u,v],[u,v-h*.081])
    line(g,'#b1b3aa',r,[u+r*.54,v],[u+r*.54,v-h*.081])
  }
}

export function paintPark(canvas,image,{cam,path,y},resolution) {
  const {width}=cam
  canvas.width=Math.round(width*resolution)
  canvas.height=Math.round(H*resolution)
  const g=canvas.getContext('2d')
  g.scale(resolution,resolution)
  const rand=random(7346)
  // Keep the tower in the crop when the phone turns upright.
  const span=Math.max(1230,width)
  g.drawImage(image,(width-span)*.52,0,span,y+59)
  posts(g,width,y-138)
  const lawn=g.createLinearGradient(0,y-90,0,H)
  for(const [t,c] of [[0,'#ccba4300'],[.38,'#c9b740'],[.54,'#b8ad39'],[.84,'#8e9037'],[1,'#777e38']]) lawn.addColorStop(t,c)
  g.fillStyle=lawn
  g.fillRect(0,y-90,width,H-y+91)
  for(let i=0;i<width*8;i++){
    const x=rand()*width,v=y-78+rand()*(H-y+78)
    const intensity=Math.sin(.015*x+.046*v)+Math.cos(v*.028-x*.008)+rand()*2
    g.fillStyle=intensity<.5?'#46583b4d':intensity<1.7?'#e09d343b':'#ffe07178'
    brush(g,x,v,6+rand()**3*70,1+rand()*6,-.3*rand())
  }

  // Project the same cross sections that receive clicks. The sandstone
  // track is pale in the sun, with rough margins and worn wheel tracks.
  const edge=(p,d)=>cam.project([p.position[0]+d*p.normal[0],0,p.position[2]+d*p.normal[2]])
  const gravel=g.createLinearGradient(0,y-106,0,y+85)
  for(const [t,c] of [[0,'#ad8b67'],[.36,'#d2ad7c'],[.69,'#e5c58e'],[1,'#d6ae78']]) gravel.addColorStop(t,c)
  for(const [d,col] of [[1.14,'#a88a43'],[1.08,'#d3b36f'],[1,gravel]]) {
    const side=sign=>path.points.map(p=>edge(p,sign*path.half*(d+rand()*.036)))
    polygon(g,col,[...side(1),...side(-1).reverse()])
  }
  const station=()=>path.points[Math.floor(rand()*path.points.length)]
  for(let i=0;i<width*17;i++) {
    const p=station(), d=rand()*2.22-1.11
    const [x,v]=edge(p,d*path.half)
    const wear=Math.cos(10*d+v*.02)
    const size=rand()**6
    g.fillStyle=rand()+wear*.1>.49?'#fff3bf50':'#7952403b'
    brush(g,x,v,.6+size*39,.5+rand()*1.9,(p.position[0]<0?.01:-.068)+rand()*.066-.033)
  }
  for(const sign of [-1,1]) {
    for(let i=0;i<width*2.7;i++) {
      const p=station(), d=1+rand()**1.7*.54
      const [x,v]=edge(p,sign*path.half*d)
      const h=(3+rand()**2*14)*(sign>0?.51:.85)
      const col=rand()<.34?'#f6da72b8':rand()<.45?'#67743593':'#b58d3ba6'
      polygon(g,col,[[x-1,v],[x+(rand()-.56)*h,v-h],[x+1,v]])
    }
  }

  // Paint the short grass once, keeping the taller blades and daisies
  // separate so they can bend about their roots.
  const blades=[], flowers=[]
  for(let i=0;i<width*3;i++) {
    const x=rand()*width,v=H+15-rand()*(H-y-67)
    const h=(5+rand()**2*31)*(.7+.42*Math.sin(x*.034+v*.025))
    const color=rand()>.65?'#eac762a8':rand()<.55?'#586930a1':'#b8bb4fb4'
    for(let j=0;j<4;j++) {
      const u=x+(rand()-.5)*h
      const dx=-h*rand()*.72,dy=-h*rand()
      if(dy<-12 && j%2===0) blades.push([u,v,dx,dy,color])
      else polygon(g,color,[[u-1.4,v],[u+dx,v+dy],[u+1.5,v]])
    }
    if(h>17 && rand()<.12) flowers.push([x,v,h])
  }

  const leaves=['#26433cbb','#425633aa','#708034ba','#8c9030ab']
  const crowns=sprigs([[49,234],[133,269],[239,262],[358,257],[449,159],[485,184],
    [475,223],[555,207],[635,196],[717,223],[796,225]].map(([x,v])=>
      [x,v,6,-10,3.8,leaves,7]),526)
  return (g,time)=>{
    g.save()
    g.translate((width-span)*.52,0)
    g.scale(span/836,(y+59)/470)
    crowns(g,time)
    g.restore()
    for(const [x,v,dx,dy,color] of blades) {
      const tip=x+dx-dy*.17*breeze(x,v,time)
      polygon(g,color,[[x-1.4,v],[tip,v+dy],[x+1.5,v]])
    }
    for(const [x,v,h] of flowers) {
      const bend=breeze(x,v,time)*.16
      const tip=x+h*(bend-.18)
      line(g,'#69702e',1.2,[x,v],[x+h*(bend*.24-.09),v-h*.5],[tip,v-h])
      oval(g,'#fff6c9',tip,v-h,3.6,1.8,-.4+bend)
      oval(g,'#e5a734',tip,v-h,1.5,1.1)
    }
  }
}
