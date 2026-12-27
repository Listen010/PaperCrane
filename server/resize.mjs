// Run the codecs away from the HTTP/SQLite thread. Never store an upstream
// byte stream as a servable file. This also strips EXIF and other metadata.
import { parentPort, workerData } from 'node:worker_threads'
import jpeg from 'jpeg-js'
import png from 'pngjs'
import { bitmapDimensions } from './pictureCache.mjs'

function sample(image, width, height) {
  const pixels = Buffer.alloc(width * height * 4)
  // Average source pixels into a smaller opaque white canvas. No stretching
  // except in the tiny, in-memory comparison signature.
  for (let y = 0, j = 0; y < height; y++) {
    const top = Math.floor((y * image.height) / height)
    const end = Math.floor(((y + 1) * image.height) / height)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * image.width) / width)
      const right = Math.floor(((x + 1) * image.width) / width)
      let r = 0,
        g = 0,
        b = 0
      for (let i = top; i < end; i++) {
        for (let k = 4 * (i * image.width + left), last = k + 4 * (right - left); k < last; k += 4) {
          const a = image.data[k + 3] / 255,
            back = 255 * (1 - a)
          r += image.data[k] * a + back
          g += image.data[k + 1] * a + back
          b += image.data[k + 2] * a + back
        }
      }
      const n = (end - top) * (right - left)
      pixels[j++] = Math.round(r / n)
      pixels[j++] = Math.round(g / n)
      pixels[j++] = Math.round(b / n)
      pixels[j++] = 255
    }
  }
  return { data: pixels, width, height }
}
function downsize(image, edge) {
  const scale = Math.min(1, edge / Math.max(image.width, image.height))
  return sample(image, Math.round(image.width * scale), Math.round(image.height * scale))
}

function normalize(bytes, illustration) {
  const meta = bitmapDimensions(bytes)
  if (!meta) return
  const { width, height, type } = meta
  if (
    width * height > 10_000_000 ||
    Math.max(width, height) > 6000 ||
    Math.min(width, height) < (illustration ? 145 : 400) ||
    Math.max(width, height) < (illustration ? 320 : 680) ||
    width / height < 0.44 ||
    width / height > 2.65
  )
    return
  // The PNG decoder is used for drawings from a fixed source only.
  if ((type === 'image/png') !== illustration) return
  if (illustration && (bytes[24] !== 8 || bytes[28] !== 0)) return
  const img = illustration
    ? png.PNG.sync.read(bytes, { checkCRC: true })
    : jpeg.decode(bytes, {
        useTArray: true,
        maxResolutionInMP: 10,
        maxMemoryUsageInMB: 160,
        tolerantDecoding: false,
      })
  if (img.width !== width || img.height !== height || img.data.length !== width * height * 4) return
  const full = downsize(img, 1440),
    thumb = downsize(full, 384)
  const signature = sample(thumb, 12, 12).data.filter((_, i) => i % 4 !== 3)
  if (Math.max(...signature) - Math.min(...signature) < 12) return
  const encoded = jpeg.encode(full, 87).data
  if (encoded.length > 2200 * 1024) return
  return {
    full: encoded,
    thumb: jpeg.encode(thumb, 79).data,
    signature,
    width: full.width,
    height: full.height,
  }
}
try {
  parentPort.postMessage(normalize(Buffer.from(workerData.bytes), workerData.illustration))
} catch {
  parentPort.postMessage(null)
}
