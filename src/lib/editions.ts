import type { Schema } from '@tiptap/pm/model'
import { blank, bodyOf, nodeText, type Article, type Node } from '../content/article'
import {
  bodyCards,
  clamp,
  frames,
  headings,
  hex,
  quotes,
  rules,
  titleCards,
  type Layout,
} from '../content/themes'
import { fillFields } from './fields'
import { cleanTree } from './import'
import { colorValue } from './render'
import { inSuite } from './decoration'

export const roleNames = {
  lead: '导语',
  heading: '章节标题',
  subheading: '小标题',
  body: '正文',
  quote: '引用',
  note: '提示框',
  caption: '图注',
  photo: '单图',
  rule: '分隔线',
}
export type Part = keyof typeof roleNames
export const parts = Object.keys(roleNames) as Part[]
type Format = Record<string, string | number | boolean>
export type Edition = {
  styles: Partial<Record<Part, Format>>
  header?: Node[]
  footer?: Node[]
}
export type Picks = Partial<Record<Part, number>>
export type EditionOptions = {
  keepLocal?: boolean
  removeBands?: boolean
  header?: boolean
  footer?: boolean
  values?: ReadonlyMap<string, string>
}
export const maxBand = 8
const specs = {
  fontPx: [10, 60],
  line: [1, 4],
  space: [0, 6],
  gap: [0, 80],
  pad: [0, 60],
  percent: [5, 100],
  corner: [0, 80],
}
const allowed = ['variant', 'textAlign', 'ink', 'paper', 'indent', 'card', 'frame', ...Object.keys(specs)]
const variants: Partial<Record<Part, string[]>> = {
  heading: Object.keys(headings),
  subheading: Object.keys(headings),
  quote: Object.keys(quotes),
  rule: Object.keys(rules),
  lead: ['intro', 'pull'],
  note: ['box', 'tip', 'note'],
  caption: ['caption'],
}
function formatOf(key: Part, a: Node['attrs'] = {}): Format {
  const style: Format = {}
  if (key === 'photo' && typeof a.frame === 'string' && Object.hasOwn(frames, a.frame)) style.frame = a.frame
  const cards = ['heading', 'subheading'].includes(key)
    ? titleCards
    : ['lead', 'body', 'note', 'caption'].includes(key)
      ? bodyCards
      : null
  if (cards && typeof a.card === 'string' && Object.hasOwn(cards, a.card)) style.card = a.card
  if (variants[key]?.includes(a.variant)) style.variant = a.variant
  if (key !== 'photo' && typeof a.ink === 'string' && /^#[0-9a-f]{6}$/i.test(a.ink)) style.ink = hex(a.ink)
  if (key === 'rule') return style
  if (key !== 'photo' && typeof a.paper === 'string' && /^#[0-9a-f]{6}$/i.test(a.paper))
    style.paper = hex(a.paper)
  if (
    key !== 'quote' &&
    ['left', 'center', 'right', ...(key === 'photo' ? [] : ['justify'])].includes(a.textAlign)
  )
    style.textAlign = a.textAlign
  if (key !== 'photo' && typeof a.indent === 'boolean') style.indent = a.indent
  for (const [name, [min, max]] of Object.entries(specs)) {
    if (key === 'photo' ? !['percent', 'corner', 'gap'].includes(name) : ['percent', 'corner'].includes(name))
      continue
    if (typeof a[name] === 'number' && Number.isFinite(a[name])) style[name] = clamp(a[name], min, max, min)
  }
  return style
}
function readBand(schema: Schema, raw: unknown) {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw) || raw.length > maxBand) throw Error('样刊头尾最多各包含 8 个段落或组件')
  if (!raw.length) return undefined
  return cleanTree(schema, { type: 'doc', content: raw }, true).content
}
// Pack imports use the same node safety checks as the editor. A format can
// never supply replacement text, source URLs, marks, or arbitrary CSS.
export function readEdition(schema: Schema, raw: Edition | undefined): Edition | undefined {
  if (raw === undefined) return undefined
  if (!raw || typeof raw.styles !== 'object' || !raw.styles || Array.isArray(raw.styles))
    throw Error('样刊格式不完整')
  const styles: Edition['styles'] = {}
  for (const key of parts) {
    const x = raw.styles[key]
    if (x && typeof x === 'object' && !Array.isArray(x)) styles[key] = formatOf(key, x)
  }
  return { styles, header: readBand(schema, raw.header), footer: readBand(schema, raw.footer) }
}
export function rolesOf(nodes: Node[]) {
  let opening = true
  return nodes.map((n): Part | undefined => {
    if (n.attrs?.pcBand) return
    if (n.type === 'heading') {
      opening = false
      if (n.attrs?.level === 2) return 'heading'
      if (n.attrs?.level === 3) return 'subheading'
    }
    if (n.type === 'horizontalRule') return 'rule'
    if (n.type === 'image') return 'photo'
    if (n.type === 'blockquote') return 'quote'
    if (n.type !== 'paragraph') return
    const v = n.attrs?.variant
    if (v === 'caption') return 'caption'
    if (['box', 'tip', 'note'].includes(v)) return 'note'
    if (v && v !== 'intro' && v !== 'pull') return
    if (!n.content?.length) return
    const lead = opening || v === 'intro'
    opening = false
    if (v === 'pull' && !lead) return
    return lead ? 'lead' : 'body'
  })
}
function withoutBand(node: Node): Node {
  if (!node.attrs?.pcBand) return node
  const { pcBand: _band, ...attrs } = node.attrs
  return { ...node, attrs }
}
export function exemplars(nodes: Node[], head: number, tail: number) {
  const content = nodes.slice(head, nodes.length - tail)
  const roles = rolesOf(content)
  return roles.flatMap((key, i) => (key ? [{ key, index: i + head, n: content[i] }] : []))
}
function extract(key: Part, n: Node) {
  const style = formatOf(key, n.attrs)
  // Only an attribute shared by every text run is a paragraph-level style.
  if (['photo', 'rule', 'quote'].includes(key)) return style
  const marks = (n.content ?? [])
    .filter((x) => x.type === 'text')
    .map((x) => x.marks?.find((m) => m.type === 'textStyle')?.attrs)
  const ink = marks[0]?.color,
    size = marks[0]?.fontSize
  if (ink && marks.every((m) => m?.color === ink)) {
    const value = colorValue(ink, '')
    if (value) style.ink = value
  }
  if (typeof size === 'string' && /^\d{1,2}px$/.test(size) && marks.every((m) => m?.fontSize === size))
    style.fontPx = clamp(parseInt(size), 10, 60, 16)
  return style
}
export function captureEdition(nodes: Node[], head: number, tail: number, choices: Picks = {}): Edition {
  if (![head, tail].every((n) => Number.isInteger(n) && n >= 0 && n <= maxBand) || head + tail > nodes.length)
    throw Error('固定开头和结尾不能重叠')
  const rows = exemplars(nodes, head, tail)
  const styles: Edition['styles'] = {}
  for (const key of parts) {
    const pick = choices[key]
    if (pick === -1) continue
    const source = rows.find((r) => r.key === key && r.index === pick) ?? rows.find((r) => r.key === key)
    if (source) styles[key] = extract(key, source.n)
  }
  return {
    styles,
    ...(head ? { header: nodes.slice(0, head).map(withoutBand) } : {}),
    ...(tail ? { footer: nodes.slice(-tail).map(withoutBand) } : {}),
  }
}

function paint(n: Node, key: Part, style: Format, keep: boolean) {
  const a = n.attrs ?? {}
  if (
    keep &&
    allowed.some((k) => a[k] != null && !(k === 'variant' && ['intro', 'caption', 'note'].includes(a[k])))
  )
    return n
  const attrs = Object.fromEntries(Object.entries(a).filter(([k]) => !allowed.includes(k)))
  const props = formatOf(key, style)
  if (!props.variant && ['note', 'caption'].includes(key)) props.variant = key
  return { ...n, attrs: { ...attrs, ...props } }
}
// Include content, captions, source identities, marks and local formatting.
// Null/default attribute differences after a ProseMirror round trip are ignored.
// This is only an edit detector. Never trust management markers from a pack.
function fingerprint(nodes: Node[]) {
  const canonical = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonical)
    if (value && typeof value === 'object') {
      const entries = Object.entries(value)
        .filter(([k, v]) => k !== 'pcBand' && v != null)
        .sort(([a], [b]) => (a < b ? -1 : 1))
      return Object.fromEntries(
        entries
          .map(([k, v]) => [k, canonical(v)])
          .filter(([, v]) => typeof v !== 'object' || !v || Object.keys(v).length),
      )
    }
    return value
  }
  const raw = JSON.stringify(canonical(nodes))
  let sum = 0x811c9dc5
  for (let i = 0; i < raw.length; i++) sum = Math.imul(sum ^ raw.charCodeAt(i), 0x01000193)
  return raw.length + '-' + (sum >>> 0).toString(36)
}
type Edge = 'header' | 'footer'
function marked(nodes: Node[], edge: Edge) {
  if (!nodes.length) return []
  const pcBand = edge + ':' + nodes.length + ':' + fingerprint(nodes)
  return nodes.map((n) => ({ ...n, attrs: { ...n.attrs, pcBand } }))
}
function managed(nodes: Node[], edge: Edge) {
  const id = (edge === 'header' ? nodes[0] : nodes.at(-1))?.attrs?.pcBand
  const empty = { length: 0, changed: false }
  if (typeof id !== 'string' || !id.startsWith(edge + ':')) return empty
  const [, len, stamp] = id.split(':')
  if (!/^[1-8]$/.test(len)) return empty
  const chunk = edge === 'header' ? nodes.slice(0, +len) : nodes.slice(-len)
  const changed =
    chunk.length !== +len || !chunk.every((n) => n.attrs?.pcBand === id) || fingerprint(chunk) !== stamp
  return { length: changed ? 0 : +len, changed }
}
export function editionFields(a: Article) {
  return new Map([
    ['标题', a.title],
    ['作者', a.author],
    ['日期', a.date],
    ['摘要', a.digest ?? ''],
  ])
}
function fillBand(nodes: Node[] | undefined, values: ReadonlyMap<string, string>) {
  if (!nodes?.length) return []
  return fillFields({ ...blank(), body: bodyOf(nodes) }, values).body.content ?? []
}
export function applyEdition(a: Article, layout: Layout, edition?: Edition, options: EditionOptions = {}) {
  const before = a.body.content ?? []
  const head = managed(before, 'header'),
    tail = managed(before, 'footer')
  const alerts: string[] = []
  const values = new Map([...editionFields(a), ...(options.values ?? [])])
  let middle = before.slice(head.length, before.length - tail.length)
  function edge(which: Edge) {
    const status = which === 'header' ? head : tail
    const old =
      which === 'header' ? before.slice(0, status.length) : before.slice(before.length - status.length)
    const template = edition?.[which]
    if (!options.removeBands && (!template?.length || options[which] === false)) return old
    if (status.changed || middle.some((n) => String(n.attrs?.pcBand).startsWith(which + ':'))) {
      alerts.push(which === 'header' ? '开头已手动改动，保留原内容' : '结尾已手动改动，保留原内容')
      return old
    }
    if (options.removeBands) return []
    const band = fillBand(template, values)
    // A sample can also be applied back to the very article it was made from.
    if (!old.length && middle.length >= band.length) {
      const chunk = which === 'header' ? middle.slice(0, band.length) : middle.slice(-band.length)
      if (fingerprint(chunk) === fingerprint(band))
        middle = which === 'header' ? middle.slice(band.length) : middle.slice(0, -band.length)
    }
    return marked(band, which)
  }
  const start = edge('header'),
    end = edge('footer')
  const keys = rolesOf(middle)
  let count = 0
  const copied = middle.map((n, i) => {
    if (!edition && !options.keepLocal) return inSuite(n)
    const key = keys[i]
    if (!key) return n
    const format = edition?.styles[key] ?? (key === 'lead' ? edition?.styles.body : undefined)
    if (!format) return n
    const next = paint(n, key, format, !!options.keepLocal)
    if (next !== n) count++
    return next
  })
  if (nodeText(bodyOf(copied)) !== nodeText(bodyOf(middle))) throw Error('样刊套版检测到原文变化，已停止')
  const article = { ...a, settings: layout, body: bodyOf([...start, ...copied, ...end]) }
  return { article, count, alerts, head: start.length, tail: end.length, middle }
}
