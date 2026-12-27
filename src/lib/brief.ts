import { type Article } from '../content/article'
import { mix } from '../content/themes'
import { type CoverRecipe, prepareCover, paintCover, styleCover, coverCredits } from './cover'
import { suggestDispatch } from './dispatch'
import { matchCovers, localCards, type PhotoCard } from '../inspiration/match'
import { loadCard } from '../inspiration/stockClient'

export type Brief = {
  article: Article
  design?: CoverRecipe
  digestCount: number
  coverCount: number
  source: string
  warning?: string
}
export function pickDigest(a: Article, n = 0) {
  if (a.digest?.trim()) return { digest: a.digest, count: 0 }
  const choices = suggestDispatch(a).digests
  return { digest: choices[n % choices.length]?.value, count: choices.length }
}
export function titleCard(a: Article): CoverRecipe {
  const layout = styleCover(a, 'journal')
  // No subject match. Use paper, a rule and the author's own title.
  const main = layout.layers.find((x) => x.bind === 'title')!
  const label = layout.layers.find((x) => x.bind && x.bind !== 'title')
  const bar = layout.layers[1]
  return {
    choice: '235',
    shade: 0,
    bg: '',
    paper: mix(a.settings.accent, 0.1),
    focusX: 50,
    focusY: 50,
    layers: [
      { ...bar, x: 50, y: 50, height: 88, size: 95, ink: '#ffffff', opacity: 85 },
      { ...bar, id: layout.layers[0].id, x: 11, y: 19, size: 8, height: 1.5 },
      { ...main, x: 7, y: 51, maxWidth: 86, maxHeight: 48, size: 87 },
      ...(label ? [{ ...label, x: 7, y: 82, maxWidth: 86, ink: '#435061' }] : []),
    ],
  }
}
export async function prepareBrief(
  a: Article,
  options: { cc0?: boolean; cards?: PhotoCard[]; digest?: number; cover?: number; overlay?: boolean } = {},
): Promise<Brief> {
  const { digest, count } = pickDigest(a, options.digest)
  const article = digest && digest !== a.digest ? { ...a, digest } : a
  const result = { article, digestCount: count, coverCount: 0, source: '' }
  if (a.cover || !a.title.trim() || /\{\{[^{}\n]+\}\}/.test(a.title)) return result
  // Covers are often shared without the byline under the body image. Only
  // accept CC0 and in-house designs for automatically generated thumbnails.
  const choices = matchCovers(a, options.cards ?? localCards, { cc0: options.cc0, noCredit: true, limit: 4 })
  const selected = choices[(options.cover ?? 0) % (choices.length + 1)]?.card
  const images = new Map<string, HTMLImageElement>()
  let design = titleCard(a),
    warning = '',
    source = '纯文字封面'
  if (selected) {
    try {
      const bg = await loadCard(selected)
      const image: CoverRecipe = {
        choice: '235',
        ...styleCover(a, options.overlay ? 'poster' : 'photo'),
        bg,
        credits: [selected.source],
        focusX: 50,
        focusY: 50,
      }
      await prepareCover(image, images)
      design = image
      source = selected.label
    } catch {
      warning = '配图未能载入，已用标题设计封面。'
    }
  }
  const canvas = document.createElement('canvas')
  paintCover(canvas, design, images)
  const cover = canvas.toDataURL('image/jpeg', 0.93)
  if (!cover.startsWith('data:image/jpeg')) throw Error('封面生成失败，请关闭一键备稿后重试')
  return {
    ...result,
    design,
    article: { ...article, cover, coverCredits: coverCredits(design) },
    source,
    warning,
    coverCount: choices.length + 1,
  }
}
