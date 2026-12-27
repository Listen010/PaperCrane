import { type Article, type Node, para } from '../content/article'

export const labels = {
  space: '标点旁多余空格',
  blank: '连续空段',
  invisible: '隐藏字符',
  ascii: '中文半角标点',
  width: '全角字母或数字',
  repeat: '重复标点',
  separator: '中英文间距',
  terms: '个人词表',
  placeholder: '模板待填写',
  duplicate: '相邻重复段',
  date: '日期与星期',
  pair: '成对符号',
  claim: '需核实的表述',
  length: '段落偏长',
  outer: '外链图片',
  title: '标题重复',
  longTitle: '标题较长',
  longDigest: '摘要较长',
}
export type Finding = keyof typeof labels
export type Target = 'body' | 'title' | 'digest' | 'caption' | 'date'
export type Rule = { from: string; to?: string }
export type Issue = {
  id: string
  rule: Finding
  target: Target
  path: number[]
  start: number
  stop: number
  before: string
  prev: string
  next: string
  message: string
  to?: string
  recommended: boolean
}
export function parseRules(input: string): Rule[] {
  const rules: Rule[] = []
  for (const line of input.split(/[\r\n]+/)) {
    if (!line.trim()) continue
    const [from, ...remaining] = line.split('=>')
    const source = from.trim()
    const to = remaining.join('=>').trim()
    if (!source || source.length > 48 || to.length > 72 || (remaining.length && !to))
      throw Error('每行填写一个词，或使用“原词 => 新词”。原词最多 48 字，新词最多 72 字。')
    if (source === to || rules.some((r) => r.from === source))
      throw Error('词表有重复的词或替换前后相同，请检查“' + source + '”')
    rules.push({ from: source, ...(to ? { to } : {}) })
  }
  if (rules.length > 80) throw Error('个人词表最多 80 行')
  return rules.sort((a, b) => b.from.length - a.from.length)
}

const han = /\p{Script=Han}/u
const punct: Record<string, string> = { ',': '，', '!': '！', '?': '？', ';': '；', ':': '：', '.': '。' }
const weekdays = '日一二三四五六'
const maxIssues = 800
const protectedText =
  /(?:https?:\/\/|www\.)[^\s\u3000-\u303f\uff00-\uffef\p{Script=Han}]+|[\w.+-]+@[\w.-]+\.[\w-]+|\{\{[^{}\n]{1,80}\}\}|`[^`\n]+`|[a-zA-Z]:[\\/][^\s，。！]+/giu
// Work in UTF-16 offsets, the same coordinate system as text nodes in
// ProseMirror. Hard breaks occupy one position. Never edit a code or link run.
function textOf(n: Node) {
  return (n.content ?? []).map((c) => (c.type === 'text' ? c.text : '\n')).join('')
}
function labelDate(raw: string) {
  raw = raw.replace(/[ \t]/g, '')
  const m = raw.match(/^(\d{4})[年./-](\d{1,2})[月./-](\d{1,2})/)
  if (!m) return ''
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() + 1 !== +m[2] || d.getUTCDate() !== +m[3])
    return '日历中不存在这个日期，请核对原始通知'
  const marked = raw.match(/(?:星期|周|礼拜)([一二三四五六日天])/)
  const day = weekdays[d.getUTCDay()]
  return marked && marked[1].replace('天', '日') !== day ? '公历对应周' + day + '，请核实日期或星期' : ''
}
export function scanArticle(a: Article, rules: Rule[] = []) {
  const issues: Issue[] = []
  let full = false
  function scan(
    source: string,
    target: Target,
    path: number[],
    node?: Node,
    only?: [Finding, string, boolean?],
  ) {
    if (full) return
    const mask = new Uint8Array(source.length)
    let offset = 0
    const boundaries = new Set<number>()
    if (node && target === 'body') {
      for (const c of node.content ?? []) {
        const len = c.type === 'text' ? (c.text?.length ?? 0) : 1
        if (c.type !== 'text' || c.marks?.some((m) => m.type === 'link' || m.type === 'code'))
          mask.fill(1, offset, offset + len)
        offset += len
        boundaries.add(offset)
      }
    }
    function add(
      rule: Finding,
      start: number,
      stop: number,
      message: string,
      to?: string,
      recommended = false,
    ) {
      if (issues.length >= maxIssues) {
        full = true
        return
      }
      if (!only && start !== stop && mask.subarray(start, stop).some((value) => value === 1)) return
      if (to !== undefined) {
        if (start === stop) {
          if (mask[start - 1] || mask[start]) return
        } else if (mask.subarray(start, stop).some((x) => !!x)) return
        if (!only) mask.fill(2, start, stop)
      }
      const before = source.slice(start, stop)
      issues.push({
        id: target + ':' + path.join('.') + ':' + start + ':' + rule,
        rule,
        target,
        path,
        start,
        stop,
        before: before.length > 48 ? before.slice(0, 47) + '…' : before,
        prev: (start > 18 ? '…' : '') + source.slice(Math.max(0, start - 18), start),
        next: source.slice(stop, stop + 25) + (stop + 25 < source.length ? '…' : ''),
        message,
        to,
        recommended: recommended && to !== undefined,
      })
    }
    if (only) {
      add(only[0], 0, source.length, only[1], only[2] ? '' : undefined, !!only[2])
      return
    }
    if (!source) return
    for (const m of source.matchAll(protectedText)) {
      if (m[0].startsWith('{{'))
        add('placeholder', m.index, m.index + m[0].length, '此处还有未填写的模板字段')
      mask.fill(1, m.index, m.index + m[0].length)
    }
    function each(re: RegExp, fn: (s: string, i: number, j: number) => void) {
      for (const m of source.matchAll(re)) {
        if (full) return
        fn(m[0], m.index, m.index + m[0].length)
      }
    }
    for (const { from, to } of rules) {
      let at = source.indexOf(from)
      while (at !== -1 && !full) {
        const stop = at + from.length
        // A cross-mark replacement could unintentionally remove emphasis.
        const crossed =
          !!to &&
          Array.from({ length: Math.max(0, from.length - 1) }, (_, i) => at + i + 1).some((v) =>
            boundaries.has(v),
          )
        if (!mask.subarray(at, stop).some(Boolean))
          add(
            'terms',
            at,
            stop,
            crossed ? '跨越不同文字格式，请手动确认' : to ? '按已保存的词表替换' : '这个词在个人核对清单中',
            crossed ? undefined : to,
          )
        at = source.indexOf(from, stop)
      }
    }
    each(
      /(?:19|20|21)\d{2}[ \t]*[年./-][ \t]*\d{1,2}[ \t]*[月./-][ \t]*\d{1,2}(?:[ \t]*日)?(?:[ \t]*[（(]?(?:星期|周|礼拜)[一二三四五六日天][)）]?)?/g,
      (raw, i, j) => {
        const message = labelDate(raw)
        if (message) add('date', i, j, message)
      },
    )
    each(
      /(?:请补图|点击(?:编辑|填写|替换)|在(?:这里|此)(?:输入|补充|填写)|请填写|作者署名|示例一|插入你的|待补充|待确认)/g,
      (_, i, j) => add('placeholder', i, j, '可能残留示例或编辑提示'),
    )
    each(
      /(?:全网第一|全国首创|独家首发|百分之百有效|100[%％](?:有效|治愈|成功)|绝对安全|保证盈利|零风险|史上最佳|唯一指定)/g,
      (_, i, j) => add('claim', i, j, '请核对依据与适用条件，引用原话时也请核实出处'),
    )
    if (target === 'date') return
    if (target === 'title' && Array.from(source).length > 64)
      add('longTitle', 0, source.length, '标题超过 64 字，请确认展示范围')
    if (target === 'digest' && Array.from(source).length > 120)
      add('longDigest', 0, source.length, '摘要超过 120 字，请精简')
    if (target === 'body' && source.length > 220)
      add(
        'length',
        0,
        Math.min(26, source.length),
        '本段约 ' + Array.from(source).length + ' 字，建议在转折点分段',
      )
    each(/[\u200b\ufeff]+/g, (_, i, j) => add('invisible', i, j, '移除零宽空格或字节顺序标记', '', true))
    each(/[ \t\u00a0]+(?=[，。！？：；、”’》】）])|(?<=[“‘《【（])[ \t\u00a0]+/g, (_, i, j) =>
      add('space', i, j, '去掉标点内侧空格', '', true),
    )
    each(/[，。、；：！？!?]{2,}/g, (s, i, j) => {
      if (s.split('').every((c) => c === s[0]))
        add('repeat', i, j, '可能为有意强调，确认后再合并', punct[s[0]] ?? s[0])
    })
    each(/[Ａ-Ｚａ-ｚ０-９]+/g, (s, i, j) => {
      const converted = Array.from(s, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).join('')
      add('width', i, j, '统一使用半角字母和数字', converted)
    })
    each(/[,!?:;.]/g, (s, i, j) => {
      const left = source[i - 1] ?? '',
        right = source[j] ?? ''
      if (
        !han.test(left) ||
        /[a-zA-Z0-9,.!?:;_@/%\\-]/.test(right) ||
        (s === '.' && right && !han.test(right))
      )
        return
      if (!right || han.test(right) || /[ \t”’）》\n]/.test(right))
        add('ascii', i, j, '中文语境下建议使用全角标点', punct[s])
    })
    each(/(?<=\p{Script=Han})(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])(?=\p{Script=Han})/gu, (_, i) => {
      const left = source[i - 1],
        right = source[i]
      if (
        (/\d/.test(left) &&
          /[年月日号点分秒时天周个次人个位元万亿千百届名期倍岁张条级岁本家米斤克场章部]/.test(right)) ||
        (/[第共约至从为近]/.test(left) && /\d/.test(right))
      )
        return
      if (
        /\d/.test(left + right) &&
        (/^\d{1,4}年/.test(source.slice(i, i + 5)) ||
          /\d{1,4}[年月]$/.test(source.slice(Math.max(0, i - 5), i)))
      )
        return
      add('separator', i, i, '可选排版偏好，在中文与英文或数字间加空格', ' ')
    })
    for (const [a, b] of [
      ['（', '）'],
      ['《', '》'],
      ['“', '”'],
      ['【', '】'],
      ['「', '」'],
    ]) {
      let open = 0,
        first = -1
      for (let i = 0; i < source.length; i++) {
        if (mask[i] === 1) continue
        if (source[i] === a) {
          if (!open) first = i
          open++
        }
        if (source[i] === b) {
          if (!open) {
            add('pair', i, i + 1, '本段未找到对应的“' + a + '”，请检查是否跨段')
            break
          }
          open--
        }
      }
      if (open && first >= 0) add('pair', first, first + 1, '本段没有对应的“' + b + '”，请检查是否跨段')
    }
  }
  scan(a.title, 'title', [])
  scan(a.date, 'date', [])
  scan(a.digest ?? '', 'digest', [])
  let last = '',
    empty = false,
    first = true
  function visit(node: Node, path: number[]) {
    if (full || node.type === 'codeBlock' || node.attrs?.pcBand) return
    if (node.type === 'image') {
      if (typeof node.attrs?.caption === 'string') scan(node.attrs.caption, 'caption', path)
      if (/^https:/i.test(node.attrs?.src))
        scan(node.attrs?.alt || '外链图片', 'body', path, undefined, [
          'outer',
          '请确认图片授权和可用性，微信可能过滤外链',
        ])
      return
    }
    if (node.type === 'paragraph' || node.type === 'heading') {
      const value = textOf(node),
        clean = value.trim()
      if (path.length === 1) {
        const blank =
          node.type === 'paragraph' &&
          !node.content?.length &&
          !Object.values(node.attrs ?? {}).some((x) => x != null)
        if (blank && empty)
          scan('', 'body', path, undefined, ['blank', '保留一个空段，删除后面多出的空段', true])
        empty = blank
        if (clean && first && clean === a.title.trim())
          scan(clean, 'body', path, undefined, ['title', '第一段和文章标题相同，请确认是否需要重复展示'])
        else if (clean.length >= 6 && clean === last)
          scan(clean, 'body', path, undefined, ['duplicate', '与上一段内容完全相同，请确认是否保留'])
        if (clean) {
          last = clean
          first = false
        }
      }
      scan(value, 'body', path, node)
      return
    }
    if (path.length === 1) {
      empty = false
      last = ''
    }
    node.content?.forEach((item, i) => visit(item, [...path, i]))
  }
  visit(a.body, [])
  return { issues, full }
}
type Change = Issue & { to: string }
function rewrite(source: string, changes: Change[], from = 0) {
  let out = '',
    cursor = 0
  for (const fix of changes) {
    const i = fix.start - from,
      j = fix.stop - from
    if (i < cursor || i < 0 || i >= source.length || j > source.length || j < i) continue
    out += source.slice(cursor, i) + fix.to
    cursor = j
  }
  return out + source.slice(cursor)
}
export function applyFixes(a: Article, issues: Issue[], selected: ReadonlySet<string>): Article {
  const targets = new Map<string, Change[]>()
  const key = (kind: Target, path: number[]) => kind + ':' + path.join('.')
  for (const issue of issues) {
    if (!selected.has(issue.id) || issue.to === undefined) continue
    const id = key(issue.target, issue.path)
    const changes = targets.get(id) ?? []
    changes.push(issue as Change)
    targets.set(id, changes)
  }
  for (const rows of targets.values()) rows.sort((a, b) => a.start - b.start || a.stop - b.stop)
  function visit(n: Node, path: number[]): Node[] {
    const list = targets.get(key('body', path)) ?? []
    if (path.length === 1 && list.some((f) => f.rule === 'blank')) return []
    if (n.type === 'image') {
      const edits = targets.get(key('caption', path))
      if (!edits || !n.attrs?.caption) return [n]
      const caption = rewrite(n.attrs.caption, edits)
      if (caption.length > 160) throw Error('修改后的图注超过 160 字，请减少所选项')
      return [{ ...n, attrs: { ...n.attrs, caption } }]
    }
    if (!n.content || n.type === 'codeBlock') return [n]
    if (n.type === 'paragraph' || n.type === 'heading') {
      if (!list.length) return [n]
      let offset = 0
      const content = n.content.flatMap((child) => {
        const start = offset
        offset += child.type === 'text' ? (child.text?.length ?? 0) : 1
        if (child.type !== 'text' || !child.text) return [child]
        // Clip multi-run normalizations without moving styles to adjoining
        // content. Hand-written replacements spanning marks are review-only.
        const edits = list
          .filter((f) => f.start < offset && (f.stop > start || f.start >= start))
          .map((f) => {
            const i = Math.max(f.start, start),
              j = Math.min(f.stop, offset)
            const to =
              f.stop - f.start === f.to.length
                ? f.to.slice(i - f.start, j - f.start)
                : i === f.start
                  ? f.to
                  : ''
            return { ...f, start: i, stop: j, to }
          })
        const text = rewrite(child.text, edits, start)
        return text ? [{ ...child, text }] : []
      })
      return [{ ...n, content }]
    }
    return [{ ...n, content: n.content.flatMap((c, i) => visit(c, [...path, i])) }]
  }
  const title = rewrite(a.title, targets.get(key('title', [])) ?? [])
  const digest = rewrite(a.digest ?? '', targets.get(key('digest', [])) ?? [])
  if (title.length > 300 || digest.length > 120) throw Error('修改后的标题或摘要过长，请减少所选项')
  const body = visit(a.body, [])[0]
  if (!body.content?.length) body.content = [para('')]
  return { ...a, title, digest, body }
}
