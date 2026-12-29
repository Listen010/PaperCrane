import { imageUrl } from './assets'
import type { Node } from '../content/article'
import { hex, type Layout } from '../content/themes'
import { frameOf, frameSpec } from './decoration'
import { combinedCredits } from '../inspiration/sources'
import { photoOptions, captionOf, photoRows, focusAt, maxPhotos } from './photos'

// Work in a 360px article column at 3x, matching the authored CSS gutter,
// crop and label scale. The bitmap never needs a remote proxy or SVG.
const column = 360,
  captionLine = 19.2
const font = '400 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
function wrap(ctx: CanvasRenderingContext2D, caption: string, width: number) {
  const result: string[] = []
  let line = ''
  for (const ch of caption.replace(/\s+/g, ' ')) {
    if (line && ctx.measureText(line + ch).width > width) {
      result.push(line)
      line = ''
    }
    line += ch
  }
  if (line) result.push(line)
  return result
}
async function open(src: string) {
  if (!/^\/art\/[a-z]+\.jpg$|^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(src))
    throw Error('合成仅支持本地图片。请先替换外链，或保留可编辑组图。')
  const response = await fetch(imageUrl(src))
  if (!response.ok) throw Error('读取配图失败')
  const bitmap = await createImageBitmap(await response.blob()).catch(() => {
    throw Error('有图片无法解码，请重新选图')
  })
  return bitmap
}
export async function rasterGroup(n: Node, settings: Layout) {
  const { page: paper, color: ink } = settings
  const items = n.content ?? []
  if (n.type !== 'photoSet' || items.length < 2 || items.length > maxPhotos)
    throw Error('请先选择 2 至 12 张图片')
  const assets = combinedCredits(items.flatMap((pic) => pic.attrs?.credits ?? []))
  const { ratio, layout, gutter, radius } = photoOptions(n.attrs)
  const [w, h] = ratio.split(':').map(Number)
  const keep = ratio === '原图' || layout === 'swipe'
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw Error('当前浏览器不支持合成图片')
  const sources = new Map<string, ImageBitmap>()
  try {
    let pixels = 0
    for (const item of items) {
      const src = String(item.attrs?.src ?? '')
      if (sources.has(src)) continue
      const img = await open(src)
      sources.set(src, img)
      pixels += img.width * img.height
      if (pixels > 65000000) throw Error('图片解码后过大，请分成多组或先压缩原图')
    }
    ctx.font = font
    let top = 0
    const cells = photoRows(items, layout, false).flatMap((row) => {
      const width = (column - (row.length - 1) * gutter) / row.length
      const cells = row.map((pic, j) => {
        const a = pic.attrs!
        const bitmap = sources.get(a.src)!
        const frame = frameSpec(frameOf(n.attrs?.frame ? n : pic, settings), settings.accent, true)
        const padX = frame.stroke + frame.pad
        const padY = padX + frame.side
        const height = Math.max(
          1,
          keep
            ? ((width - 2 * padX) * bitmap.height) / bitmap.width + 2 * padY + frame.foot
            : (width * h) / w,
        )
        const labels = wrap(ctx, captionOf(a.caption), width - 4)
        const extra = labels.length ? labels.length * captionLine + 6 : 0
        return {
          bitmap,
          frame,
          padX,
          padY,
          x: (width + gutter) * j,
          y: top,
          width,
          height,
          labels,
          extra,
          xf: focusAt(a.focusX) / 100,
          yf: focusAt(a.focusY) / 100,
        }
      })
      top += Math.max(...cells.map((c) => c.height + c.extra)) + gutter
      return cells
    })
    const height = top - gutter
    const width = Math.floor(Math.min(1080, (12000 * column) / height))
    if (width < 360) throw Error('连图过长，请分成多组，或在网格中设置统一比例')
    canvas.width = width
    canvas.height = Math.max(1, Math.round((height * width) / column))
    ctx.fillStyle = hex(paper, '#ffffff')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.scale(width / column, canvas.height / height)
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = hex(ink, '#5e6370')
    for (const cell of cells) {
      const { bitmap, width, height, x, y, xf, yf, labels, frame, padX, padY } = cell
      const innerWidth = width - 2 * padX,
        innerHeight = height - 2 * padY - frame.foot
      const scale = Math.max(innerWidth / bitmap.width, innerHeight / bitmap.height)
      const sw = innerWidth / scale,
        sh = innerHeight / scale
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2))
      ctx.clip()
      if (padX) {
        ctx.fillStyle = frame.paper
        ctx.fillRect(x, y, width, height)
        ctx.strokeStyle = frame.color
        if (frame.pattern === 'dashed') ctx.setLineDash([5, 4])
        const stroke = frame.pattern === 'double' ? 1 : frame.stroke
        if (stroke) {
          ctx.lineWidth = stroke
          for (const offset of frame.pattern === 'double' ? [0, frame.stroke - 1] : [0]) {
            const inset = offset + stroke / 2
            ctx.beginPath()
            ctx.roundRect(
              x + inset,
              y + inset,
              width - 2 * inset,
              height - 2 * inset,
              Math.max(0, radius - inset),
            )
            ctx.stroke()
          }
        }
        ctx.beginPath()
        ctx.roundRect(x + padX, y + padY, innerWidth, innerHeight, Math.max(0, radius - padX))
        ctx.clip()
      }
      ctx.drawImage(
        bitmap,
        Math.max(0, (bitmap.width - sw) * xf),
        Math.max(0, (bitmap.height - sh) * yf),
        sw,
        sh,
        x + padX,
        y + padY,
        innerWidth,
        innerHeight,
      )
      ctx.restore()
      labels.forEach((line, k) =>
        ctx.fillText(line, x + width / 2, y + height + 5 + (k + 0.5) * captionLine, width - 4),
      )
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error('浏览器未能生成图片，请减少张数'))),
        'image/jpeg',
        0.94,
      ),
    )
    return { blob, assets, width, height: canvas.height }
  } finally {
    for (const b of sources.values()) b.close()
    canvas.width = 0
    canvas.height = 0
  }
}
