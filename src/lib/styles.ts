import {
  clamp,
  fonts,
  headings,
  hex,
  mix,
  onColor,
  pick,
  quotes,
  rules,
  type Layout,
  type Heading,
} from '../content/themes.ts'
import { nodeText, type Node } from '../content/article.ts'
import { mainPaint, chapterPaint, paragraphVoice, inlineComposition } from './direction.ts'
import {
  bodyCardCss,
  declarations,
  frameOf,
  framePaint,
  headingStyleCard,
  motif,
  titlePaint,
  type Flow,
} from './decoration.ts'

export type Ornament = { text: string; style: string }
export type Style = {
  tag: string
  css: string
  before?: Ornament
  after?: Ornament
  rule?: string
  ornament?: string
}
type Ctx = { depth?: number; inside?: string; grid?: boolean; index?: number; flow?: Flow }
export function documentCss(s: Layout) {
  return (
    'box-sizing:border-box;max-width:100%;overflow-wrap:anywhere;word-break:break-word;background-color:' +
    s.page +
    ';color:' +
    s.color +
    ';font-size:' +
    s.size +
    'px;line-height:' +
    s.leading +
    ';letter-spacing:' +
    s.tracking +
    'px;font-family:' +
    fonts[s.font] +
    ';padding:0 ' +
    s.inset +
    'px;'
  )
}
export function titleCss(s: Layout) {
  return (
    'line-height:1.44;font-weight:700;letter-spacing:0.3px;text-wrap:balance;text-align:' +
    s.titleAlign +
    ';font-family:' +
    fonts[s.titleFont] +
    ';color:#1d2129;margin:0 0 12px;' +
    declarations(mainPaint(s))
  )
}
export const metaCss = (s: Layout) =>
  'text-align:' +
  s.titleAlign +
  ';font-size:14px;line-height:1.6;color:#8a8f99;margin:0 0 22px;letter-spacing:0;'
export const numbered =
  /^(?:[0-9０-９]{1,3}[\s.、·:：)）|｜-]|[零〇一二三四五六七八九十百]+[、.．\s｜|]|第.{1,6}[章节篇讲部分期课卷站天幕轮项]|[（(「【][零〇一二三四五六七八九十\d０-９]+[)）」】]|0\d$|(?:step|part|q|问题?)\s*\d{1,3}(?:\s|[：:.、|｜]))/i
export function sequence(n: number, format: Layout['numbering']) {
  if (format === 'none') return ''
  if (format === 'letter') return String.fromCharCode(65 + ((n - 1) % 26))
  if (format === 'chinese' && n < 100) {
    const zh = '零一二三四五六七八九'
    return n < 10 ? zh[n] : (n >= 20 ? zh[Math.floor(n / 10)] : '') + '十' + (n % 10 ? zh[n % 10] : '')
  }
  return String(n).padStart(2, '0')
}
function headingStyle(h: Heading, accent: string, label: string, px: number): Partial<Style> {
  const tint = mix(accent),
    stroke = 'background-color:' + accent + ';color:' + onColor(accent) + ';'
  const prefix =
    'display:inline-block;vertical-align:middle;line-height:1.45;margin:0 10px 2px 0;text-align:center;letter-spacing:0;'
  switch (h) {
    case 'number':
      return {
        before: label
          ? {
              text: label,
              style:
                prefix +
                'font:bold italic ' +
                (px + 7) +
                'px/1.05 Georgia,serif;padding-right:11px;border-right:1px solid ' +
                mix(accent, 0.35) +
                ';',
            }
          : undefined,
      }
    case 'line':
      return { css: 'border-left:4px solid ' + accent + ';padding-left:12px;' }
    case 'fill':
      return { css: 'padding:8px 14px;border-radius:5px;background-color:' + tint + ';' }
    case 'stroke':
      return { css: 'padding-bottom:6px;border-bottom:2px solid ' + accent + ';' }
    case 'center':
      return {
        css: 'text-align:center;',
        before: { text: '—', style: 'font-weight:400;margin-right:10px;' },
        after: { text: '—', style: 'font-weight:400;margin-left:10px;' },
      }
    case 'badge':
    case 'circle':
      return {
        before: label
          ? {
              text: label,
              style:
                prefix +
                stroke +
                'font-family:Arial,sans-serif;font-size:' +
                Math.max(px - 5, 13) +
                'px;min-width:1.85em;line-height:1.85em;border-radius:' +
                (h === 'badge' ? '4px' : '50%') +
                ';',
            }
          : undefined,
      }
    case 'marker':
      return {
        css:
          'background:linear-gradient(transparent 62%,' +
          mix(accent, 0.22) +
          ' 62%);display:table;padding:0 4px;',
      }
    case 'bracket':
      return {
        css: 'text-align:center;',
        before: { text: '「', style: 'padding-right:4px;' },
        after: { text: '」', style: 'padding-left:4px;' },
      }
    case 'flag':
      return { css: 'display:table;' + stroke + 'padding:4px 12px;border-radius:2px;' }
    case 'dot':
      return { before: { text: '●', style: 'font-size:0.68em;margin-right:10px;vertical-align:2px;' } }
    default:
      return {}
  }
}
export function nodeStyle(
  node: Node,
  s: Layout,
  { inside, index = 1, grid = false, depth = 0, flow = {} }: Ctx = {},
): Style {
  const a = node.attrs ?? {},
    v = a.variant
  const align = pick(a.textAlign, ['left', 'center', 'right', 'justify'] as const, s.align)
  const accent = hex(a.ink, s.accent),
    tint = mix(accent, 0.075)
  const gap = clamp(a.gap, 0, 64, s.spacing)
  const cardCss = node.type === 'paragraph' && !depth ? bodyCardCss(node, s, flow, gap) : ''
  const margin = 'margin:0 0 ' + (depth ? 4 : gap) + 'px;'
  const override =
    (a.ink ? 'color:' + hex(a.ink, s.color) + ';' : '') +
    (a.paper ? 'background-color:' + hex(a.paper, s.page) + ';' : '') +
    (a.fontPx ? 'font-size:' + clamp(a.fontPx, 10, 60, s.size) + 'px;' : '') +
    (a.line ? 'line-height:' + clamp(a.line, 1, 4, s.leading) + ';' : '') +
    (a.indent != null ? 'text-indent:' + (a.indent ? '2em' : '0') + ';' : '') +
    (!cardCss && typeof a.pad === 'number' ? 'padding:' + clamp(a.pad, 0, 60, 0) + 'px;' : '') +
    (typeof a.space === 'number' ? 'letter-spacing:' + clamp(a.space, 0, 6, s.tracking) + 'px;' : '')
  if (node.type === 'heading') {
    const level = clamp(a.level, 1, 6, 2),
      px = Math.max(s.headingSize + (level === 1 ? 3 : level === 2 ? 0 : -3), 15)
    const variant = pick(v, headings, level === 2 ? s.heading : 'classic')
    const format =
      s.numbering === 'none' && ['number', 'circle', 'badge'].includes(v) ? 'decimal' : s.numbering
    const label = level === 2 && !numbered.test(nodeText(node).trim()) ? sequence(index, format) : ''
    const d = headingStyle(variant, accent, label, px)
    if (label && !['number', 'circle', 'badge'].includes(variant)) {
      d.before = {
        text: (d.before?.text ?? '') + label + (s.numbering === 'chinese' ? '、' : ''),
        style: 'display:inline-block;margin-right:' + (s.numbering === 'chinese' ? 0 : 8) + 'px;',
      }
    }
    const card = depth && !a.card ? 'none' : headingStyleCard(node, s)
    const before = depth ? 10 : flow.above || flow.starts ? 0 : level <= 2 ? 28 : 22
    const paint = chapterPaint(s, node, titlePaint(card, s.accent, false), depth)
    // The heading variant remains independent of the surrounding title card.
    // Keep its signature bars, numbering and alignment inside a full-width card.
    const edge = card === 'band' ? mix(s.accent, 0.42) : s.accent
    if (card !== 'none' && variant === 'line') paint.borderLeft = '4px solid ' + edge
    if (card !== 'none' && variant === 'stroke') paint.borderBottom = '2px solid ' + edge
    if (card !== 'none' && variant === 'marker') paint.borderBottom = '5px solid ' + mix(s.accent, 0.28)
    if (card !== 'none' && variant === 'fill') {
      paint.borderLeft = '7px solid ' + edge
      paint.borderRight = '7px solid ' + edge
    }
    if (
      card !== 'none' &&
      variant === 'flag' &&
      !(s.ornaments && !s.customChapter && s.theme === 'red' && card === 'seal' && !a.variant && !a.card)
    ) {
      paint.borderLeft = '9px solid ' + edge
      paint.borderRadius = '0 22px 22px 0'
    }
    if (a.paper && !a.ink) paint.color = onColor(hex(a.paper, s.page))
    if (card === 'band' && d.before && ['circle', 'badge'].includes(variant))
      d.before.style += 'background-color:' + paint.color + ';color:' + s.accent + ';'
    const variantCss = card !== 'none' && ['marker', 'flag', 'fill'].includes(variant) ? '' : (d.css ?? '')
    return {
      ...d,
      tag: 'h' + level,
      css:
        'margin:' +
        before +
        'px 0 ' +
        (a.gap != null ? gap : flow.below ? 10 : 14) +
        'px;color:' +
        accent +
        ';font-size:' +
        px +
        'px;line-height:1.5;font-weight:700;text-align:left;letter-spacing:0.5px;text-wrap:balance;' +
        variantCss +
        declarations(paint) +
        (a.textAlign ? 'text-align:' + align + ';' : '') +
        override,
    }
  }
  if (node.type === 'paragraph') {
    let css =
      margin +
      'line-height:' +
      s.leading +
      ';text-align:' +
      (inside === 'blockquote' && !a.textAlign ? 'inherit' : align) +
      ';'
    if (!depth)
      css +=
        'font-size:' +
        s.size +
        'px;letter-spacing:' +
        s.tracking +
        'px;color:' +
        s.color +
        ';text-indent:' +
        (s.indent && !v && ['left', 'justify'].includes(align) ? '2em' : '0') +
        ';'
    if (v === 'intro')
      css += 'color:' + accent + ';font-size:' + (s.size + 1) + 'px;font-weight:500;line-height:1.95;'
    if (v === 'caption')
      css += 'text-align:center;font-size:13px;line-height:1.65;color:#818894;letter-spacing:0.3px;'
    if (v === 'note') css += 'background-color:' + tint + ';border-radius:6px;padding:14px 18px;'
    if (v === 'box') css += 'border:1px solid ' + mix(accent, 0.5) + ';border-radius:6px;padding:14px 18px;'
    if (v === 'pull')
      css +=
        'text-align:center;color:' +
        accent +
        ';line-height:1.75;font-weight:600;font-size:' +
        (s.size + 2) +
        'px;'
    if (v === 'sign') css += 'text-align:right;color:' + accent + ';font-size:14px;'
    if (v === 'tag')
      css +=
        'text-align:center;background-color:' +
        accent +
        ';color:' +
        onColor(accent) +
        ';padding:5px 12px;border-radius:20px;display:table;font-size:14px;margin-left:auto;margin-right:auto;'
    if (v === 'tip')
      css +=
        'border-top:1px dashed ' +
        accent +
        ';border-bottom:1px dashed ' +
        accent +
        ';padding:10px 4px;color:' +
        accent +
        ';'
    return {
      tag: 'p',
      css:
        css +
        cardCss +
        (!depth ? paragraphVoice(s, flow, node) : '') +
        (a.textAlign ? 'text-align:' + align + ';' : '') +
        override,
    }
  }
  if (node.type === 'blockquote') {
    const q = pick(v, quotes, s.quote)
    const box = {
      tint: 'background-color:' + tint + ';border-left:3px solid ' + accent + ';',
      bar: 'border-left:3px solid ' + accent + ';padding:3px 0 1px 16px;',
      card: 'border:1px solid ' + mix(accent, 0.48) + ';border-radius:8px;',
      dashed: 'border:1px dashed ' + accent + ';border-radius:4px;',
      center: 'text-align:center;font-family:' + fonts.serif + ';color:' + accent + ';padding:10px 20px;',
      bold: 'background-color:' + accent + ';color:' + onColor(accent) + ';border-radius:8px;',
    }
    return {
      tag: 'section',
      css:
        'margin:20px 0 ' +
        gap +
        'px;padding:14px 18px 10px;color:#536069;font-size:' +
        Math.max(14, s.size - 1) +
        'px;' +
        box[q] +
        override,
    }
  }
  if (node.type === 'image') {
    const w = clamp(a.percent, 5, 100, 100)
    const pos = pick(a.textAlign, ['left', 'center', 'right'] as const, 'center')
    const m = pos === 'left' ? '0 auto 0 0' : pos === 'right' ? '0 0 0 auto' : '0 auto'
    return {
      tag: 'img',
      css:
        'max-width:100%;width:' +
        w +
        '%;display:block;height:auto;margin:' +
        m +
        ';margin-bottom:' +
        (depth ? 0 : clamp(a.gap, 0, 80, s.imageGap)) +
        'px;border-radius:' +
        clamp(a.corner, 0, 80, s.radius) +
        'px;' +
        declarations(framePaint(frameOf(node, s), s.accent, !!depth)) +
        inlineComposition(s, flow, true),
    }
  }
  if (node.type === 'horizontalRule') {
    const k = pick(v, rules, s.rule)
    const labels: Partial<Record<typeof k, string>> = {
      hair: '',
      dots: '•　•　•',
      star: '✦　✧　✦',
      dash: '',
      short: '',
      leaf: '❧',
      wave: '﹏﹏﹏',
      end: '—　END　—',
    }
    const label = labels[k]
    if (label === undefined)
      return {
        tag: 'section',
        css: 'display:block;text-align:center;text-indent:0;font-size:0;line-height:0;margin:24px auto;padding:5px 0;',
        ornament: motif(k, accent),
      }
    return {
      tag: 'section',
      css:
        'margin:26px auto;text-align:center;line-height:1.5;color:' +
        accent +
        ';letter-spacing:2px;font:500 ' +
        (k === 'leaf' ? 25 : k === 'end' ? 13 : 16) +
        'px/1.5 Georgia,serif;' +
        (!label
          ? 'width:' +
            (k === 'short' ? '44px' : '100%') +
            ';height:0;border-top:' +
            (k === 'short' ? '2' : '1') +
            'px ' +
            (k === 'dash' ? 'dashed' : 'solid') +
            ' ' +
            mix(accent, k === 'short' ? 1 : 0.4) +
            ';'
          : ''),
      rule: label,
    }
  }
  if (node.type === 'table')
    return {
      tag: 'table',
      css:
        'width:100%;table-layout:fixed;border-spacing:0;border-collapse:collapse;font-size:' +
        Math.max(s.size - 1, 13) +
        'px;' +
        margin,
    }
  if (node.type === 'tableRow') return { tag: 'tr', css: '' }
  if (node.type === 'tableHeader' || node.type === 'tableCell')
    return {
      tag: node.type === 'tableHeader' ? 'th' : 'td',
      css:
        'vertical-align:middle;overflow-wrap:anywhere;' +
        (grid ? 'padding:4px;border:0;' : 'padding:7px 9px;border:1px solid ' + mix(accent, 0.28) + ';') +
        (node.type === 'tableHeader'
          ? 'font-weight:600;color:' + accent + ';background-color:' + tint + ';'
          : '') +
        override,
    }
  if (node.type === 'codeBlock')
    return {
      tag: 'pre',
      css:
        margin +
        'background-color:#252938;color:#e4e9fa;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.75 Menlo,monospace;letter-spacing:0;padding:14px 16px;border-radius:6px;',
    }
  if (node.type === 'orderedList' || node.type === 'bulletList')
    return { tag: node.type === 'orderedList' ? 'ol' : 'ul', css: margin + 'padding-left:1.55em;' }
  if (node.type === 'listItem') return { tag: 'li', css: 'margin:5px 0;' }
  return { tag: 'section', css: '' }
}
