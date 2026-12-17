import {line,polygon,random} from './world.js'

const {sin,cos}=Math

// Long, travelling gusts carry neighbouring plants together. Shorter
// ripples and pauses prevent the whole landscape swaying in lockstep.
export function breeze(x,y,t) {
  const wave=.013*x+.006*y-1.59*t
  const strength=.77+.22*cos(.61*t-.003*x)
  return strength*(.78*sin(wave)+.33*sin(.029*x-.009*y-2.27*t)+.13*cos(wave*2.42))
}

// A short branch with painted leaves. The base stays rooted and the
// outer leaves turn slightly as the tip bends downwind.
export function sprigs(groups,seed) {
  const rand=random(seed)
  const stems=[]
  for(const [x,y,dx,dy,size,colors,n] of groups) {
    for(let i=0;i<n;i++) {
      const ax=x+(rand()-.5)*size*5, ay=y+(rand()-.5)*size*2
      const bx=dx*(.6+.4*rand())+size*2*(rand()-.5)
      const by=dy*(.65+.35*rand())+size*(rand()-.5)
      const leaves=[]
      for(let j=0;j<7;j++) {
        const u=.22+.128*j
        const length=size*(.58+.65*rand())
        const a=Math.atan2(by,bx)+(j%2 ? 1 : -1)*(.55+.6*rand())
        const color=colors[Math.floor(rand()*colors.length)]
        leaves.push([u,length*cos(a),length*sin(a),color])
      }
      stems.push({ax,ay,bx,by,leaves,flex:Math.hypot(bx,by)*(.07+.048*rand())})
    }
  }
  return (g,time)=>{
    for(const {ax,ay,bx,by,leaves,flex} of stems) {
      const shift=flex*breeze(ax,ay,time)
      const lift=shift*bx/(Math.hypot(bx,by)+1)*.42
      line(g,'#4e562a77',.9,[ax,ay],[ax+.55*bx+.25*shift,ay+.55*by],[ax+bx+shift,ay+by+lift])
      for(const [u,dx,dy,color] of leaves) {
        const x=ax+u*bx+shift*u*u, y=ay+u*by+lift*u*u
        const a=dx+shift*u*.28, b=dy+lift*u*.4
        polygon(g,color,[[x,y],[x+a*.45-b*.29,y+b*.45+a*.29],
          [x+a,y+b],[x+a*.68+b*.25,y+b*.68-a*.25],[x+a*.24+b*.21,y+b*.24-a*.21]])
      }
    }
  }
}
