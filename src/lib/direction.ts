import { byTheme, fonts, hex, mix, type Layout } from '../content/themes.ts'
import { titlePaint, type Flow, type Paint, type Block } from './decoration.ts'
import { measured } from './arrangement.ts'
import type { Node } from '../content/article.ts'

// Small, text-free marks assembled with inline boxes. They accompany the real
// headline, so there is no stock slogan, fake issue number or external asset.
function box(width: number, height: number, color: string, css = '') {
  return (
    '<span style="display:inline-block;vertical-align:middle;width:' +
    width +
    'px;height:' +
    height +
    'px;background-color:' +
    color +
    ';' +
    css +
    '"></span>'
  )
}
const dot = (size: number, color: string, css = '') => box(size, size, color, 'border-radius:50%;' + css)
const bar = (w: number, color: string, css = '') => box(w, 1, color, css)
const repeat = (s: string, n: number) => s.repeat(n)

export function branded(s: Layout) {
  return (
    s.ornaments &&
    !s.customTitle &&
    s.titleCard !== 'none' &&
    byTheme(s.theme).settings.titleCard === s.titleCard
  )
}
export function masthead(s: Layout) {
  if (!branded(s)) return ''
  const c = hex(s.accent),
    soft = mix(c, 0.44),
    gold = '#f4bd59'
  const lines = (color: string) =>
    bar(34, color, 'margin-right:10px;') + dot(6, color) + bar(34, color, 'margin-left:10px;')
  const peak = (h: number, color: string) =>
    box(
      0,
      0,
      'transparent',
      'border-left:' +
        h +
        'px solid transparent;border-right:' +
        h +
        'px solid transparent;border-bottom:' +
        h +
        'px solid ' +
        color +
        ';vertical-align:bottom;',
    )
  const leaf = (color: string) => box(13, 11, color, 'border-radius:13px 0;')
  const icon = () => {
    switch (s.theme) {
      case 'hill':
        return peak(15, c) + peak(9, soft) + dot(7, gold, 'vertical-align:top;margin-left:3px;')
      case 'sea':
        return repeat(
          box(15, 5, 'transparent', 'border-bottom:2px solid #fff;border-radius:0 0 12px 12px;'),
          3,
        )
      case 'bloom':
        return (
          box(12, 12, soft, 'border-radius:50% 50% 0 50%;') +
          dot(7, '#ce983f', 'margin:0 3px;') +
          box(12, 12, c, 'border-radius:50% 50% 50% 0;')
        )
      case 'tower':
        return box(32, 6, gold) + box(8, 6, '#ffffff', 'margin-left:4px;')
      case 'ink':
        return (
          bar(27, soft, 'margin-right:10px;') +
          box(10, 10, '#ae392a', 'border:3px double #fff;') +
          bar(27, soft, 'margin-left:10px;')
        )
      case 'orange':
        return dot(16, c) + dot(9, gold, 'margin:0 5px;') + bar(44, c)
      case 'orbit':
        return dot(11, '#b7f9de') + bar(68, '#8c87b9', 'margin:0 5px;') + dot(5, '#fff')
      case 'dusk':
        return dot(17, c) + bar(52, soft, 'margin-left:8px;')
      case 'paper':
        return ''
      case 'book':
        return (
          repeat(dot(7, '#fff', 'margin-right:7px;border:1px solid ' + soft + ';'), 3) +
          box(49, 7, '#f4d781', 'margin-left:5px;')
        )
      case 'red':
        return lines('#ffdb87')
      case 'tea':
        return leaf(c) + leaf(soft)
      case 'mint':
        return (
          box(9, 12, c, 'border-radius:2px 5px 0 0;margin-right:2px;') +
          box(9, 12, c, 'border-radius:5px 2px 0 0;')
        )
      case 'data':
        return [8, 14, 10, 19].map((h) => box(5, h, c, 'vertical-align:bottom;margin-right:3px;')).join('')
      case 'snow':
        return repeat(box(8, 5, '#c5d6e4', 'border-radius:1px;margin:0 4px;'), 8)
      case 'pixel':
        return box(9, 9, c) + box(9, 9, '#f4cb45', 'margin:0 5px;') + box(9, 9, '#60c9b4')
    }
  }
  const mark = icon()
  return mark
    ? '<span style="display:block;font-size:0;line-height:0;letter-spacing:0;margin-bottom:10px;text-align:' +
        s.titleAlign +
        ';">' +
        mark +
        '</span>'
    : ''
}

export function mainPaint(s: Layout): Paint {
  const c = s.accent
  const original = titlePaint(s.titleCard, c)
  if (!branded(s)) return original
  const tint = mix(c, 0.07),
    line = '1px solid ' + mix(c, 0.4)
  const paper = {
    boxSizing: 'border-box',
    color: titlePaint('tab', c).color,
    backgroundColor: tint,
    padding: '18px 20px',
  }
  switch (s.theme) {
    case 'hill':
      return { ...paper, borderBottom: '2px solid ' + c, borderRadius: '14px 14px 0 0' }
    case 'sea':
      return {
        ...paper,
        backgroundColor: '#145282',
        color: '#fff',
        padding: '14px 20px 19px',
        borderBottom: '4px solid ' + mix(c, 0.58),
      }
    case 'bloom':
      return { ...paper, borderRadius: '68px 68px 12px 12px', padding: '23px 22px 18px', borderBottom: line }
    case 'tower':
      return { ...original, padding: '18px 20px', borderBottom: '0' }
    case 'ink':
      return {
        ...paper,
        padding: '12px 8px 16px',
        backgroundColor: '#faf9f3',
        borderBottom: '3px double ' + c,
      }
    case 'orange':
      return {
        ...paper,
        padding: '15px 18px',
        backgroundColor: '#fff3d6',
        border: '2px solid ' + c,
        borderBottom: '3px dashed ' + c,
        borderRadius: '18px 18px 5px 5px',
      }
    case 'orbit':
      return {
        ...paper,
        backgroundColor: '#1b1a34',
        color: '#fff',
        borderLeft: '5px solid ' + c,
        borderRadius: '0 18px 0 0',
        borderBottom: '3px solid ' + mix(c, 0.8),
      }
    case 'dusk':
      return { ...paper, backgroundColor: '#fff8ef', padding: '18px 18px 16px', borderLeft: '1px solid ' + c }
    case 'paper':
      return {
        ...paper,
        backgroundColor: mix(c, 0.045),
        padding: '16px 12px',
        borderTop: '5px solid ' + c,
        borderBottom: '1px solid ' + c,
        color: titlePaint('tab', c, false).color,
      }
    case 'book':
      return {
        ...paper,
        backgroundColor: '#fffaec',
        borderLeft: '4px double ' + softLine(c),
        borderBottom: '1px dashed ' + c,
      }
    case 'red':
      return {
        ...paper,
        backgroundColor: '#a42120',
        color: '#fff4c9',
        padding: '23px 17px',
        border: '5px double #efc477',
      }
    case 'tea':
      return {
        ...paper,
        backgroundColor: '#f9f6ec',
        borderRadius: '0 44px 0 0',
        borderTop: line,
        padding: '20px 22px',
      }
    case 'mint':
      return {
        ...paper,
        backgroundColor: mix(c, 0.115),
        borderRadius: '14px 14px 14px 0',
        borderLeft: '5px solid ' + c,
      }
    case 'data':
      return {
        ...paper,
        padding: '15px 15px 14px',
        borderTop: '5px solid ' + c,
        backgroundColor: mix(c, 0.055),
        color: titlePaint('tab', c, false).color,
        borderBottom: line,
      }
    case 'snow':
      return { ...paper, backgroundColor: '#273543', color: '#f6fbff', padding: '13px 15px 18px' }
    case 'pixel':
      return {
        ...original,
        backgroundColor: '#fff4c7',
        borderRadius: '0',
        borderWidth: '3px 7px 7px 3px',
        padding: '15px 14px',
      }
    default:
      return original
  }
}
const softLine = (c: string) => mix(c, 0.6)
export function headlineSize(s: Layout, base = 24) {
  if (!branded(s)) return base
  return (
    base +
    (['paper', 'dusk', 'orbit', 'red'].includes(s.theme)
      ? 3
      : ['book', 'data', 'mint'].includes(s.theme)
        ? -1
        : 0)
  )
}

// Chapter treatments intentionally range from naked type to a full ribbon.
// Direct overrides and imported sample styles keep the settings picked by the author.
export function chapterPaint(s: Layout, n: Block, base: Paint, depth: number): Paint {
  const a = n.attrs ?? {}
  if (
    !s.ornaments ||
    s.customChapter ||
    depth ||
    a.card != null ||
    a.variant ||
    a.level === 1 ||
    s.chapterCard === 'none' ||
    byTheme(s.theme).settings.chapterCard !== s.chapterCard
  )
    return base
  const c = s.accent
  const normal = { boxSizing: 'border-box', color: titlePaint('tab', c, false).color }
  if ((a.level ?? 2) >= 3)
    return { ...normal, padding: '1px 0 1px 10px', borderLeft: '3px solid ' + softLine(c) }
  const line = '1px solid ' + mix(c, 0.42)
  switch (s.theme) {
    case 'hill':
      return { ...normal, padding: '2px 0' }
    case 'sea':
      return { ...normal, backgroundColor: mix(c, 0.075), padding: '8px 14px', borderRadius: '0 28px 28px 0' }
    case 'bloom':
      return { ...normal, padding: '4px 5px', fontFamily: fonts.serif, letterSpacing: '1.7px' }
    case 'tower':
      return { ...normal, padding: '0 0 9px', borderBottom: '2px solid ' + c }
    case 'ink':
      return { ...normal, fontFamily: fonts.serif, padding: '3px 0', letterSpacing: '2px' }
    case 'orange':
      return {
        ...normal,
        backgroundColor: '#fff3dc',
        padding: '6px 14px 6px 7px',
        borderRadius: '30px',
        display: 'table',
        maxWidth: '100%',
      }
    case 'orbit':
      return { ...normal, padding: '9px 12px', color: '#f7f9ff', backgroundColor: '#262542' }
    case 'dusk':
      return { ...normal, fontFamily: fonts.serif, padding: '0 0 6px', letterSpacing: '1px' }
    case 'paper':
      return { ...normal, padding: '2px 0', fontFamily: fonts.serif }
    case 'book':
      return { ...normal, padding: '0 4px', display: 'table', maxWidth: '100%' }
    case 'red':
      return {
        ...normal,
        padding: '9px 15px',
        border: '3px double #d6aa60',
        backgroundColor: '#fff6de',
        textAlign: 'center',
      }
    case 'tea':
      return { ...normal, padding: '0 0 4px', fontFamily: fonts.kai, letterSpacing: '2px' }
    case 'mint':
      return { ...normal, padding: '3px 0', borderBottom: line }
    case 'data':
      return { ...base, borderRadius: '0', padding: '8px 13px' }
    case 'snow':
      return { ...normal, backgroundColor: mix(c, 0.08), padding: '8px', borderTop: line, borderBottom: line }
    case 'pixel':
      return { ...base, borderRadius: '0', backgroundColor: '#fff4c7' }
    default:
      return base
  }
}

export function inlineComposition(s: Layout, f: Flow, photo = false) {
  const col = f.column
  if (!col) {
    if (!photo || !f.inset) return ''
    return 'width:' + f.inset.width + '%;margin-left:' + f.inset.left + '%;margin-right:0;'
  }
  const gap = col.kind === 'aside' ? 4 : 2
  let css =
    'display:inline-block;box-sizing:border-box;vertical-align:' +
    (col.kind === 'duo' ? 'top' : 'middle') +
    ';width:' +
    col.width +
    '%;margin:' +
    col.offset +
    'px ' +
    (col.start ? gap : 0) +
    '% ' +
    s.imageGap +
    'px 0;'
  if (photo && col.ratio) css += 'aspect-ratio:' + col.ratio + ';object-fit:cover;'
  if (photo && col.ratio && col.kind === 'aside') css += 'max-height:165px;'
  if (!photo)
    css +=
      'text-align:left;text-indent:0;font-size:' +
      Math.max(14, s.size - 1) +
      'px;line-height:1.78;letter-spacing:0.2px;'
  return css
}
export function paragraphVoice(s: Layout, f: Flow, n: Block) {
  if (f.column) return inlineComposition(s, f)
  if (!s.ornaments || n.attrs?.variant || n.attrs?.card != null) return ''
  if (f.feature) {
    if (f.question) return 'font-weight:700;'
    if (f.feature === 'quote')
      return 'font-family:' + fonts.serif + ';font-size:' + (s.size + 2) + 'px;text-align:center;'
    if (f.feature === 'metric' && ['data', 'tower', 'orbit'].includes(s.theme))
      return 'font-weight:500;letter-spacing:0.1px;'
    if (f.feature === 'schedule' || f.feature === 'steps') return 'text-align:left;letter-spacing:0.25px;'
    return ''
  }
  if (f.closing && ['ink', 'tea', 'bloom', 'dusk', 'snow'].includes(s.theme))
    return 'font-family:' + fonts.serif + ';text-align:center;padding:4px 5%;'
  if (!f.lead) return ''
  switch (s.theme) {
    case 'hill':
      return 'line-height:2.02;letter-spacing:0.7px;'
    case 'ink':
    case 'bloom':
    case 'tea':
      return 'font-family:' + fonts.serif + ';line-height:2.15;padding:0 4%;'
    case 'dusk':
    case 'snow':
      return 'font-size:' + (s.size + 1) + 'px;line-height:2;font-family:' + fonts.serif + ';'
    case 'paper':
      return 'font-size:' + (s.size + 2) + 'px;line-height:1.8;font-weight:500;'
    case 'orbit':
    case 'pixel':
      return 'font-weight:500;font-size:' + (s.size + 1) + 'px;'
    default:
      return ''
  }
}

// Use source offsets, never normalized strings, for both the editor decoration
// and published HTML. An author's own mark (especially a link) always wins.
export function featureAccent(s: Layout, f: Flow, node: Node) {
  if (!s.ornaments || !f.feature || node.type !== 'paragraph' || node.attrs?.ink || node.attrs?.fontPx) return
  const pieces = node.content ?? []
  if (!pieces.length || pieces.some((n) => n.type !== 'text')) return
  const raw = pieces.map((n) => n.text).join('')
  const prefix = {
    facts: /^[^：:|｜丨·\s]{1,12}\s*[：:|｜丨·]/,
    summary: /^[^：:，,。!！\s]{1,8}[：:，,。!！]/,
    reminder: /^(?:[\u3400-\u9fff]{1,7}|tips?)\s*[：:，,。!！]/i,
    answer: /^(?:问(?:题)?|答(?:案)?|回答|[QA])\s*[0-9０-９]{0,2}\s*[:：]/i,
    schedule:
      /^(?:[0-9０-９]{1,2}[:：][0-9０-９]{2}|[上下]午\s*[一二三四五六七八九十0-9０-９]{1,2}点|第.{1,3}天|(?:周|星期).)/,
    steps:
      /^(?:第.{1,3}步|步骤\s*[一二三四五六七八九十0-9０-９]{1,3}|step\s*[0-9０-９]{1,2}|[（(]?[0-9０-９]{1,2}[、)）.．])/i,
    metric: measured,
    quote: null,
    emphasis: null,
  }[f.feature]
  const value = raw.trimStart()
  const match = prefix?.exec(value)
  if (!match) return
  const from = raw.length - value.length + match.index,
    to = from + match[0].length
  let start = 0
  for (const piece of pieces) {
    const end = start + (piece.text?.length ?? 0)
    if (from < end && to > start && piece.marks?.length) return
    start = end
  }
  const c = titlePaint('tab', s.accent, false).color
  let style = 'color:' + c + ';font-weight:700;'
  if (f.feature === 'metric') {
    const size =
      match[0].length > 10
        ? 1.1
        : s.theme === 'data'
          ? 1.6
          : ['tower', 'orbit'].includes(s.theme)
            ? 1.35
            : 1.18
    style += 'font-size:' + size + 'em;letter-spacing:0;line-height:1.35;font-variant-numeric:tabular-nums;'
  } else if (f.feature === 'schedule' || f.feature === 'steps') {
    style += 'display:inline-block;font-variant-numeric:tabular-nums;margin-right:7px;'
  } else if (f.feature === 'facts') style += 'margin-right:3px;'
  return { from, to, style }
}
