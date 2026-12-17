import {between, line, oval} from './world.js'
import {breeze,sprigs} from './wind.js'
import {figure} from './walker.js'

const {sin,cos,PI}=Math
const wool=['#37313d','#554953','#776766','#998881','#bdab9b','#efcfac']
const trim=['#261a23','#40252a','#563131','#754740','#946153','#ba8965']
const vest=['#0e111c','#171b27','#252b37','#3e444d','#626665','#a19780']
const cotton=['#10121e','#161a22','#222631','#30343e','#4f5257','#8c8070']
const slacks=['#1c1c29','#23232e','#383741','#4e4d50','#676057','#998973']
const black=['#10111b','#191923','#25252c','#332e2d','#54463b','#866644']
const silver=['#292a34','#484852','#696a70','#999792','#c4bcaa','#f4dfbb']
const skin=['#804636','#a96349','#c88761','#df9f70','#efb784','#ffdc9d']
const fabrics=new Set([wool,trim,cotton,vest,slacks])

// The scrollwork, feet and seat all use the same local coordinates as
// their occupant. Draw the near arm last so the elbows rest inside it.
function chair(g,screen,near,front) {
  function wire(points,thickness=.021) {
    const p=points.map(screen)
    const w=(screen([0,0,0])[1]-screen([0,1,0])[1])*thickness
    line(g,'#827764',w*1.45,...p)
    line(g,'#fff3d6',w,...p.map(([x,y])=>[x,y-w*.25]))
  }
  function curve(samples,point) {
    return Array.from({length:samples+1},(_,i)=>point(i/samples))
  }
  if(!front) {
    wire(curve(24,t=>[.28*sin(2*PI*t),.435,.23*cos(2*PI*t)]),.035)
    wire(curve(32,t=>[.297*cos(PI*t),.74+.37*sin(PI*t),-.27-.07*sin(PI*t)]))
    for(const side of [-1,1]) {
      wire(curve(27,t=>{
        const a=t*PI*2.3
        return [side*(.125+(.15-.14*t)*cos(a)),.89+(.16-.13*t)*sin(a),-.31]
      }),.015)
    }
  }
  const s=front ? near : -near
  for(const d of [-1,1]) {
    wire(curve(10,t=>[s*(.292-.055*sin(t*PI)),.006+.43*t,d*(.26-.07*t)]))
  }
  wire([[s*.25,.44,-.19],[s*.29,.73,-.27],[s*.297,.74,-.27]])
  wire(curve(24,t=>[s*.292,.44+.24*sin(t*PI/2),.20-.44*t*t+.08*sin(PI*t)]))
  wire([[s*.29,.68,-.24],[s*.29,.68,.09]])
}

// Two relaxed poses, with independent breathing, nods and glances.
// The feet, chair and hips remain planted throughout.
function parent(g,cam,{u,v,mother,buffers},time) {
  const t=time+(mother ? 2.1 : 0)
  const facing=mother ? 1 : -1
  const yaw=mother ? 1.27 : -1.04
  const position=cam.ground(u,v)
  const {loft,limb,ball,screen,finish,px}=figure(g,cam,position,yaw,fabrics,buffers)
  const breath=sin(1.63*t)*.006
  const relax=.5+.5*cos(.73*t)
  const shoulder=(mother ? .929 : .992)+breath
  const lean=.055*relax-.044
  const coat=mother ? wool : vest
  const row=(y,w,d,z=0)=>[0,y,z+lean*(y-.54)*2,w,d]
  g.lineJoin=g.lineCap='round'
  oval(g,'#493d2948',u-9,v,px*.47,px*.078)
  chair(g,screen,-facing,false)
  for(const s of [-1,1]){
    const foot=[s*.119,.07,.416+s*.041]
    const knee=[s*.12,.478,mother ? .356 : .404]
    const hip=[s*.096,.535,0]
    limb(foot,knee,[[0,.066],[.32,.076],[.82,.079],[1,.08]],slacks)
    limb(knee,hip,[[0,.079],[.38,.091,.096],[1,.102,.109]],slacks)
    ball(knee,.08,.084,.081,slacks)
    ball([foot[0],.053,foot[2]+.054],.072,.054,.134,black)
    const elbow=[s*.227,.699,.081+lean*.5]
    const wrist=[s*.063,.635,.264+s*.025]
    const upper=[s*.18,shoulder-.044,lean]
    limb(elbow,upper,[[0,.055],[.67,.069,.079],[.94,.08],[1.23,.039]],mother ? wool : skin)
    ball(elbow,.058,.061,.06,mother ? wool : skin)
    limb(wrist,elbow,[[0,.039],[.57,.058],[1,.059]],mother ? wool : skin)
    if(mother) limb(wrist,elbow,[[0,.045],[.24,.054]],trim)
    else limb(elbow,upper,[[.32,.07],[.71,.083],[1,.08,.09],[1.22,.044]],cotton)
    ball([s*.026,.623+s*.019,.305],.056,.036,.063,skin)
  }

  loft([row(.457,.217,.154),row(.536,.22,.156),row(.592,.212,.152),
    row(shoulder-.137,.214,.153),row(shoulder-.037,.211,.129),
    row(shoulder,.168,.118),row(shoulder+.048,.086,.092)],coat)
  if(mother) {
    loft([row(.45,.219,.151),row(.477,.224,.157),row(.515,.223,.157)],trim)
    loft([row(shoulder-.12,.13,.12,.044),row(shoulder+.03,.104,.1,.016)],cotton)
  } else {
    // Padded horizontal channels catch little streaks of reflected light.
    for(let j=0;j<5;j++) {
      const y=.48+.088*j
      loft([row(y,.214,.156),row(y+.041,.225,.169),row(y+.083,.217,.157)],vest)
    }
    loft([row(shoulder-.06,.166,.132),row(shoulder+.053,.119,.118)],vest)
  }
  loft([row(shoulder,.071,.071),row(shoulder+.15,.063,.065,.022)],skin)
  const turn=facing*(.115+.19*sin(.71*t))
  const pitch=-.08-.115*relax+.05*sin(t*1.86)
  const head=(x,y,z)=>[x*cos(turn)+z*sin(turn),shoulder+.178+y*cos(pitch)+z*sin(pitch),
    lean+.021+z*cos(turn)*cos(pitch)-x*sin(turn)-y*sin(pitch)]
  const section=(y,z,w,d)=>[...head(0,y,z),w,d]
  loft([section(-.125,.04,.038,.045),section(-.089,.023,.076,.084),
    section(-.012,.015,.099,.107),section(.062,.009,.101,.102),section(.12,0,.075,.072)],skin)
  for(const s of [-1,1]) ball(head(s*.1,-.018,0),.022,.033,.021,skin)
  if(mother) {
    loft([section(-.236,-.075,.143,.072),section(-.168,-.072,.139,.089),
      section(-.076,-.061,.129,.097),section(.048,-.023,.135,.136),
      section(.117,0,.114,.123),section(.151,0,.072,.091),section(.16,0,.02,.03)],black)
    for(const s of [-1,1]) {
      loft([[-.235,.151,-.023],[-.198,.114,-.027],[-.094,.109,.003],
        [.008,.105,.017],[.083,.082,.068],[.137,.047,.061]].map(([y,x,z],i)=>
          [...head(s*x,y,z),i===0 ? .018 : .046,.071]),black,10)
    }
  } else {
    loft([section(-.088,-.062,.081,.062),section(-.009,-.047,.117,.092),
      section(.072,-.01,.124,.124),section(.114,.008,.116,.109),
      section(.149,.004,.082,.08),section(.151,0,.037,.045)],silver)
    for(let j=0;j<7;j++){
      const x=(j-3)*.029
      const y=.118-.032*(x/.1)**2
      loft([[...head(x,y-.03,.063),.034,.044],[...head(x,y+.019,.063),.031,.047],
        [...head(x-.019,y+.049,.038),.004,.014]],silver,7)
    }
  }
  finish()
  const face=(width,...points)=>line(g,'#26202a',px*width,...points.map(p=>screen(head(...p))))
  const s=-facing
  if(t%5.6>.15) oval(g,'#292027',...screen(head(s*.054,.001,.113)),px*.008,px*.011)
  if(!mother) {
    face(.014,[.112,.011,0],[.087,.008,.105],[.016,.008,.13])
    face(.012,[.094,.023,.099],[.083,-.027,.11],[.027,-.025,.133],[.019,.022,.136],[.094,.023,.099])
  }
  chair(g,screen,-facing,true)
}

// Cache the small patch containing both chairs. The slow gestures need
// fewer pose updates than the walker, even on a fast display.
export function createPond(cam) {
  // Mobile browsers can defer both canvas copies until the patch is
  // composited. Keep each parent's source intact until the next pose.
  const seats=[
    {u:571,v:532,mother:false,buffers:new Map()},
    {u:438,v:539,mother:true,buffers:new Map()}
  ]
  const patch=document.createElement('canvas')
  patch.width=460
  patch.height=352
  const ctx=patch.getContext('2d')
  ctx.scale(1.5,1.5)
  ctx.translate(-335,-350)
  let last=-1
  return (g,time)=>{
    if(time-last>=1/12) {
      last=time
      ctx.clearRect(335,350,310,235)
      for(const seat of seats) parent(ctx,cam,seat,time)
    }
    g.drawImage(patch,335,350,patch.width/1.5,patch.height/1.5)
    ripples(g,time)
  }
}

function ripples(g,time) {
  for(let i=0;i<11;i++) {
    const phase=time*1.4+i*2.1
    const x=821+75*sin(i*4.33)+sin(phase)*4, y=489+13*cos(i*5.34)
    oval(g,'#ffe4977d',x,y,4+3*sin(phase),.8)
  }
}

// Follow the existing hanging branches, grasses and flowering pots in
// painting coordinates. The tips move further than the sheltered leaves.
export function gardenWind() {
  const lime=['#708432','#9caa42','#afbf52','#cbce6b']
  const shade=['#334b21','#536c2a','#788a37','#849440']
  const light=['#adb32b','#c5be32','#d5c64b','#e0d15b']
  const maple=['#68432e','#853f2e','#b34836','#c56244']
  const behind=sprigs([
    [94,205,-7,-55,14,lime,8],[163,303,30,-41,10,shade,7],
    [325,263,-46,39,14,lime,7],[388,288,-5,53,14,lime,8],
    [479,289,38,57,13,lime,10],[525,358,27,42,11,shade,8],
    [616,394,13,47,9,shade,7],[658,447,-23,37,9,shade,4],
    [869,255,26,31,11,maple,8],[974,241,-5,45,12,maple,9],
    [1090,217,-31,42,11,maple,6],[798,450,-13,-41,8,shade,5],
    [1250,370,51,-49,12,lime,6],[1345,290,25,-50,14,shade,8],
    [1292,498,-18,-53,12,shade,5],[197,411,-57,38,16,lime,7],
    [377,587,2,-40,10,shade,5],[463,637,-7,-53,10,shade,5],
    [430,592,-12,-14,8,['#b0151c','#d82e20','#f35037'],3],
    [467,620,-8,-21,9,['#ac1421','#e23826'],3]
  ],592)
  const bank=sprigs([
    [982,449,-28,-58,11,light,7],[1006,492,36,-49,12,lime,5],
    [951,502,-17,-35,10,light,3],[938,456,-10,13,10,light,2]
  ],38)
  const pots=sprigs([
    [1065,608,-29,-38,13,shade,4],[1094,607,21,-43,13,shade,4],
    [744,1024,9,-52,16,lime,5],[880,984,-30,-62,18,lime,6],
    [935,969,30,-51,16,shade,4]
  ],274)
  const flowers=[[1080,538],[1106,526],[1016,559],[1130,565],
    [655,1052],[696,1060],[934,1001],[984,1017]]
  function foreground(g,time) {
    pots(g,time)
    for(const [x,y] of flowers) {
      const pink=y>900
      const sway=breeze(x,y,time)*(pink ? 5 : 3)
      for(let j=0;j<9;j++) {
        const a=2.4*j+x, r=(pink ? 6 : 4)*Math.sqrt(j)
        const dx=cos(a)*r, dy=sin(a)*r*.8
        const color=pink ? ['#f88396','#ee536d','#ffacb1'] : ['#e42519','#aa1413','#ff5231']
        oval(g,color[j%3],x+dx+sway,y+dy+sway*dx*.028,pink ? 5.5 : 4,pink ? 4 : 3,a+sway*.06)
      }
    }
  }
  function fronds(g,time) {
    const bend=breeze(260,706,time)
    for(let j=0;j<14;j++) {
      const d=(j%2 ? -1 : 1)*(52+j*5), h=81+38*sin(j*7.5)
      const x=242+8*cos(j), y=799+sin(j)*8
      const tip=x+d+10*bend+3*sin(j+time*2)
      g.fillStyle=['#9da821','#bcc131','#879624','#d3cf3c'][j%4]
      g.beginPath()
      g.moveTo(x-3,y)
      g.bezierCurveTo(x+d*.35-7,y-h*1.9,tip-18,y-h*1.6,tip,y-h*.28)
      g.bezierCurveTo(tip-13,y-h*1.53,x+d*.35+5,y-h*1.81,x+3,y)
      g.fill()
    }
  }
  return {behind,bank,fronds,foreground}
}
