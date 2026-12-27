// Pure, versioned metadata. The B/S server can verify credits without
// installing either design package or loading the artwork.
import { glyphs } from './glyphs.ts'
export const graphicNames = { iconpark: '字节跳动 IconPark', tdesign: '腾讯 TDesign' }
export type Brand = keyof typeof graphicNames
export type Look = 'picture' | 'divider' | 'sticker'
export const looks = { picture: '主题插画', divider: '分隔图', sticker: '贴纸' }
export const palettes = [
  // label, ink, paper, mid, accent, highlight
  ['朱砂', '#872b2e', '#fff1d6', '#ef6752', '#f8ba54', '#fff9eb'],
  ['湖蓝', '#123963', '#d4edf7', '#388bce', '#ffb547', '#fff9e7'],
  ['松绿', '#144b44', '#def0db', '#3c9a78', '#ffb04e', '#fff8df'],
  ['鸢尾', '#483576', '#ece3fa', '#9573da', '#ffa982', '#fff7eb'],
  ['柿橙', '#75382a', '#ffe9cb', '#e98438', '#eab43e', '#fff7e7'],
  ['桃花', '#812c54', '#ffdfed', '#e76c96', '#efad51', '#fff7ef'],
  ['青黛', '#142e44', '#dae6e9', '#517c92', '#e27c57', '#fffbea'],
  ['金桂', '#654318', '#fbefba', '#dda632', '#e2724e', '#fff9ee'],
] as const
export type Glyph = { provider: Brand; id: string; title: string; group: string; maker: string; tags: string }
export type Graphic = Pick<Glyph, 'provider' | 'id' | 'title' | 'maker'> & {
  license: 'Apache-2.0' | 'MIT'
  checked: string
  look: Look
  tint: number
}
export const glyphList: Glyph[] = glyphs.map(([provider, id, title, group, maker, tags]) => ({
  provider: provider as Brand,
  id,
  title,
  group,
  maker,
  tags,
}))
export const glyphMap = new Map(glyphList.map((g) => [g.provider + '-' + g.id, g]))
export const isGraphic = (a: unknown): a is Graphic => {
  const provider = (a as Graphic | undefined)?.provider
  return provider === 'iconpark' || provider === 'tdesign'
}
export const graphicPage = (p: Brand) =>
  p === 'iconpark' ? 'https://iconpark.oceanengine.com/' : 'https://tdesign.tencent.com/icons'
export const graphicVersion = (p: Brand) =>
  p === 'iconpark' ? '@icon-park/svg@1.4.2' : 'tdesign-icons-svg@0.4.8'
export function design(g: Glyph, tint: number, look: Look = 'picture'): Graphic {
  return {
    provider: g.provider,
    id: g.id,
    title: g.title,
    maker: g.maker,
    license: g.provider === 'iconpark' ? 'Apache-2.0' : 'MIT',
    checked: '2026-12-26',
    tint,
    look,
  }
}
export function cleanGraphic(raw: unknown) {
  if (
    !isGraphic(raw) ||
    typeof raw.id !== 'string' ||
    typeof raw.look !== 'string' ||
    !Object.hasOwn(looks, raw.look) ||
    !Number.isSafeInteger(raw.tint) ||
    !palettes[raw.tint]
  )
    return
  const glyph = glyphMap.get(raw.provider + '-' + raw.id)
  if (!glyph) return
  const actual = design(glyph, raw.tint, raw.look)
  if (
    actual.license !== raw.license ||
    actual.title !== raw.title ||
    actual.maker !== raw.maker ||
    actual.checked !== raw.checked
  )
    return
  return actual
}
