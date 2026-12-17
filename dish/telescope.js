import {add, scale, between, line, polygon, oval, unit, cross} from './world.js'

// A 46 m paraboloid. Its local axes are the major axis of the rim,
// the foreshortened axis and the direction of the receiver.
export function telescope(g, camera) {
  const {width, narrow, focal} = camera
  const radius = Math.min(258, width*.358)
  const cx = width*(.245 + .142*narrow)
  const cy = 417 - radius*.42
  const axis = unit([.61,.79,-.53])
  const u = unit([axis[1],-axis[0],0])
  const v = cross(u,axis)
  const depth = 23*focal/radius
  function project(x,y,z) {
    const p = add(add(scale(u,x),scale(v,y)),scale(axis,z))
    return [cx + focal*p[0]/(depth+p[2]), cy - focal*p[1]/(depth+p[2])]
  }
  const point = (a, r, dz = 0) => project(r*Math.cos(a),r*Math.sin(a),r*r/56+dz)
  const ring = (r, dz, count=96) => Array.from({length:count+1},(_,i) => point(2*Math.PI*i/count,r,dz))
  const spar = (a,b,w,shade='#62768e',lit='#faf5e3') => {
    line(g,shade,w,a,b)
    line(g,lit,w*.48,[a[0]+w*.25,a[1]-w*.16],[b[0]+w*.25,b[1]-w*.16])
  }
  g.save()
  g.translate(cx,cy)
  g.scale(radius/285, radius/285)
  g.translate(-cx,-cy)
  const hub = project(0,0,-3.7)
  // Elevation bearings and the two angled turquoise support legs.
  for (const side of [-1,1]) {
    const top = project(0,side*8,-3.4)
    const foot = [cx-115+side*93,cy+198]
    const knee = [top[0]+side*56,top[1]+22]
    polygon(g,'#455973',[hub,top,foot,[foot[0]-28,foot[1]]])
    for (let j=0;j<4;j++) spar([foot[0]+j*12,foot[1]],j%2 ? top : knee,6,'#435a70','#94c7d6')
    spar(top,hub,16)
    spar(knee,top,5)
    oval(g,'#334a62',...top,10,10)
  }
  g.restore()
  const pen = radius/285
  g.lineJoin='round'
  // Deep triangulated trusses behind the silver mesh.
  for (let i=0;i<36;i++) {
    const a = i*Math.PI/18
    const rail = r => point(a,r,-3.8 + r*.156)
    const far = Math.sin(a)>0
    const ink = far ? '#73879b' : '#415974'
    const light = far ? '#bbcad0' : '#edeedc'
    line(g,ink,1.55*pen,rail(1),rail(5),rail(9),rail(13),rail(17),rail(21),rail(23))
    for (let r=2;r<23;r+=2) {
      line(g,ink,1.14*pen,rail(r), point(a,r+1), rail(Math.min(23,r+2)))
      if (i%2===0) line(g,light,.86*pen,rail(r),point(a,r))
    }
  }
  for (const r of [4,8,12,16,20,23]) {
    line(g,'#5b7290',1.8*pen,...ring(r,-3.8+r*.156))
    line(g,'#ccd4ce',.8*pen,...ring(r,-3.7+r*.156))
  }
  // Individual panels of wire cloth vary in reflectivity.
  for(let i=0;i<72;i++){
    const a = Math.PI*i/36, b = Math.PI*(i+1)/36
    for(let r=0;r<23;r+=2) {
      const end = Math.min(r+2,23)
      const tint = Math.sin(i*71+r*53)
      polygon(g, 'rgba(178,203,221,'+(.48+.12*tint)+')',
        [point(a,r),point(a,end),point(b,end),point(b,r)])
    }
  }
  for (let i=1;i<=46;i++) {
    const r = i/2
    line(g,i%4 ? '#4f6a8b77' : '#4d6380', (i%4?.64:1.4)*pen,...ring(r,0))
    if (i%4===0) line(g,'#ebf1eacc',.98*pen,...ring(r,.10))
  }
  for(let i=0;i<144;i++) {
    const a=Math.PI*i/72
    const spoke = Array.from({length:24},(_,r)=>point(a,r))
    line(g,i%4 ? '#4b648480' : '#3c5676', (i%4?.7:1.8)*pen,...spoke.slice(i%2?11:2))
    if (i%4===0) line(g,'#f9f6e9df',.95*pen,...spoke.map(([x,y])=>[x+pen,y]))
  }
  line(g,'#526a88',3.7*pen,...ring(23,0))
  line(g,'#e7eee9',1.65*pen,...ring(23,.12))
  // Front cradle, receiver quadripod, tension stays and service ladder.
  const joint = point(4.72,14,-2)
  for(const x of [-18,-10,0,10,18]){
    const foot=[cx+(x-61)*pen,cy+180*pen]
    spar(foot,joint,6*pen,'#346384','#a0d9df')
    line(g,'#699fb4',1.4*pen,foot,point(4.72,10,0))
  }
  for(const angle of [0,Math.PI/2,Math.PI,1.5*Math.PI]){
    const base=point(angle,17)
    const receiver=project(0,0,20)
    for(const offset of [-.36,.36]) line(g,'#f5f3e8c9',pen,receiver,point(angle+offset,22))
    spar(base,receiver,5.4*pen,'#66798c','#fffceb')
    oval(g,'#f6f3e5',...base,3*pen,3*pen)
    if (angle===0) {
      for(let j=0;j<=20;j++) {
        const p = between(base,receiver,j/21)
        line(g,'#6a8194',pen,p,[p[0]+5*pen,p[1]])
      }
    }
  }
  spar(project(0,0,18.7),project(0,0,20.4),13*pen,'#394d66','#fff8df')
  oval(g,'#fff7df',...project(0,0,20.5),6*pen,4*pen,-.8)
}
