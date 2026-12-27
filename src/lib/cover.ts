import { imageUrl } from './assets'
import { headlineLines } from './headline'
import { safeImage, uid, type Article } from '../content/article'
import { fonts, hex, clamp, type Font } from '../content/themes'
import { combinedCredits, type PictureSource } from '../inspiration/sources'

export type Layer = {
  id: string
  type: 'text' | 'photo' | 'box'
  value: string
  ink: string
  x: number
  y: number
  size: number
  height: number
  font: Font
  bold: boolean
  opacity: number
  align: 'left' | 'center' | 'right'
  bind?: 'title' | 'author' | 'date'
  credits?: PictureSource[]
  maxWidth?: number
  maxHeight?: number
}
export type CoverRecipe = {
  choice: string
  layers: Layer[]
  selected?: number
  bg: string
  credits?: PictureSource[]
  paper: string
  shade: number
  focusX: number
  focusY: number
}
export type CoverProject = { id: string; name: string; design: CoverRecipe; draft?: string }
export type Box = { id: string; x: number; y: number; width: number; height: number }
export const W = 1175
export const sizes = { '235': '首图 2.35∶1', '100': '方图 1∶1', '178': '横幅 16∶9', '75': '竖图 3∶4' }
export const sizeOrder = ['235', '100', '178', '75'] as const
export const heightOf = (choice: string) => Math.round((W * 100) / Number(choice))
export const createLayer = (type: Layer['type'], value: string, ink = '#ffffff'): Layer => ({
  type,
  id: uid(),
  value,
  ink,
  x: 50,
  y: 50,
  size: type === 'photo' ? 35 : type === 'box' ? 58 : 72,
  height: 22,
  font: 'sans',
  bold: true,
  opacity: type === 'box' ? 65 : 100,
  align: 'center',
})
export const looks = [
  ['center', '居中标题'],
  ['poster', '影像海报'],
  ['journal', '纸本杂志'],
  ['news', '栏目简报'],
  ['photo', '原图取景'],
] as const
export type Look = (typeof looks)[number][0]
export function styleCover(a: Article, look: Look): Pick<CoverRecipe, 'layers' | 'shade' | 'paper'> {
  const accent = a.settings.accent
  const main: Layer = {
    ...createLayer('text', a.title || '在这里写下标题'),
    bind: 'title',
    maxWidth: 88,
    maxHeight: 68,
  }
  const box = (x: number, y: number, w: number, h: number, c: string, opacity = 100): Layer => ({
    ...createLayer('box', '', c),
    x,
    y,
    size: w,
    height: h,
    opacity,
  })
  const byline: Layer = {
    ...createLayer('text', a.author || a.date),
    bind: a.author ? 'author' : 'date',
    size: 29,
    align: 'left',
    bold: false,
  }
  if (look === 'photo') return { layers: [], shade: 0, paper: '#f1f3f7' }
  if (look === 'poster')
    return {
      layers: [
        box(7, 58, 1, 42, '#fff3bd'),
        { ...main, x: 11, y: 55, size: 79, align: 'left', maxWidth: 82, maxHeight: 42 },
        ...(byline.value ? [{ ...byline, x: 11, y: 88, ink: '#fff3bd', maxWidth: 76, maxHeight: 12 }] : []),
      ],
      shade: 39,
      paper: '#14202e',
    }
  if (look === 'journal')
    return {
      layers: [
        box(30, 50, 50, 82, '#fffcf2', 97),
        box(13, 20, 8, 1.2, accent),
        {
          ...main,
          x: 9,
          y: 49,
          align: 'left',
          maxWidth: 41,
          maxHeight: 47,
          font: 'serif',
          ink: '#1f2d2b',
          size: 70,
        },
        ...(byline.value ? [{ ...byline, x: 9, y: 81, ink: accent, maxWidth: 42, maxHeight: 12 }] : []),
      ],
      shade: 7,
      paper: '#d9e5ec',
    }
  if (look === 'news')
    return {
      layers: [
        box(50, 77, 100, 46, accent, 96),
        box(50, 54, 100, 1, '#ffffff', 95),
        { ...main, y: 76, size: 65, maxWidth: 90, maxHeight: 34 },
        ...(byline.value
          ? [
              box(19, 15, 28, 14, '#121729', 80),
              { ...byline, x: 19, y: 15, align: 'center' as const, maxWidth: 25, maxHeight: 11 },
            ]
          : []),
      ],
      shade: 12,
      paper: '#eff4fc',
    }
  return { layers: [main], shade: 32, paper: '#f6f0ec' }
}
export function personalize(c: CoverRecipe, a: Article) {
  return {
    ...c,
    layers: c.layers.map((l) =>
      l.type === 'text' && l.bind
        ? { ...l, value: a[l.bind] || (l.bind === 'title' ? '在这里写下标题' : '') }
        : l,
    ),
  }
}
const validPhoto = (v: string) => {
  if (!safeImage(v) || /^https:/i.test(v)) throw Error('封面设计只支持本地图片和内置题图')
  return v
}
export const designFile = (name: string, design: CoverRecipe) => ({
  format: 'papercrane-cover',
  version: 1,
  name,
  design,
})
export function readCover(raw: unknown) {
  const obj = raw as ReturnType<typeof designFile>
  if (
    obj?.format !== 'papercrane-cover' ||
    obj.version !== 1 ||
    !obj.design ||
    !Object.hasOwn(sizes, obj.design.choice) ||
    typeof obj.design.choice !== 'string'
  )
    throw Error('请选择纸鹤导出的封面工程文件')
  const d = obj.design
  if (!Array.isArray(d.layers) || d.layers.length > 80) throw Error('封面图层列表无效，最多 80 层')
  const layers = d.layers.map((v): Layer => {
    if (!v || !['photo', 'text', 'box'].includes(v.type) || typeof v.value !== 'string')
      throw Error('封面图层类型无效')
    const photo = v.type === 'photo'
    const l = createLayer(
      v.type,
      photo ? validPhoto(v.value) : v.type === 'text' ? v.value.slice(0, 300) : '',
      hex(v.ink, '#ffffff'),
    )
    return {
      ...l,
      x: clamp(v.x, 0, 100, 50),
      y: clamp(v.y, 0, 100, 50),
      height: clamp(v.height, 0.2, 150, l.height),
      size: clamp(v.size, 0.2, 260, l.size),
      opacity: clamp(v.opacity, 0, 100, 100),
      maxWidth: clamp(v.maxWidth, 4, 100, 92),
      maxHeight: clamp(v.maxHeight, 4, 100, 92),
      font: typeof v.font === 'string' && Object.hasOwn(fonts, v.font) ? v.font : 'sans',
      align: ['left', 'right', 'center'].includes(v.align) ? v.align : 'center',
      bold: v.bold === true,
      ...(photo ? { credits: combinedCredits(v.credits) } : {}),
      ...(v.type === 'text' && v.bind && ['author', 'title', 'date'].includes(v.bind)
        ? { bind: v.bind }
        : {}),
    }
  })
  const design: CoverRecipe = {
    layers,
    choice: d.choice,
    selected:
      typeof d.selected === 'number' &&
      Number.isInteger(d.selected) &&
      d.selected >= 0 &&
      d.selected < layers.length
        ? d.selected
        : undefined,
    bg: d.bg ? validPhoto(d.bg) : '',
    credits: combinedCredits(d.credits),
    paper: hex(d.paper, '#ffffff'),
    shade: clamp(d.shade, 0, 85, 32),
    focusX: clamp(d.focusX, 0, 100, 50),
    focusY: clamp(d.focusY, 0, 100, 50),
  }
  coverCredits(design)
  return { name: typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) : '', design }
}
export async function prepareCover(d: CoverRecipe, images: Map<string, HTMLImageElement>) {
  const urls = [
    ...new Set([d.bg, ...d.layers.filter((l) => l.type === 'photo').map((l) => l.value)].filter(Boolean)),
  ]
  await Promise.all(
    urls
      .filter((src) => !images.has(src))
      .map(async (src) => {
        const photo = new Image()
        photo.src = imageUrl(validPhoto(src))
        try {
          await photo.decode()
        } catch {
          throw Error('封面图片无法加载，请更换后重试')
        }
        images.set(src, photo)
      }),
  )
}
export function coverCredits(d: CoverRecipe) {
  return combinedCredits([
    ...(d.bg ? (d.credits ?? []) : []),
    ...d.layers.filter((l) => l.type === 'photo').flatMap((l) => l.credits ?? []),
  ])
}
export function paintCover(
  canvas: HTMLCanvasElement,
  d: CoverRecipe,
  images: Map<string, HTMLImageElement>,
  height = heightOf(d.choice),
  scale = 1,
) {
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = d.paper
  ctx.fillRect(0, 0, W, height)
  if (d.bg) {
    const img = images.get(d.bg)!
    const k = Math.max(W / img.width, height / img.height)
    ctx.drawImage(
      img,
      ((W - img.width * k) * d.focusX) / 100,
      ((height - img.height * k) * d.focusY) / 100,
      img.width * k,
      img.height * k,
    )
  }
  ctx.fillStyle = 'rgba(0,10,22,' + d.shade / 100 + ')'
  ctx.fillRect(0, 0, W, height)
  const bounds: Box[] = []
  for (const l of d.layers) {
    let x = (l.x * W) / 100,
      y = (l.y * height) / 100
    let w = (W * l.size) / 100,
      h = (height * l.height) / 100,
      x0 = x - w / 2
    ctx.save()
    ctx.globalAlpha = l.opacity / 100
    ctx.fillStyle = l.ink
    if (l.type === 'photo') {
      const img = images.get(l.value)!
      h = (img.height / img.width) * w
      ctx.drawImage(img, x0, y - h / 2, w, h)
    } else if (l.type === 'box') {
      ctx.fillRect(x0, y - h / 2, w, h)
    } else {
      const width = (W * (l.maxWidth ?? 92)) / 100,
        cap = (height * (l.maxHeight ?? 92)) / 100
      const space = Math.min(18, cap * 0.05)
      let size = l.size,
        lines: string[] = []
      for (let attempt = 0; attempt < 12; attempt++) {
        ctx.font = (l.bold ? 'bold ' : 'normal ') + size + 'px ' + fonts[l.font]
        lines = headlineLines(l.value, width, (s) => ctx.measureText(s).width)
        h = lines.length * size * 1.28
        const longest = Math.max(1, ...lines.map((x) => ctx.measureText(x).width))
        if ((h <= cap && longest <= width + 0.5) || size <= 8) break
        size = Math.max(
          8,
          Math.floor(size * Math.max(0.5, Math.min(0.965, Math.sqrt(cap / h) * 0.965, width / longest))),
        )
      }
      w = Math.max(30, ...lines.map((t) => ctx.measureText(t).width))
      const off = l.align === 'center' ? w / 2 : l.align === 'right' ? w : 0
      x0 = Math.max(space, Math.min(W - w - space, x - off))
      x = x0 + off
      y = Math.max(h / 2 + space, Math.min(height - h / 2 - space, y))
      ctx.textAlign = l.align
      ctx.textBaseline = 'middle'
      if (l.ink === '#ffffff') {
        ctx.shadowColor = 'rgba(0,0,0,.23)'
        ctx.shadowBlur = 6
        ctx.shadowOffsetY = 2
      }
      lines.forEach((line, i) => ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * size * 1.28))
    }
    bounds.push({ id: l.id, x: x0, y: y - h / 2, width: w, height: h })
    ctx.restore()
  }
  return bounds
}
