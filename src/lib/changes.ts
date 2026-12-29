import { bodyOf, nodeText, type Article, type Node } from '../content/article'
import {
  arrangements,
  bodyModes,
  bodyCards,
  byTheme,
  fontLabels,
  frames,
  headings,
  quotes,
  rules,
  titleCards,
  transitions,
  type Layout,
} from '../content/themes'

const fields = {
  title: '标题',
  author: '作者',
  date: '日期',
  digest: '摘要',
  cover: '封面与来源',
  settings: '全局版式',
}
export type Field = keyof typeof fields
type Unit = { nodes: Node[]; start: number; text: string; images: string[]; anchor: string; style: string }
export type Change = {
  field: Field | 'body'
  label: string
  start: number
  size: number
  old: Node[]
  current: Node[]
  before: string
  after: string
  was: string[]
  now: string[]
}
function canonical(v: unknown, bin: (s: string) => number): unknown {
  if (Array.isArray(v)) return v.map((x) => canonical(x, bin))
  if (v && typeof v === 'object') {
    const entries = Object.entries(v)
      .filter(
        ([key, entry]) =>
          entry != null &&
          // ProseMirror fills unused attributes with null on the first edit.
          !(key === 'attrs' && typeof entry === 'object' && Object.values(entry).every((v) => v == null)),
      )
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return Object.fromEntries(entries.map(([k, entry]) => [k, canonical(entry, bin)]))
  }
  return typeof v === 'string' && v.length > 192 ? ['long', bin(v)] : v
}
function units(a: Article, bin: (s: string) => number) {
  const all = a.body.content ?? []
  const list: Unit[] = []
  for (let i = 0; i < all.length;) {
    const start = i
    const band = all[i].attrs?.pcBand
    ++i
    // Restoring half a managed header could orphan the rest of its marker.
    if (band) while (all[i]?.attrs?.pcBand === band) ++i
    const nodes = all.slice(start, i)
    const text = nodes.map(nodeText).join('\n')
    const images: string[] = []
    function visit(n: Node) {
      if (n.type === 'image' && typeof n.attrs?.src === 'string') images.push(n.attrs.src)
      n.content?.forEach(visit)
    }
    nodes.forEach(visit)
    const marker = band ? String(band).split(':')[0] : ''
    const anchor = JSON.stringify([marker, text ? bin(text) : nodes[0].type, images.map(bin)])
    list.push({ nodes, start, text, images, anchor, style: JSON.stringify(canonical(nodes, bin)) })
  }
  return list
}
// Trim unchanged edges first. The middle uses bounded LCS alignment to cope
// with inserted paragraphs and repeated phrases. Very large unmatched runs
// remain one selectable change instead of allocating an unbounded matrix.
function align(previous: Unit[], current: Unit[]) {
  const matches: [number, number][] = []
  let i = 0,
    j = 0,
    n = previous.length,
    m = current.length
  const identical = (a: number, b: number) => previous[a].anchor === current[b].anchor
  while (i < n && j < m && identical(i, j)) matches.push([i++, j++])
  const suffix: [number, number][] = []
  while (n > i && m > j && identical(n - 1, m - 1)) suffix.push([--n, --m])
  const width = m - j + 1,
    height = n - i + 1
  if (width * height <= 1_200_000 && i < n && j < m) {
    const matrix = new Uint16Array(width * height)
    for (let r = height - 2; r >= 0; --r)
      for (let c = width - 2; c >= 0; --c) {
        const at = r * width + c
        matrix[at] = identical(i + r, j + c)
          ? matrix[at + width + 1] + 1
          : Math.max(matrix[at + width], matrix[at + 1])
      }
    let r = 0,
      c = 0
    while (i + r < n && j + c < m) {
      const at = r * width + c
      if (identical(i + r, j + c)) {
        matches.push([i + r, j + c])
        r++
        c++
      } else if (matrix[at + width] >= matrix[at + 1]) r++
      else c++
    }
  }
  return matches.concat(suffix.reverse(), [[previous.length, current.length]])
}
const layoutLabels: Record<keyof Layout, string> = {
  bodyMode: '正文处理',
  arrangement: '图文布局',
  ornaments: '主题装饰',
  customTitle: '自选主标题',
  customChapter: '自选章节卡片',
  theme: '模板',
  titleCard: '主标题卡片',
  chapterCard: '章节卡片',
  bodyCard: '正文卡片',
  imageFrame: '相框',
  transition: '自动分隔',
  color: '正文色',
  page: '纸张',
  accent: '主题色',
  font: '字体',
  size: '字号',
  leading: '行距',
  tracking: '字距',
  spacing: '段距',
  inset: '页边距',
  indent: '首行缩进',
  align: '对齐',
  radius: '圆角',
  heading: '标题样式',
  headingSize: '标题字号',
  quote: '引用',
  rule: '分隔线',
  numbering: '编号',
  imageGap: '图间距',
  titleAlign: '大标题对齐',
  titleFont: '大标题字体',
}
const layoutUnits: Record<string, string> = {
  left: '左对齐',
  right: '右对齐',
  justify: '两端对齐',
  center: '居中',
  decimal: '数字',
  chinese: '中文',
  letter: '字母',
  none: '无',
  true: '开',
  false: '关',
}
const decorationLabels: Partial<Record<keyof Layout, Record<string, string>>> = {
  bodyMode: bodyModes,
  arrangement: arrangements,
  titleCard: titleCards,
  chapterCard: titleCards,
  bodyCard: bodyCards,
  imageFrame: frames,
  transition: transitions,
}
function explain(s: Layout, other: Layout) {
  return (Object.keys(layoutLabels) as (keyof Layout)[])
    .filter((k) => s[k] !== other[k])
    .map((k) => {
      const v = s[k]
      const word =
        k === 'theme'
          ? byTheme(s.theme).name
          : k === 'font' || k === 'titleFont'
            ? fontLabels[s[k]]
            : k === 'heading'
              ? headings[s.heading]
              : k === 'quote'
                ? quotes[s.quote]
                : k === 'rule'
                  ? rules[s.rule]
                  : (decorationLabels[k]?.[String(v)] ?? layoutUnits[String(v)] ?? String(v))
      return layoutLabels[k] + ' ' + word
    })
    .join(' · ')
}
function describe(a: Article, key: Field, b: Article) {
  if (key === 'settings') return explain(a.settings, b.settings)
  if (key === 'cover')
    return a.cover ? a.coverCredits?.map((c) => c.title).join(' · ') || '自备封面' : '无封面'
  return a[key] ?? ''
}
const kinds: Record<string, string> = {
  paragraph: '正文',
  heading: '标题',
  image: '配图',
  photoSet: '组图',
  table: '表格',
  blockquote: '引用',
  horizontalRule: '分隔线',
  codeBlock: '代码',
  orderedList: '有序列表',
  bulletList: '列表',
}
function summary(rows: Unit[]) {
  return rows
    .map(
      (u) =>
        u.text ||
        u.nodes
          .map((n) => (n.type === 'image' && n.attrs?.alt) || kinds[n.type ?? ''] || '内容块')
          .join(' · '),
    )
    .join('\n')
}
export function differences(earlier: Article, current: Article): Change[] {
  const values = new Map<string, number>()
  function bin(s: string) {
    if (!values.has(s)) values.set(s, values.size)
    return values.get(s)!
  }
  const changes: Change[] = []
  for (const field of Object.keys(fields) as Field[]) {
    const value = (a: Article) =>
      field === 'cover' ? [a.cover || '', a.coverCredits ?? []] : (a[field] ?? '')
    if (JSON.stringify(canonical(value(earlier), bin)) === JSON.stringify(canonical(value(current), bin)))
      continue
    changes.push({
      field,
      label: fields[field],
      start: 0,
      size: 0,
      old: [],
      current: [],
      before: describe(earlier, field, current),
      after: describe(current, field, earlier),
      was: field === 'cover' && earlier.cover ? [earlier.cover] : [],
      now: field === 'cover' && current.cover ? [current.cover] : [],
    })
  }
  const left = units(earlier, bin),
    right = units(current, bin)
  const add = (was: Unit[], now: Unit[], idx: number, style = false) => {
    if (!was.length && !now.length) return
    const old = was.flatMap((x) => x.nodes),
      recent = now.flatMap((x) => x.nodes)
    const start = right[idx]?.start ?? current.body.content?.length ?? 0
    const oldImg = was.flatMap((x) => x.images),
      newImg = now.flatMap((x) => x.images)
    const band = old[0]?.attrs?.pcBand ?? recent[0]?.attrs?.pcBand
    const label = band
      ? String(band).startsWith('header:')
        ? '固定开头'
        : '固定结尾'
      : !was.length
        ? '新增加的内容'
        : !now.length
          ? '已删内容'
          : style
            ? '局部格式或属性'
            : oldImg.length || newImg.length
              ? '图文变化'
              : '段落改写'
    changes.push({
      field: 'body',
      label,
      start,
      size: recent.length,
      old,
      current: recent,
      before: summary(was),
      after: summary(now),
      was: oldImg,
      now: newImg,
    })
  }
  let i = 0,
    j = 0
  for (const [l, r] of align(left, right)) {
    if (j === r && l - i <= 200) {
      for (let k = i; k < l; k++) add([left[k]], [], j)
    } else if (i === l && r - j <= 200) {
      for (let k = j; k < r; k++) add([], [right[k]], k)
    } else if (l - i === r - j && l - i <= 200) {
      for (let k = 0; k < l - i; k++) add([left[i + k]], [right[j + k]], j + k)
    } else add(left.slice(i, l), right.slice(j, r), j)
    if (l < left.length && r < right.length && left[l].style !== right[r].style)
      add([left[l]], [right[r]], r, true)
    i = l + 1
    j = r + 1
  }
  return changes
}
export function restoreChanges(
  earlier: Article,
  current: Article,
  changes: Change[],
  selected: ReadonlySet<number>,
) {
  if (!selected.size) return current
  let nodes = [...(current.body.content ?? [])]
  const next = { ...current }
  // Reverse order also handles inserting an old row just before a formatted row.
  for (let i = changes.length - 1; i >= 0; --i) {
    if (!selected.has(i)) continue
    const change = changes[i],
      key = change.field
    if (key === 'body') {
      if (change.old.length > 4096)
        nodes = nodes.slice(0, change.start).concat(change.old, nodes.slice(change.start + change.size))
      else nodes.splice(change.start, change.size, ...change.old)
    } else if (key === 'cover') {
      next.cover = earlier.cover
      next.coverCredits = earlier.coverCredits
    } else if (key === 'settings') next.settings = earlier.settings
    else if (key === 'digest') next.digest = earlier.digest
    else next[key] = earlier[key]
  }
  next.body = bodyOf(nodes)
  if (new TextEncoder().encode(JSON.stringify(next)).byteLength > 24 * 1024 * 1024 - 8192)
    throw Error('恢复后的稿件超过 24 MiB，请少选一些图片')
  return next
}
