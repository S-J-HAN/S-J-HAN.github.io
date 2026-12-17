import {add, between, clamp, cross, line, oval, polygon, unit} from './world.js'
import {painter} from './shading.js'

const {sin,cos,PI} = Math

// Schedule heel strikes by arc length. At each half-stride the planted
// foot stays at one world point, including on the inside of the bend.
export function footsteps(path,start,goal,distance,yaw) {
  const span=goal-start
  const count=Math.ceil(Math.abs(span)/.68)
  if (!count || distance===goal || distance===start) return null
  const phase=(distance-start)*count/span
  const origin=path.sample(distance).position
  const sign=Math.sign(span)
  function contact(i,side) {
    const {position,dir}=path.sample(start+span*i/count)
    const dx=position[0]-origin[0]-.09*side*dir[2]*sign
    const dz=position[2]-origin[2]+.09*side*dir[0]*sign
    // Transform the contact and sole direction back into the hip frame.
    const angle=Math.atan2(dir[0]*sign,-dir[2]*sign)-yaw
    return [dx*cos(yaw)+dz*sin(yaw),0,dx*sin(yaw)-dz*cos(yaw),Math.atan2(sin(angle),cos(angle))]
  }
  const length=clamp(Math.abs(span)/count/.63)
  const feet=stride(count,phase,contact,.067*length)
  // Roll the shoe around its heel on landing and the ball on push-off.
  // The contact point, rather than the ankle, stays on the asphalt.
  const index=Math.round(phase)
  const planted=index%2===0 ? -1 : 1
  const fraction=phase-index+.5
  const ease=t=>.5-.5*cos(PI*clamp(t))
  function roll(side,angle,anchor) {
    const foot=feet[side], twist=foot[3]
    const dz=anchor*(1-cos(angle))-.084*sin(angle)
    foot[0]+=dz*sin(twist)
    foot[1]+=.084*(cos(angle)-1)-anchor*sin(angle)
    foot[2]+=dz*cos(twist)
    foot[4]=(foot[4]||0)+angle
  }
  if(index>0) roll(planted,.14*length*ease(1-fraction/.23),-.087)
  if(index<count) roll(planted,-.39*length*ease((fraction-.81)/.35),.196)
  const t=index===0 ? phase*2 : index===count ? 1-(count-phase)*2 : fraction
  if(index>0) roll(-planted,-.39*length*ease((t+.19)/.35)*ease((.54-t)/.38),.196)
  if(index<count) roll(-planted,.14*length*ease((t-.68)/.32),-.087)
  return feet
}

// Take short steps to pivot. A new destination can interrupt a stride,
// so keep the original heel locations until each shoe lifts in turn.
export function pivotFeet(turn) {
  const {angle,progress,initial}=turn
  const count=Math.max(1,Math.ceil(Math.abs(angle)/1.35))
  function contact(i,side) {
    const [x,,z,twist]=i===0 && initial ? initial[side] : [side*.09,0,0,0]
    const a=angle*(i/count-progress)
    return [x*cos(a)+z*sin(a),0,z*cos(a)-x*sin(a),twist+a]
  }
  return stride(count,progress*count,contact,.058,initial)
}

function stride(count,phase,contact,height,initial) {
  const index=Math.round(phase)
  const first=initial && initial[-1][1]>initial[1][1] ? 1 : -1
  const support=index%2===0 ? first : -first
  const a=Math.max(0,index-1), b=Math.min(count,index+1)
  const t=(phase-(a+index)/2)*2/(b-a)
  const feet={}
  feet[support]=contact(index,support)
  // Lead with the knee. Lift the trailing heel early, let the ankle pass
  // under the body, then extend the shin for the heel strike.
  const swing=sin(t*PI)**2
  const travel=t*t*(3-2*t)-.056*swing
  feet[-support]=between(contact(a,-support),contact(b,-support),travel)
  feet[-support][1]=height*swing*(1+.55*cos(t*PI))
  feet[-support][4]=-height*swing*(4.9*sin(2*t*PI)+.8)
  if (initial && a===0) {
    // Retargeting can catch the other heel still rolling off the ground.
    // Carry each shoe's pitch and height through its first pivot step.
    for (const side of [-1,1]) {
      const weight=side===support ? (index===0 ? 1 : 0) : 1-t*t*(3-2*t)
      feet[side][1]+=initial[side][1]*weight
      feet[side][4]=(feet[side][4]||0)+(initial[side][4]||0)*weight
    }
  }
  return feet
}

// Cool shadows, warm reflected straw light and a narrow sunlit edge.
const denim=['#26344c','#394e6a','#536e8b','#738daa','#a1b1bc','#e8d6b5']
const cuff=['#555f71','#677589','#8594a2','#a6b2b5','#c3c7bc','#e3dabd']
const jacket=['#1d202d','#292b37','#3e3b3b','#514c44','#786652','#d6a663']
const collar=['#242831','#393b3b','#565548','#716953','#937e60','#be9e6c']
const shirt=['#999394','#bcb5ac','#d7cdbd','#e4d9c4','#f7e9cc','#fff4d8']
const skin=['#814535','#ab5d41','#ce8053','#e69b65','#f1b77c','#ffda98']
const hair=['#070911','#0b0d14','#10121a','#181a22','#252830','#474851']
const shoe=['#696873','#939198','#c4c0b8','#e0d5c3','#f6e6c8','#fff8e0']
const rubber=['#554d52','#746968','#978983','#c1b0a1','#e3cdb6','#fff1db']
const ink='#181923'

export function drawWalker(g, camera, position, yaw, feet, time) {
  const {project, focal}=camera
  const px=focal/position[2]
  const toWorld=([x,y,z]) => add(position,[x*cos(yaw)+z*sin(yaw),y,x*sin(yaw)-z*cos(yaw)])
  const screen=p=>project(toWorld(p))
  const sun=unit([1,.74,-.35])
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
  const [x,y]=project(position)
  const paint=painter(g,x,y,px)
  oval(g,'#15172759',x,y,px*.35,px*.075)
  g.beginPath()

  function vertex(p,n,s,t) {
    const light=dot(sun,n)
    const rim=Math.max(0,1-Math.abs(n[2]))*Math.max(0,n[0])
    const tone=.395+.415*light+.26*rim
    const shadow=project([p[0]-1.22*p[1],0,p[2]+.43*p[1]])
    return {point:paint.vertex(project(p),p[2],tone,s,t),shadow}
  }
  function patch(a,b,c,d,palette) {
    paint.quad(a.point,b.point,c.point,d.point,palette)
    // Project the same mesh toward the ground for the cast shadow.
    const [ax,ay]=a.shadow, [bx,by]=b.shadow, [cx,cy]=c.shadow
    if((bx-ax)*(cy-ay)<(by-ay)*(cx-ax)) return
    g.moveTo(ax,ay)
    g.lineTo(bx,by)
    g.lineTo(cx,cy)
    g.lineTo(...d.shadow)
    g.closePath()
  }
  function face(points,palette) {
    const v=points.map(toWorld)
    const n=unit(cross(sub(v[1],v[0]),sub(v[3],v[0])))
    patch(...v.map(p=>vertex(p,n)),palette)
  }

  // Derive a single smooth normal at each vertex from neighbouring
  // sections of the garment, including at the knee and elbow.
  function loft(rows,palette,count=16,gap=0,twist=0,pitch=0) {
    const cloth=palette===jacket || palette===denim
    const rings=rows.map(([x,y,z,w,d],i)=>Array.from({length:count+1},(_,j)=>{
      const a=gap+(2*PI-2*gap)*j/count
      const crease=cloth ? .008*sin(i*2.7+a*4)*sin(PI*j/count) : 0
      const dx=(w+crease)*sin(a), dz=(d+crease)*cos(a)
      const fold=cloth ? .012*sin(a*3+i*.35)*sin(PI*j/count) : 0
      return toWorld([x+dx*cos(twist)+dz*cos(pitch)*sin(twist),y+dz*sin(pitch)+fold,
        z+dz*cos(pitch)*cos(twist)-dx*sin(twist)])
    }))
    let last
    for(let i=0;i<rings.length;i++){
      const ring=rings[i]
      const current=ring.map((p,j)=>{
        const tangent=sub(ring[j+1]??ring[gap?count:1],ring[j-1]??ring[gap?0:count-1])
        const along=sub(rings[i+1]?.[j]??p,rings[i-1]?.[j]??p)
        const n=unit(cross(along,tangent))
        return cloth ? vertex(p,n,128*j/count,128*i/(rings.length-1)) : vertex(p,n)
      })
      if(last) for(let j=1;j<=count;j++) patch(last[j],last[j-1],current[j-1],current[j],palette)
      last=current
    }
  }
  function ball([x,y,z],w,h,d,color) {
    loft([-.999,-.84,-.51,0,.51,.84,.999].map(t=>{
      const k=Math.sqrt(1-t*t)
      return [x,y+t*h,z,k*w,k*d]
    }),color,12)
  }
  const step=feet ? clamp((feet[1][2]-feet[-1][2])/.68,-1,1) : 0
  const sway=feet ? (feet[-1][1]-feet[1][1])*.25 : .006*sin(time*1.35)
  const hip=.941-.047*step*step
  for (const side of [-1,1]) {
    const [ax,lift,foot,twist,pitch=0]=feet?.[side] ?? [side*.09,0,0,0]
    const ankle=.086+lift
    const s=side*step
    const hx=side*.088+sway, hz=.041*s
    const dy=hip-ankle, dz=foot-hz
    const reach=Math.hypot(dy,dz)
    // A soft limit on extension keeps the knee flexed through weight
    // transfer, even at full reach on the outside of a turn.
    const q=.43**2-reach**2/4
    const bend=Math.sqrt((q+Math.hypot(q,.0048))/2)
    const knee=[(hx+ax)/2,(hip+ankle)/2+dz*bend/reach,(hz+foot)/2+dy*bend/reach]
    const shin=t=>between(knee,[ax,ankle,foot],t)
    const thigh=t=>between(knee,[hx,hip,hz],t)
    // Let the fabric bridge the bent joint in a continuous curve.
    const fold=t=>between(between(shin(.32),knee,t),between(knee,thigh(.32),t),t)
    loft([[...shin(1),.071,.071],[...shin(.85),.08,.082],[...shin(.59),.081,.084],
      [...fold(0),.083,.086],[...fold(.25),.083,.088],[...fold(.5),.082,.088],
      [...fold(.75),.084,.089],[...fold(1),.089,.095],[...thigh(.67),.1,.11],
      [...thigh(.83),.094,.105],[...thigh(1.02),.084,.09]],denim)
    loft([[...shin(.97),.078,.078],[...shin(.94),.082,.082],[...shin(.86),.083,.087]],cuff)
    const sole=(h,z,w,d)=>{
      const dz=z*cos(pitch)-h*sin(pitch)
      return [ax+dz*sin(twist),ankle+h*cos(pitch)+z*sin(pitch),foot+dz*cos(twist),w,d]
    }
    loft([sole(-.084,.055,.068,.148),sole(-.059,.055,.074,.152)],rubber,16,0,twist,pitch)
    loft([sole(-.059,.055,.074,.152),sole(-.037,.056,.072,.15),
      sole(-.023,.061,.068,.141),sole(-.017,.053,.062,.108),sole(.018,-.01,.066,.081),
      sole(.039,-.01,.051,.05)],shoe,16,0,twist,pitch)
    for (let j=0;j<3;j++) {
      const lace=sole(.012-.009*j,.074+.021*j,.033,.01)
      ball(lace,.031,.006,.032,shirt)
    }

    const shoulder=hip+.453-.012*s, elbow=hip+.169+.026*s*s
    const armZ=-s*.218
    const sx=side*.202+sway, ex=side*.247+sway
    const wx=side*.251+sway, wy=elbow-.241+.042*s*s
    ball([wx,wy-.061,armZ+.085],.043,.09,.048,skin)
    ball([wx-side*.028,wy-.05,armZ+.12],.02,.048,.019,skin)
    loft([[wx,wy-.004,armZ+.068,.058,.068],[wx,wy+.041,armZ+.059,.064,.063],
      [ex,elbow-.135,armZ*.8,.076,.073],[ex,elbow-.06,armZ*.6,.079,.077],
      [ex,elbow-.03,armZ*.58-.014,.069,.071],[ex,elbow,armZ*.52-.025,.082,.078],
      [ex,elbow+.037,armZ*.47-.024,.078,.079],[sx,shoulder-.093,-.057*s,.082,.103],
      [sx-side*.019,shoulder-.024,-.057*s,.07,.078],
      [sx-side*.065,shoulder+.005,-.046*s,.019,.036]],jacket)
  }
  const torso=(y,z,w,d)=>[sway,y+hip,z,w,d]
  const chest=[torso(-.073,.002,.239,.167),torso(.041,0,.23,.154),torso(.078,.005,.21,.147),
    torso(.277,.012,.222,.148),torso(.395,.012,.226,.139),
    torso(.45,.012,.203,.123),torso(.502,.017,.084,.091)]
  const gap=.40
  // A separate, softly folded T-shirt is visible between the jacket edges.
  loft([torso(-.047,.004,.191,.147),torso(.005,.007,.199,.155),
    torso(.044,.002,.199,.144),torso(.065,.001,.192,.148),
    torso(.096,0,.186,.14),torso(.127,-.002,.19,.147),
    torso(.18,.007,.193,.14),torso(.319,.013,.206,.142),
    torso(.417,.012,.184,.128),torso(.477,.014,.088,.091),
    torso(.483,.014,.075,.08)],shirt,10,PI-.86,PI)
  loft(chest,jacket,22,gap)
  for(let j=1;j<=4;j++) {
    const [,y,z,w,d]=chest[j]
    ball([sway+w*sin(gap+.06),y,z+d*cos(gap+.06)+.004],.009,.009,.005,collar)
  }

  loft([torso(.396,.009,.15,.151),torso(.514,.019,.091,.097)],collar,11,.46)
  for (const side of [-1,1]) {
    const lapel=(x,y,z)=>[sway+side*x,hip+y,z]
    const flap=[lapel(.086,.344,.162),lapel(.052,.439,.16),
      lapel(.083,.512,.106),lapel(.144,.422,.131)]
    face(side>0 ? flap : flap.reverse(),collar)
  }
  loft([torso(.459,.014,.066,.07),torso(.61,.04,.062,.07)],skin)

  const headY=hip+.653+.003*sin(time*2)
  const turn=.07*sin(time*.91)*(feet ? .2 : 1)
  const headSize=1.07
  function head(x,y,z) {
    return [sway+headSize*(x*cos(turn)+z*sin(turn)),headY+headSize*(y+.17*z),.04+headSize*(z*cos(turn)-x*sin(turn)-.17*y)]
  }
  const headRow=(y,z,w,d)=>[...head(0,y,z),w*headSize,d*headSize]
  loft([headRow(-.124,.049,.032,.039),headRow(-.087,.032,.074,.076),
    headRow(-.024,.014,.098,.099),headRow(.055,.015,.097,.104),
    headRow(.099,.008,.089,.09)],skin,18)
  for(const side of [-1,1]) ball(head(.1*side,-.01,.008),.022*headSize,.034*headSize,.024*headSize,skin)
  loft([headRow(-.093,-.046,.077,.061),headRow(-.017,-.042,.112,.091),
    headRow(.073,-.008,.126,.121),headRow(.124,.002,.106,.116),
    headRow(.143,.009,.067,.095),headRow(.157,.012,.009,.018)],hair,18)
  ball(head(-.046,.101,.059),.085*headSize,.064*headSize,.069*headSize,hair)
  ball(head(.072,.078,.043),.05*headSize,.06*headSize,.063*headSize,hair)
  // Tapered locks give the side part an irregular silhouette.
  for(let i=0;i<5;i++) {
    const h=i*.013
    loft([[...head(-.13-.023*sin(i*1.7),.016+h*1.9,.061),.002,.002],
      [...head(-.105,.043+h*1.2,.079),.022,.021],
      [...head(-.059,.076+h,.09),.046,.036],
      [...head(-.008,.102+h,.081),.051,.046],
      [...head(.03-h,.137+h,.067),.005,.006]],hair,9)
  }
  loft([[...head(.14,.067,.039),.002,.003],[...head(.104,.103,.036),.023,.036],
    [...head(.073,.137,.043),.032,.035],[...head(.102,.164,.025),.002,.003]],hair,9)
  g.fillStyle='#15192999'
  g.fill()
  g.lineJoin='round'
  paint.finish()

  const bearing=yaw+turn+Math.atan2(position[0],position[2])
  const front=cos(bearing)
  const feature=(x,y,z)=>screen(head(x,y,z))
  const stroke=(color,w,...points)=>line(g,color,px*w*headSize,...points.map(p=>feature(...p)))
  g.lineCap='round'
  if(front<-.22) return
  if(front>.45) {
    const mouth=[[-.039,-.069,.101],[0,-.075,.113],[.04,-.068,.101],[.019,-.092,.105],[0,-.097,.106],[-.023,-.091,.104]]
    polygon(g,'#72362d',mouth.map(p=>feature(...p)))
    stroke('#fff1d7',.009,[-.027,-.075,.107],[0,-.08,.114],[.027,-.074,.109])
  }
  if(front>.06) {
    polygon(g,'#9e533c',[feature(-.003,.004,.118),feature(-.014,-.048,.131),feature(.01,-.047,.129)])
    stroke('#ffd092',.006,[.001,-.015,.123],[.009,-.043,.137])
    stroke(ink,.01,[-.017,.003,.126],[0,.007,.129],[.017,.003,.126])
    // Swept side part, with glints following the direction of the hair.
    polygon(g,'#10131b',[[.051,.117,.099],[.034,.077,.121],[-.024,.047,.124],[-.08,.006,.103],
      [-.068,.039,.105],[-.11,.021,.085],[-.091,.072,.097],[-.038,.105,.122]].map(p=>feature(...p)))
    for(let j=0;j<4;j++) {
      const h=j*.009
      stroke(j===2?'#32363f':'#1e2229',.007,[-.101,.034+h*1.5,.087],
        [-.069,.065+h*1.35,.117],[-.014,.08+h,.13],[.032,.109+h,.108])
    }
  }
  for(const side of [-1,1]) {
    const visible=front-side*sin(bearing)*.45
    if(visible<.02) continue
    if(visible>.44) {
      stroke('#1f1d25',.01,[.025*side,.041,.111],[.055*side,.047,.103],[.082*side,.037,.084])
      stroke(ink,.007,[.03*side,.001,.123],[.047*side,.006,.118],[.064*side,.002,.113])
      if(time%4.7>.11) oval(g,ink,...feature(.048*side,0,.117),px*.007*headSize,px*.01*headSize)
    }
    stroke(ink,.009,[side*.087,.01,.092],[side*.116,.009,.009])
    const rim=[]
    for(let i=0;i<=20;i++) {
      const rounded=x=>Math.sign(x)*Math.abs(x)**.75
      const t=PI*i/10
      const x=.05+.039*rounded(cos(t))
      rim.push([side*x,.031*rounded(sin(t)),.135-.42*x])
    }
    stroke(ink,.012,...rim)
    if(visible>.52) stroke('#ffdfa8',.005,[side*.064,.022,.111],[side*.076,.014,.105])
  }
}
