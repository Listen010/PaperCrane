import { nodeText, type Article } from '../content/article'
import { numbered } from './styles'

export type Candidate = { label: string; value: string }
export type Suggestions = { titles: Candidate[]; digests: Candidate[] }
const clean = (v: string) => v.replace(/\s+/g, ' ').trim()
const extract = (v: string, n = 112) => {
  if (v.length <= n) return v
  const head = v.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/, '')
  const end = Math.max(head.lastIndexOf('。'), head.lastIndexOf('！'), head.lastIndexOf('？'))
  return end > n * 0.42 ? head.slice(0, end + 1) : head.trimEnd() + '…'
}
const usable = (value: string) =>
  value.length > 2 && !/\{\{|https?:\/\/|请补图|点击编辑|在这里输入|扫码关注|长按识别/.test(value)
function add(rows: Candidate[], label: string, value: string, max: number) {
  const text = clean(value)
  if (usable(text) && text.length <= max && !rows.some((x) => x.value === text))
    rows.push({ label, value: text })
}
export function excerptRows(a: Article) {
  return (a.body.content ?? [])
    .filter(
      (n) =>
        !n.attrs?.pcBand &&
        ['paragraph', 'blockquote', 'heading', 'bulletList', 'orderedList'].includes(n.type ?? '') &&
        !['tag', 'sign', 'caption'].includes(n.attrs?.variant),
    )
    .map((n) => ({ type: n.type, value: clean(nodeText(n)), intro: n.attrs?.variant === 'intro' }))
    .filter((r) => usable(r.value))
}
const storyHead = (v: string) =>
  v
    .replace(numbered, '')
    .replace(/^[ 、.．：:）\-—]+/, '')
    .trim()
// Extractive suggestions remain available without a model. No new facts,
// guessed metrics or quoted speakers are introduced by the local ranking.
export function suggestDispatch(a: Article): Suggestions {
  const rows = excerptRows(a)
  const headings = rows
    .filter((r) => r.type === 'heading')
    .map((r) => storyHead(r.value))
    .filter(usable)
  const body = rows.filter((r) => r.type !== 'heading')
  const titles: Candidate[] = [],
    digests: Candidate[] = []
  const source = clean(a.title)
  if (source.length > 16) {
    const chunks = source
      .split(/[|｜：:，。!?！？—]/u)
      .map(clean)
      .filter((s) => s.length >= 8 && s.length <= 32)
    if (chunks.length > 1 || chunks[0] !== source) add(titles, '精简标题', chunks[0] ?? '', 32)
  }
  const summary = headings.slice(0, 4).join(' · ')
  if (headings.length > 1) add(digests, '章节导读', extract('本期看点　' + summary), 120)
  if (body.length) {
    const first = body.find((r) => r.intro)?.value ?? body[0].value
    add(digests, '导语摘录', extract(first), 120)
    const tokens = new Set(
      (source + ' ' + headings.join(' ')).match(/[\p{Script=Han}]{2}|[a-zA-Z]{3,}/gu) ?? [],
    )
    const lines = body
      .slice(0, 200)
      .flatMap(
        (r, i) =>
          r.value
            .slice(0, 1600)
            .match(/[^。！？]+(?:[。！？]+[”」]?|$)/g)
            ?.map((value) => ({ value, i, quote: r.type === 'blockquote' })) ?? [],
      )
      .filter((r) => r.value.length >= 12 && r.value.length <= 108)
      .map((r) => ({
        ...r,
        score:
          (r.quote ? 8 : 0) +
          Math.min(4, r.value.length / 12) +
          Math.min(6, [...tokens].slice(0, 150).filter((t) => r.value.includes(t)).length) * 2,
      }))
      .sort((a, b) => b.score - a.score || a.i - b.i)
    for (const { value, quote } of lines) {
      if (digests.length >= 3) break
      add(digests, quote ? '文中引语' : '原文摘句', value, 120)
    }
    if (!headings.length) {
      for (const r of lines) {
        if (titles.length >= 2) break
        if (r.value.length <= 32 && !r.quote) add(titles, '文中摘句', r.value.replace(/。$/, ''), 32)
      }
    }
  }
  const alternatives = headings.filter((h) => h !== source && h.length <= 32)
  const concise = alternatives.find(
    (h) => h.length >= 5 && !/^(概述|总结|背景|活动详情|报名方式|注意事项|联系方式)$/.test(h),
  )
  if (concise) add(titles, '章节摘题', concise, 32)
  const other = alternatives.find((h) => h !== concise && h.length >= 4 && h.length + source.length <= 31)
  if (source && other) add(titles, '主副题', source + '｜' + other, 32)
  const pair = alternatives.filter((h) => h.length >= 4).slice(-2)
  if (pair.length === 2 && pair.join('').length <= 31) add(titles, '双标题', pair.join('，'), 32)
  for (const h of alternatives) {
    if (titles.length >= 3) break
    add(titles, '章节摘题', h, 32)
  }
  titles.splice(3)
  return { titles, digests }
}
export function parseSuggestions(raw: unknown, input: string): Suggestions {
  const titles: Candidate[] = [],
    digests: Candidate[] = []
  const numbers = (text: string) => text.normalize('NFKC').match(/[+-]?\d+(?:[.,]\d+)*%?/g) ?? []
  const facts = new Set(numbers(input))
  const data = raw as { titles?: unknown[]; digests?: unknown[] }
  for (const [list, target, limit] of [
    [data?.titles, titles, 32],
    [data?.digests, digests, 120],
  ] as const) {
    if (!Array.isArray(list)) continue
    for (const value of list.slice(0, 6)) {
      if (typeof value !== 'string' || /[<>{}\x60]|https?:\/\/|!\[|\]\(/.test(value)) continue
      if (numbers(value).some((n) => !facts.has(n))) continue
      add(target, '模型建议', value, limit)
      if (target.length === 3) break
    }
  }
  if (!titles.length && !digests.length) throw Error('未收到可用的标题或摘要，已保留原稿与本地候选。')
  return { titles, digests }
}
