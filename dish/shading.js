import {clamp, mix, random} from './world.js'

// Supersample a small area around each figure so details stay legible at a distance.
const colors=new Map()
function ramp(palette) {
  if (colors.has(palette)) return colors.get(palette)
  const stops=palette.map(c=>parseInt(c.slice(1),16))
  const rgb=new Uint8ClampedArray(256*4)
  for(let i=0;i<256;i++) {
    const u=i/255*(stops.length-1)
    const k=Math.min(stops.length-2,Math.floor(u))
    for(let c=0;c<3;c++) {
      const shift=16-c*8
      rgb[4*i+c]=mix((stops[k]>>shift)&255,(stops[k+1]>>shift)&255,u-k)
    }
    rgb[4*i+3]=255
  }
  const table=new Uint32Array(rgb.buffer)
  colors.set(palette,table)
  return table
}

// A small tile of tapered brush marks. Mapping it onto the garments
// keeps the strokes attached to the cloth during turns and strides.
const strokes=new Float32Array(128*128)
const rand=random(328)
for(let i=0;i<520;i++){
  const x=rand()*128, y=rand()*128, w=1+rand()*4, h=3+rand()*19
  const slant=rand()*.95-.34, value=(rand()-.5)*.27
  for(let v=0;v<h;v++) {
    const width=w*(1-v/h)
    for(let u=0;u<width;u++){
      const idx=(((y+v)&127)<<7)+((x+u+slant*v)&127)
      strokes[idx]=strokes[idx]*.4+value*(.75+.25*rand())
    }
  }
}

// Cache each resolution across frames. Figures drawn together can
// supply their own cache so one never overwrites another's canvas.
const sharedSurfaces=new Map()
function surface(n,surfaces=sharedSurfaces) {
  if(surfaces.has(n)) return surfaces.get(n)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const g=canvas.getContext('2d')
  const image=g.createImageData(n,n)
  const buffer={canvas,g,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(n*n)}
  surfaces.set(n,buffer)
  return buffer
}

// Interpolate lighting across shared vertices instead of giving each
// triangle a solid fill. Sample at pixel centres with barycentric weights.
export function painter(g,x,y,px,buffers) {
  const density=clamp(Math.ceil(px*g.getTransform().d/40)*64,128,256)
  const n=Math.round(2.5*density)
  const {canvas,g:ctx,image,pixels,depth}=surface(n,buffers)
  depth.fill(0)
  pixels.fill(0)
  const scale=density/px
  const left=x-1.25*px, top=y-2.09*px
  const vertex=([u,v],z,light,s,t)=>[(u-left)*scale-.5,(v-top)*scale-.5,1/z,light,s,t]

  function triangle(a,b,c,inks) {
    const dx=b[0]-a[0], dy=b[1]-a[1], ex=c[0]-a[0], ey=c[1]-a[1]
    const det=dx*ey-dy*ex
    if (Math.abs(det)<1e-6) return
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])))
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])))
    const x1=Math.min(n-1,Math.floor(Math.max(a[0],b[0],c[0])))
    const y1=Math.min(n-1,Math.floor(Math.max(a[1],b[1],c[1])))
    for(let j=y0;j<=y1;j++) {
      const v=j-a[1]
      for(let i=x0;i<=x1;i++) {
        const u=i-a[0]
        const p=(u*ey-v*ex)/det, q=(v*dx-u*dy)/det
        const r=1-p-q
        if(p<0 || q<0 || r<0) continue
        const idx=j*n+i
        const z=r*a[2]+p*b[2]+q*c[2]
        if(z<=depth[idx]) continue
        depth[idx]=z
        let light=r*a[3]+p*b[3]+q*c[3]
        if(a[4]!==undefined) {
          const s=r*a[4]+p*b[4]+q*c[4], t=r*a[5]+p*b[5]+q*c[5]
          light+=strokes[((t&127)<<7)+(s&127)]
        }
        pixels[idx]=inks[clamp(Math.round(light*255),0,255)]
      }
    }
  }

  function quad(a,b,c,d,material) {
    const inks=ramp(material)
    triangle(a,b,c,inks)
    triangle(c,d,a,inks)
  }
  function finish() {
    ctx.putImageData(image,0,0)
    g.drawImage(canvas,left,top,n/scale,n/scale)
  }
  return {vertex,quad,finish}
}
