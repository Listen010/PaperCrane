import { bodyOf, para, safeImage, type Article, type Node } from '../content/article.ts'
import { clamp, frames, type Frame } from '../content/themes.ts'

export const photoLayouts = [
  ['spread', '一大两小'],
  ['pair', '双列拼图'],
  ['grid', '三列网格'],
  ['swipe', '左右滑动'],
  ['stack', '纵向连图'],
] as const
export const ratios = ['原图', '4:3', '1:1', '3:4', '16:9'] as const
export type PhotoOptions = {
  layout: (typeof photoLayouts)[number][0]
  ratio: (typeof ratios)[number]
  gutter: number
  radius: number
  frame?: Frame
}
export function photoOptions(attrs: Node['attrs'] = {}): PhotoOptions {
  return {
    ...(typeof attrs.frame === 'string' &&
      Object.hasOwn(frames, attrs.frame) && { frame: attrs.frame as Frame }),
    layout: photoLayouts.find(([key]) => key === attrs.layout)?.[0] ?? 'spread',
    ratio: ratios.find((key) => key === attrs.ratio) ?? '4:3',
    gutter: Math.round(clamp(attrs.gutter, 0, 24, 6)),
    radius: Math.round(clamp(attrs.radius, 0, 40, 6)),
  }
}
// Layout shared by the editable preview, WeChat HTML and local raster export.
export function photoRows(pictures: Node[], layout: PhotoOptions['layout'], swipe: boolean) {
  const columns = swipe
    ? pictures.length
    : layout === 'grid'
      ? 3
      : ['pair', 'spread'].includes(layout)
        ? 2
        : 1
  const rows: Node[][] = []
  for (let i = 0; i < pictures.length;) {
    const lead = !i && layout === 'spread' && pictures.length > 2
    const row = pictures.slice(i, i + (lead ? 1 : columns))
    rows.push(row)
    i += row.length
  }
  return rows
}
export const maxPhotos = 12
export const captionOf = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 160) : '')
export const focusAt = (value: unknown) => Math.round(clamp(value, 0, 100, 50))

export function makePhotos(images: Node[], opts: PhotoOptions): Node {
  if (
    images.length < 2 ||
    images.length > maxPhotos ||
    !images.every((n) => n.type === 'image' && safeImage(n.attrs?.src))
  )
    throw Error('每组请选 2 至 12 张有效图片')
  return {
    type: 'photoSet',
    attrs: photoOptions(opts),
    content: images.map((image) => {
      const a = image.attrs!
      return {
        ...image,
        attrs: { ...a, caption: captionOf(a.caption), focusX: focusAt(a.focusX), focusY: focusAt(a.focusY) },
      }
    }),
  }
}
export function splitPhotos(group: Node): Node[] {
  return (group.content ?? []).flatMap((image) => {
    const { caption, focusX: _x, focusY: _y, ...attrs } = image.attrs ?? {}
    const frame = photoOptions(group.attrs).frame
    if (frame) attrs.frame = frame
    const picture = { ...image, attrs }
    const label = captionOf(caption)
    return label ? [picture, para(label, 'caption')] : [picture]
  })
}
export function hasSwipe(body: Node): boolean {
  return (body.type === 'photoSet' && body.attrs?.layout === 'swipe') || !!body.content?.some(hasSwipe)
}
export function withPhotos(a: Article, at: number, replace: number, nodes: Node[]): Article {
  const items = [...(a.body.content ?? [])]
  items.splice(at, replace, ...nodes)
  const result = { ...a, body: bodyOf(items) }
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 24 * 1024 * 1024 - 8192)
    throw Error('加入这些图片后超过单篇 24 MiB 上限，请压缩原图或减少图片数量')
  return result
}
