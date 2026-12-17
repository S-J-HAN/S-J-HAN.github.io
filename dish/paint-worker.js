import {paint} from './landscape.js'

self.onmessage = ({data:{width, resolution}}) => {
  const canvas = new OffscreenCanvas(1,1)
  const grass = paint(width,resolution,canvas)
  const ground = canvas.transferToImageBitmap()
  self.postMessage({ground,grass},[ground])
}
