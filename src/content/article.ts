import { cleanCredits, checkedCredits, type PictureSource } from '../inspiration/sources.ts'
import type { JSONContent as Node } from '@tiptap/core'
import { defaults, cleanSettings, themes, type Layout } from './themes.ts'
export type { Node }
export type Meta = {
  title: string
  author: string
  date: string
  settings: Layout
  cover?: string
  coverCredits?: PictureSource[]
  digest?: string
}
export type Article = Meta & { body: Node }
export type Draft = Article & { id: string; rev: number; updated: number }
export type Card = Pick<Draft, 'id' | 'title' | 'author' | 'rev' | 'updated'> & {
  words: number
  summary: string
  accent: string
}
export type Version = { id: number; created: number; label: string; title: string }
export const text = (value: string, bold = false): Node => ({
  type: 'text',
  text: value,
  ...(bold ? { marks: [{ type: 'bold' }] } : {}),
})
export const para = (value: string, variant?: string): Node => ({
  type: 'paragraph',
  ...(variant ? { attrs: { variant } } : {}),
  ...(value ? { content: [text(value)] } : {}),
})
export const titleNode = (value: string, level = 2, variant?: string): Node => ({
  type: 'heading',
  attrs: { level, variant },
  content: [text(value)],
})
export const quoteNode = (value: string, variant?: string): Node => ({
  type: 'blockquote',
  attrs: { variant },
  content: [para(value)],
})
export const imageNode = (src: string, alt = '', percent = 100, credits?: PictureSource[]): Node => ({
  type: 'image',
  attrs: { src, alt, percent, ...(credits?.length ? { credits } : {}) },
})
export const divider = (variant?: string): Node => ({ type: 'horizontalRule', attrs: { variant } })
export const bodyOf = (content: Node[]): Node => ({
  type: 'doc',
  content: content.length ? content : [para('')],
})
export function nodeText(node: Node): string {
  if (node.type === 'photoSet')
    return (node.content ?? [])
      .map((p) => p.attrs?.caption)
      .filter((c) => typeof c === 'string' && c.trim())
      .join('\n')
  if (node.type === 'hardBreak') return '\n'
  if (node.type === 'text') return node.text ?? ''
  return (node.content ?? [])
    .map(nodeText)
    .join(
      [
        'doc',
        'blockquote',
        'table',
        'tableRow',
        'tableCell',
        'tableHeader',
        'bulletList',
        'listItem',
        'orderedList',
      ].includes(node.type ?? '')
        ? '\n'
        : '',
    )
}
export const wordCount = (s: string) =>
  s.match(
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[a-zA-Z0-9]+|[\p{L}\p{N}]/gu,
  )?.length ?? 0
export function measure(body: Node) {
  const raw = nodeText(body)
  const words = wordCount(raw)
  let images = 0,
    external = 0,
    headings = 0,
    links = 0
  function visit(n: Node) {
    if (n.type === 'image') {
      images++
      if (/^https?:/i.test(n.attrs?.src)) external++
    }
    if (n.type === 'heading') headings++
    if (n.marks?.some((m) => m.type === 'link')) links++
    n.content?.forEach(visit)
  }
  visit(body)
  return {
    words,
    images,
    external,
    headings,
    links,
    minutes: Math.max(1, Math.ceil(words / 360)),
    summary: raw.replace(/\s+/g, ' ').trim().slice(0, 75),
  }
}
export function card(d: Draft): Card {
  const { id, title, author, rev, updated } = d
  const { words, summary } = measure(d.body)
  return { id, title, author, rev, updated, words, summary, accent: d.settings.accent }
}
export function blank(): Article {
  return { title: '', author: '', date: '', settings: { ...defaults }, body: bodyOf([]) }
}
export const demo = (): Article => ({
  title: '去山野，找回生活的松弛感',
  author: '纸鹤编辑部',
  date: '2026年5月16日',
  settings: { ...defaults },
  body: bodyOf([
    imageNode('/art/hill.jpg', '通往山顶的路，远处是湖泊和群山'),
    para(
      '周六早上七点，闹钟还没响，我就醒了。窗外是一片难得的晴空。于是，往背包里塞了两个橘子、一瓶水，坐上了开往山里的第一班车。',
    ),
    titleNode('沿着风，走一条小路'),
    {
      type: 'paragraph',
      content: [
        text('下车的地方没有路牌。卖茶叶的阿姨指了指屋后，说顺着溪水往上走，听见风声就快到了。她还叮嘱我，'),
        text('别急着赶路，沿途也有风景。', true),
      ],
    },
    para(
      '石阶上长了厚厚的青苔。每走几步，就有一只小蜥蜴从脚边窜过去，钻进草丛里。我蹲下来等了好久，它又探出一颗脑袋。',
    ),
    quoteNode('在山里，时间有了别的刻度。是树影挪过一块石头，是一朵云慢慢翻过山脊。'),
    titleNode('给自己一段空白'),
    para(
      '走到半山腰，手机只剩一格信号。我索性关掉导航，在松树底下坐了下来。风从湖面吹过来，带着一点湿润的凉意。',
    ),
    para(
      '旁边有一家人正在野餐。小女孩捡了几颗松果，郑重其事地排成一列。过了一会儿，她分给我最小的那颗。我回赠了她一个橘子。',
    ),
    divider(),
    titleNode('把一点山风带回家'),
    para('回程的公交车上，我在车票背面写下了三件事。'),
    {
      type: 'bulletList',
      content: [
        '给阳台上的薄荷换一个大一点的盆。',
        '吃饭的时候，把手机放到够不着的地方。',
        '给下一个周六留白。',
      ].map((t) => ({ type: 'listItem', content: [para(t)] })),
    },
    para('那颗松果现在放在我的书桌上。每次看到它，我都会想起那个没有安排的下午。'),
    divider('end'),
  ]),
})
export const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, '0')).join('')
export function asDraft(a: Article): Draft {
  return { ...a, id: uid(), rev: 0, updated: Date.now() }
}
export function toDocument(a: Article): Node {
  return {
    type: 'doc',
    attrs: {
      title: a.title,
      author: a.author,
      date: a.date,
      settings: a.settings,
      cover: a.cover ?? '',
      coverCredits: cleanCredits(a.coverCredits),
      digest: a.digest ?? '',
    },
    content: a.body.content,
  }
}
export function fromDocument(node: Node): Article {
  const {
    title = '',
    author = '',
    date = '',
    settings = defaults,
    cover = '',
    coverCredits = [],
    digest = '',
  } = node.attrs ?? {}
  return {
    title,
    author,
    date,
    settings,
    cover,
    ...(cover && coverCredits?.length ? { coverCredits: cleanCredits(coverCredits) } : {}),
    digest,
    body: bodyOf(node.content ?? []),
  }
}
export const safeImage = (s: unknown): s is string =>
  typeof s === 'string' &&
  (themes.some((t) => s === t.art) ||
    /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/]+=*$/i.test(s) ||
    /^https:\/\/[^\s"'<>]+$/i.test(s))
export const safeCover = (s: unknown): s is string => safeImage(s) && !/^https:|^data:image\/gif/i.test(s)
export const safeLink = (s: unknown): s is string =>
  typeof s === 'string' && /^(?:https?:\/\/|mailto:|tel:)[^\s<>"']+$/i.test(s)
export const cleanTitle = (s: unknown, len = 150) => (typeof s === 'string' ? s.slice(0, len) : '')
export function normalize(a: Article): Article {
  if (!a || a.body?.type !== 'doc' || !Array.isArray(a.body.content) || !a.settings)
    throw Error('文件缺少完整的文章结构')
  return {
    title: cleanTitle(a.title, 300),
    author: cleanTitle(a.author, 80),
    date: cleanTitle(a.date, 40),
    cover: safeCover(a.cover) ? a.cover : '',
    ...(safeCover(a.cover) && a.coverCredits?.length ? { coverCredits: checkedCredits(a.coverCredits) } : {}),
    digest: cleanTitle(a.digest, 120),
    settings: cleanSettings(a.settings),
    body: a.body,
  }
}
