import {add, between, clamp, line, oval, polygon, scale} from './world.js'

const {PI,sin,cos,random}=Math
const choose=list=>list[Math.floor(random()*list.length)]
const jerseys=[
  ['#803639','#c14c35','#f88c55'],['#245b65','#319191','#74cbb4'],
  ['#625d41','#d09935','#ffdc71'],['#415266','#abb8c3','#fff3d8'],
  ['#383460','#6e67a4','#b5a3c9'],['#315680','#4188b7','#86c4e5']
]
const skins=[['#95503d','#dc9266','#f6c48e'],['#562e32','#8e4e36','#be7952'],['#b2694c','#eca67a','#ffd1a0']]
const navy=['#202436','#303851','#505e70']
const white=['#838384','#e5dbc2','#fff4d7']

// Draw each visitor in the tangent plane of their lane. Coordinates
// here are metres along the path and metres above the gravel.
function visitor(g,cam,person) {
  const {position,dir}=person.point
  const [x,y]=cam.project(position)
  const [u,v]=cam.project(add(position,scale(dir,person.sign)))
  const size=cam.focal/position[2]*person.size
  const {bike,top,skin,hair,hat,travel}=person
  const dark='#262534'
  g.save()
  g.translate(x,y)
  g.scale(size,size)
  const sx=(u-x)*person.size/size, sy=(v-y)*person.size/size
  oval(g,'#533b414a',-.12,-.015,bike ? .88 : .36,.038,.04)
  g.lineCap='round'
  g.lineJoin='round'

  function limb(a,b,w,d,color,far=false) {
    const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)||1
    const at=(p,r)=>[p[0]+dy*r/length,p[1]-dx*r/length]
    const light=(dy*person.sign<0 ? -1 : 1)*.76
    const mid=between(a,b,.5), r=(w+d)*.5
    const fill=g.createLinearGradient(...at(mid,-r*light),...at(mid,r*light))
    fill.addColorStop(0,color[0])
    fill.addColorStop(.78,far ? color[0] : color[1])
    fill.addColorStop(1,far ? color[1] : color[2])
    polygon(g,fill,[at(a,w),at(b,d),at(b,-d),at(a,-w)])
    oval(g,fill,...a,w*.94,w*.94)
    oval(g,fill,...b,d*.92,d*.92)
    if(far) return
    polygon(g,color[1],[at(a,-w*light*.48),at(b,-d*light*.66),at(b,d*light*.52),at(a,w*light*.72)])
  }

  // The knee is the forward intersection of a thigh and shin
  // of equal length. A cyclist's shoes turn with the crank.
  const angle=-travel*2*PI/4.7
  const stride=travel/1.26
  const hip=bike?[-.17,.96+.014*sin(angle*2)]:[0,.923+.024*cos(stride*4*PI)]
  const neck=bike?[.244,hip[1]+.3]:[.034,hip[1]+.483]
  function joints(side) {
    const a=angle+(side?PI:0)
    const t=(stride+side*.5+.25)%1
    const s=clamp(2*t-1)
    const foot=bike?[.16*cos(a)-.06,.383+.16*sin(a)]:
      [.315-t*1.26+1.26*s*s*(3-2*s),.065+.115*sin(s*PI)**2]
    const dx=foot[0]-hip[0],dy=foot[1]-hip[1]
    const r=Math.hypot(dx,dy)
    const bend=Math.sqrt(Math.max(.001,.445**2-r*r/4))/r
    const knee=[hip[0]+dx*.5-bend*dy,hip[1]+dy*.5+bend*dx]
    return {knee,foot}
  }
  const legs=[joints(0),joints(1)]
  const shade=([x,h])=>[sx*x-h*1.15,sy*x-h*.13]
  line(g,'#41384a75',.165,shade(hip),shade(neck))
  oval(g,'#41384a76',...shade([neck[0],neck[1]+.17]),.18,.053,.1)
  for (const {knee,foot} of legs) {
    line(g,'#41384a64',.055,shade(hip),shade(knee),shade(foot))
  }
  if (bike) {
    for(const x of [-.548,.53]) oval(g,'#42384956',...shade([x,.34]),.49,.044,.116*person.sign)
  }
  g.transform(sx,sy,0,-1,0,0)
  function leg(side) {
    const {knee,foot}=legs[side]
    const pants=person.pants?navy:skin
    limb(hip,knee,.087,.055,pants,side)
    limb(knee,foot,.054,.032,pants,side)
    limb(hip,between(hip,knee,.69),.108,.084,navy,side)
    limb(foot,between(foot,knee,.23),.038,.042,white,side)
    limb([foot[0]-.022,foot[1]-.011],[foot[0]+.136,foot[1]-.023],.054,.039,white,side)
    line(g,dark,.02,[foot[0]-.05,foot[1]-.056],[foot[0]+.164,foot[1]-.053])
    if(bike) line(g,dark,.021,[0,.31],[foot[0]+.059,foot[1]-.073])
  }
  function bicycle() {
    const rear=[-.548,.34],front=[.53,.34],crank=[0,.31],seat=[-.155,.849],bar=[.392,.828]
    for(const p of [rear,front]) {
      for(let j=0;j<9;j++){
        const a=-travel/.34+j*PI*2/9
        line(g,'#44384580',.007,p,[p[0]+.32*cos(a),p[1]+.32*sin(a)])
      }
      g.beginPath()
      g.arc(...p,.326,0,PI*2)
      g.lineWidth=.034
      g.strokeStyle=dark
      g.stroke()
      g.beginPath()
      g.arc(...p,.302,0,PI*2)
      g.lineWidth=.012
      g.strokeStyle='#ffeac4'
      g.stroke()
      oval(g,dark,...p,.038,.038)
    }
    line(g,dark,.023,rear,crank,seat,rear)
    line(g,dark,.031,front,bar,[.384,.98],[.536,.992],[.555,.91],[.505,.883])
    line(g,dark,.027,crank,[-.186,.949])
    line(g,dark,.054,[-.297,.925],[-.069,.935])
    line(g,person.frame,.043,seat,bar,crank,seat,rear)
    line(g,'#ffe6b9',.009,seat,bar,crank)
    oval(g,dark,...crank,.092,.092)
    oval(g,'#a19a8e',...crank,.044,.044)
  }
  function arm(side) {
    const [x,y]=neck
    const swing=cos(2*PI*(stride+.25+side*.5))
    const elbow=bike?[x+.036,y-.243]:[x-.136*swing,y-.301+.022*swing*swing]
    const hand=bike?[.489,.997]:[x-.26*swing+.085,y-.552+.081*swing*swing]
    limb(neck,elbow,.063,.044,skin,side)
    limb(elbow,hand,.045,.032,skin,side)
    limb(neck,between(neck,elbow,.57),.082,.071,top,side)
    oval(g,side?skin[0]:skin[1],...hand,.041,.054)
  }
  leg(1)
  if(bike) bicycle()
  leg(0)
  arm(1)
  limb(hip,between(hip,neck,.55),.146,.128,top)
  limb(between(hip,neck,.38),neck,.13,.109,top)
  const head=[neck[0]+(bike ? .147 : .032),neck[1]+(bike ? .13 : .207)]
  const [hx,hy]=head
  limb(neck,head,.066,.067,skin)
  oval(g,skin[1],hx,hy,.102,.138,-.21)
  oval(g,skin[2],hx+.066,hy-.013,.035,.092,-.16)
  oval(g,hair,hx-.059,hy+.033,.081,.109)
  oval(g,hair,hx-.004,hy+.094,.125,.07,-.12)
  oval(g,skin[1],hx-.014,hy-.009,.025,.038)
  if(person.ponytail) {
    const lift=.03*sin(travel*7)
    oval(g,hair,hx-.17,hy-.046+lift,.052,.129,-.39)
    oval(g,hair,hx-.128,hy+.049,.07,.061)
  }
  if(bike || hat) {
    const cap=bike?white:top
    oval(g,cap[1],hx-.013,hy+.088,.153,.087,-.16)
    oval(g,cap[2],hx+.014,hy+.123,.103,.042,-.12)
    line(g,cap[0],.021,[hx-.13,hy+.078],[hx+.17,hy+.042])
    if(bike) {
      line(g,dark,.028,[hx+.033,hy+.013],[hx+.119,hy+.006])
      line(g,dark,.012,[hx-.046,hy+.051],[hx+.052,hy-.099])
      line(g,navy[2],.018,[hx-.11,hy+.136],[hx+.055,hy+.116])
    }
  }
  arm(0)
  g.restore()
}

export function traffic(path,cam) {
  const count=2*clamp(Math.round(cam.width/760),1,3)
  const center=path.points.find(p=>cam.project(p.position)[0]>=cam.width/2).length
  const flip=choose([-1,1])
  function spawn(index,initial=false) {
    const bike=index%2===1
    const side=flip*(index<count/2 ? -1 : 1)
    const sign=initial && (bike || count===2) ? -side : choose([-1,1])
    const lane=path.half*((bike ? .74 : .21)+sign*.11+random()*.09)
    const speed=bike?3.65+random()*1.6:1.1+random()*.48
    const fraction=count===2 ? .33 : .16+.25*(index%(count/2))/(count/2-1)
    const visible=cam.width*path.sample(center).position[2]/cam.focal
    const s=initial ? center+side*(fraction+random()*.05)*visible : sign>0?0:path.length
    // Riders lean over the bars and occupy the far lane. Keep their
    // silhouettes close to the runner, with a small variation in stature.
    const baseSize=bike ? 1.19 : 1.05
    return {bike,sign,lane,s,speed,travel:random()*8,wait:initial?0:random()*2.7,
      size:baseSize*(.96+random()*.08),top:choose(jerseys),skin:choose(skins),hat:random()<.37,
      hair:choose(['#302331','#604238','#c79053']),ponytail:random()<.31,
      pants:!bike && random()<.52,frame:choose(['#35828b','#c3472a','#efb543','#373843'])}
  }
  const people=Array.from({length:count},(_,i)=>spawn(i,true))
  return (g,dt,runner,drawRunner)=>{
    const visible=[]
    for(let i=0;i<people.length;i++) {
      const p=people[i]
      if(p.wait>0) { p.wait-=dt; continue }
      p.travel+=dt*p.speed/p.size
      p.s+=dt*p.sign*p.speed
      if(p.s<0 || p.s>path.length) {
        people[i]=spawn(i)
        continue
      }
      p.point=path.sample(p.s,p.lane)
      const x=cam.project(p.point.position)[0]
      if (x>-120 && x<cam.width+120) visible.push(p)
    }
    visible.push({point:runner})
    visible.sort((a,b)=>b.point.position[2]-a.point.position[2])
    for(const p of visible) {
      if(p.point===runner) drawRunner()
      else visitor(g,cam,p)
    }
  }
}
