import { imageUrl } from '../lib/assets'
import { imageNode, type Article } from '../content/article'
import { fonts, byTheme, mix, type Layout } from '../content/themes'
import { bundled, distinct } from './client'
import { cardOf } from './match'
import { loadCard } from './stockClient'
import { compose, formats, hashSeed, idOf, layoutFor, type Idea } from './compose'
import { type Asset, type PictureSource } from './sources'
import { isGraphic, palettes, type Graphic } from './graphic'
import { artwork } from './illustrate'

export function related(i: Idea, pool: Asset[], today: string) {
  if (!i.image || i.image === 'festive') return []
  const set = distinct([...pool, ...bundled]).filter(
    (a) => a.key === i.image && a.width / a.height >= 1.05 && a.width / a.height <= 2.9,
  )
  if (i.name === '小寒' || i.name === '立春') {
    const favorite = set.find((s) => s.id === (i.name === '小寒' ? '349972494' : '1978.49'))
    if (favorite) return [favorite, ...set.filter((a) => a !== favorite)]
  }
  if (set.length <= 1) return set
  const offset = hashSeed(today + '-' + idOf(i)) % Math.min(set.length, 6)
  return set.slice(offset).concat(set.slice(0, offset))
}
function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(Error('封面背景未载入'))
    image.src = imageUrl(src)
  })
}
// The daily banner is rendered locally. No untrusted headline becomes
// executable markup and no remote font service is needed for Chinese text.
export async function banner(
  i: Idea,
  kind: number,
  variant: number,
  layout: Layout,
  src: string,
  illustration?: Graphic,
) {
  const photo = await load(src)
  const c = document.createElement('canvas')
  const w = (c.width = 1080),
    h = (c.height = 460)
  const g = c.getContext('2d')!
  const draw = (x: number, y: number, width: number, height: number) => {
    const ratio = Math.max(width / photo.width, height / photo.height)
    const sw = width / ratio,
      sh = height / ratio
    g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, x, y, width, height)
  }
  const label = (
    str: string,
    x: number,
    y: number,
    px: number,
    color: string,
    maxWidth: number,
    accent = false,
    align: CanvasTextAlign = 'left',
  ) => {
    const font = accent ? layout.titleFont : 'sans'
    const set = () => {
      g.font = (accent ? 'bold ' : '500 ') + px + 'px ' + fonts[font]
    }
    set()
    while (px > 22 && g.measureText(str).width > maxWidth) {
      px -= 2
      set()
    }
    g.fillStyle = color
    g.textBaseline = 'middle'
    g.textAlign = align
    g.fillText(str, x, y, maxWidth)
  }
  const name = i.name
  const date = i.when.replaceAll('-', '  /  ')
  const sub = formats(i)[kind]
  const { accent } = layout
  if (illustration) {
    draw(0, 0, w, h)
    const [, ink, , mid] = palettes[illustration.tint]
    const left = 68
    const centered = (kind + variant) % 3 === 1
    const x = centered ? 324 : left
    const align = centered ? 'center' : 'left'
    g.fillStyle = mid
    g.fillRect(centered ? x - 24 : left, 74, 48, 6)
    label(date, x, 126, 24, ink, 530, false, align)
    label(name, x, 230, 106, ink, 519, true, align)
    label(sub.split('').join('   '), x, 342, 26, ink, 510, false, align)
    return c.toDataURL('image/jpeg', 0.94)
  }
  // Keep the same visual identity when reopening an occasion. Each design also
  // has a distinct text composition, independent of which photograph was chosen.
  const moments: Record<string, number> = {
    元旦: 4,
    春节: 3,
    除夕: 2,
    北方小年: 1,
    元宵节: 3,
    腊八节: 1,
    小寒: 0,
    立春: 3,
    国庆节: 4,
    开学季: 4,
    清明: 1,
  }
  const first = Object.hasOwn(moments, i.name)
    ? moments[i.name]
    : i.tag === '选题' || i.trend
      ? hashSeed(idOf(i)) % 5
      : hashSeed(i.name) % 4
  const mode = (first + variant + kind) % 5
  if (mode === 0) {
    draw(0, 0, w, h)
    const gradient = g.createLinearGradient(0, h * 0.45, w, h * 0.55)
    gradient.addColorStop(0, 'rgba(15,24,34,.71)')
    gradient.addColorStop(0.36, 'rgba(9,18,28,.45)')
    gradient.addColorStop(1, 'rgba(12,18,31,.04)')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffffff'
    g.fillRect(71, 81, 36, 3)
    label(date, 72, 123, 23, '#ffffff', 420)
    label(name, 66, 226, name.length <= 3 ? 126 : 104, '#ffffff', 840, true)
    label(sub.split('').join('  '), 72, 350, 25, '#ffffff', 620)
  } else if (mode === 1) {
    g.fillStyle = mix(accent, 0.08)
    g.fillRect(0, 0, w, h)
    draw(514, 0, 566, h)
    g.fillStyle = accent
    g.fillRect(52, 61, 42, 6)
    label(date, 51, 117, 22, accent, 400)
    label(name, 47, 226, 92, accent, 420, true)
    label(sub.split('').join('  '), 52, 353, 26, accent, 395)
    g.strokeStyle = accent + '60'
    g.strokeRect(480, 25, w - 506, h - 50)
  } else if (mode === 2) {
    draw(0, 0, w, h)
    g.fillStyle = 'rgba(10,19,32,.44)'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#ffffff90'
    g.lineWidth = 1.6
    g.strokeRect(30, 30, w - 60, h - 60)
    label(sub.split('').join('  '), w / 2, 100, 26, '#fff', 800, false, 'center')
    label(name, w / 2, 216, 108, '#fff', 895, true, 'center')
    g.fillStyle = '#ffffffe0'
    g.fillRect(w / 2 - 27, 303, 54, 2)
    label(date, w / 2, 354, 23, '#fff', 480, false, 'center')
  } else if (mode === 3) {
    // A circular window and corner rules, kept in the raster artwork so
    // WeChat's HTML sanitizer cannot change the geometry on paste.
    const cream = '#fff9ea'
    const ink = i.theme === 'red' ? '#a32e29' : accent
    g.fillStyle = ink
    g.fillRect(0, 0, w, h)
    const cx = 813,
      cy = h / 2,
      radius = 190
    const ring = (r: number) => {
      g.beginPath()
      g.arc(cx, cy, r, 0, 2 * Math.PI)
    }
    g.strokeStyle = cream + '75'
    g.lineWidth = 1.5
    g.strokeRect(25, 25, w - 50, h - 50)
    for (const x of [35, w - 35])
      for (const y of [35, h - 35]) {
        g.beginPath()
        g.moveTo(x + (x > w / 2 ? -31 : 31), y)
        g.lineTo(x, y)
        g.lineTo(x, y + (y > h / 2 ? -31 : 31))
        g.stroke()
      }
    g.save()
    ring(radius)
    g.clip()
    draw(cx - radius, cy - radius, radius * 2, radius * 2)
    g.restore()
    g.strokeStyle = cream + 'a8'
    ring(radius + 7)
    g.stroke()
    g.fillStyle = cream
    g.fillRect(86, 81, 112, 1.5)
    label(sub.split('').join('  '), 90, 123, 26, cream, 425)
    label(name, 79, 236, 111, cream, 472, true)
    label(date, 90, 356, 24, cream, 452)
  } else if (mode === 4) {
    // A magazine-style caption card with a single folded corner.
    draw(0, 0, w, h)
    const x = 52,
      y = 59,
      cw = 501,
      ch = h - 2 * y
    g.fillStyle = '#fffffff5'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + cw - 46, y)
    g.lineTo(x + cw, y + 46)
    g.lineTo(x + cw, y + ch)
    g.lineTo(x, y + ch)
    g.closePath()
    g.fill()
    g.beginPath()
    g.moveTo(x + cw - 46, y)
    g.lineTo(x + cw, y + 46)
    g.lineTo(x + cw - 46, y + 46)
    g.closePath()
    g.fillStyle = accent
    g.fill()
    g.fillRect(x + 39, y + 89, 391, 2)
    label(date, x + 38, y + 53, 22, accent, 340)
    label(name, x + 34, y + 175, 101, accent, 421, true)
    label(sub.split('').join('  '), x + 39, y + 282, 26, '#343844', 380)
  }
  return c.toDataURL('image/jpeg', 0.93)
}
export async function prepare(
  i: Idea,
  today: string,
  kind: number,
  variant: number,
  pick?: PictureSource,
): Promise<Article> {
  const src = isGraphic(pick)
    ? await artwork(pick, true)
    : pick
      ? await loadCard(cardOf(pick))
      : byTheme(i.theme).art
  const cover = await banner(
    i,
    kind,
    variant,
    layoutFor(i, today, kind, variant),
    src,
    isGraphic(pick) ? pick : undefined,
  )
  // Reuse one image in the article and as the cover, allowing storage dedup.
  const hero = imageNode(cover, i.name + ' · ' + formats(i)[kind], 100, pick ? [pick] : undefined)
  return compose(i, today, kind, variant, hero, cover)
}
