import { arrange, type Block, type Slot, type Feature } from './arrangement.ts'
import type { Node } from '../content/article.ts'
import {
  bodyCards,
  byTheme,
  clamp,
  frames,
  headings,
  hex,
  mix,
  pick,
  rules,
  titleCards,
  type BodyCard,
  type Frame,
  type Layout,
  type Rule,
  type TitleCard,
} from '../content/themes.ts'

// Only predefined properties and validated palette values reach the inline styles.
// These are applied to the editable title as a React style and to the exported h1 as CSS.
export type Paint = Record<string, string>
export function declarations(paint: Paint) {
  return Object.entries(paint)
    .map(([k, v]) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ':' + v + ';')
    .join('')
}

const shade = (ink: string, amount: number) =>
  '#' +
  hex(ink)
    .slice(1)
    .match(/../g)!
    .map((v) =>
      Math.round(parseInt(v, 16) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

function luminance(color: string) {
  const [r, g, b] = color
    .slice(1)
    .match(/../g)!
    .map((value) => {
      const v = parseInt(value, 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// A custom pastel or yellow accent should still produce a legible title.
// Use the darkest of the pale cards as the lower bound for the background.
function titleInk(c: string, main: boolean) {
  const light = luminance(mix(c, 0.14)) + 0.05
  for (const amount of main ? [0.52, 0.42] : [1, 0.8, 0.6, 0.45]) {
    const candidate = amount === 1 ? c : shade(c, amount)
    if (light / (luminance(candidate) + 0.05) >= (main ? 4.5 : 3.3)) return candidate
  }
  return '#17212a'
}

export function titlePaint(kind: TitleCard, ink: string, main = true): Paint {
  const c = hex(ink),
    soft = mix(c, 0.09),
    line = mix(c, 0.39)
  if (kind === 'none') return {}
  const base = {
    boxSizing: 'border-box',
    backgroundColor: soft,
    color: titleInk(c, main),
    padding: main ? '17px 21px' : '10px 15px',
  }
  switch (kind) {
    case 'tab':
      return { ...base, borderLeft: '5px solid ' + c, borderRadius: '0 10px 10px 0' }
    case 'cloud':
      return { ...base, borderRadius: main ? '18px' : '10px' }
    case 'band':
      return {
        ...base,
        backgroundColor: c,
        color: luminance(c) > 0.18 ? '#111820' : '#ffffff',
        borderBottom: '4px solid ' + shade(c, 0.74),
      }
    case 'seal':
      return { ...base, border: '4px double ' + mix(c, 0.66), backgroundColor: mix(c, 0.055) }
    case 'ticket':
      return { ...base, border: '1px dashed ' + c, borderRadius: '8px', borderTopWidth: '3px' }
    case 'cap':
      return { ...base, borderTop: '4px solid ' + c, borderBottom: '1px solid ' + line }
    case 'poster':
      return {
        ...base,
        border: '2px solid ' + c,
        borderWidth: '2px 5px 5px 2px',
        borderRadius: '4px',
        backgroundColor: mix(c, 0.14),
      }
    case 'pill':
      return {
        ...base,
        borderRadius: main ? '32px' : '24px',
        border: '1px solid ' + mix(c, 0.16),
        padding: main ? '15px 23px' : '9px 18px',
      }
    case 'folio':
      return {
        ...base,
        borderTop: '1px solid ' + c,
        borderBottom: '3px double ' + c,
        backgroundColor: mix(c, 0.045),
      }
  }
}

export { blockSummary } from './arrangement.ts'
export type { Block } from './arrangement.ts'
// Only presentation can be replaced by a suite. Leave themed insertions,
// captions, intentional end marks, links, rich text and image geometry alone.
export function suiteReset(n: Block) {
  const a = n.attrs
  if (!a || a.pcBand) return
  const keys: string[] = []
  if (n.type === 'photoSet' || n.type === 'image') keys.push('frame', 'corner')
  if (n.type === 'heading') keys.push('variant', 'card', 'ink', 'paper', 'pad', 'textAlign')
  if (n.type === 'blockquote') keys.push('variant', 'ink', 'paper', 'pad')
  if (n.type === 'paragraph') {
    keys.push('card')
    if (!a.variant || ['intro', 'note', 'box', 'tip'].includes(a.variant)) keys.push('ink', 'paper', 'pad')
  }
  if (n.type === 'horizontalRule' && a.variant !== 'end') keys.push('variant', 'ink')
  if (!keys.some((k) => a[k] != null)) return
  const attrs = { ...a }
  for (const key of keys) delete attrs[key]
  return attrs
}
export function inSuite(n: Node): Node {
  if (n.attrs?.pcBand) return n
  const attrs = suiteReset(n)
  const contents =
    n.type === 'table' ||
    n.type === 'photoSet' ||
    n.type === 'tableRow' ||
    n.type === 'tableCell' ||
    n.type === 'tableHeader'
      ? n.content?.map(inSuite)
      : undefined
  const content = contents?.some((item, i) => item !== n.content?.[i]) ? contents : null
  return attrs || content ? { ...n, ...(attrs && { attrs }), ...(content && { content }) } : n
}
// Only these presentation fields can be adjusted in a trial. Apply this same
// patch to the preview and the editor transaction, never re-import trial HTML.
export function trialPatch(n: Block, choice?: string) {
  if (!choice || n.attrs?.pcBand) return
  if (n.type === 'paragraph' && n.attrs?.variant !== 'caption' && Object.hasOwn(bodyCards, choice))
    return { card: choice, paper: null, pad: null, variant: null }
  if (n.type === 'heading' && Object.hasOwn(titleCards, choice))
    return { card: choice, paper: null, pad: null }
  if ((n.type === 'image' || n.type === 'photoSet') && Object.hasOwn(frames, choice)) return { frame: choice }
  if (n.type === 'horizontalRule' && Object.hasOwn(rules, choice)) return { variant: choice }
}
export function trialRows(rows: Node[], keep: boolean, choices: ReadonlyMap<number, string>) {
  return rows.map((n, i) => {
    const base = keep ? n : inSuite(n)
    const patch = trialPatch(base, choices.get(i))
    return patch ? { ...base, attrs: { ...base.attrs, ...patch } } : base
  })
}
export type Flow = Slot & {
  motif?: Feature
  previous?: boolean
  next?: boolean
  above?: boolean
  below?: boolean
  starts?: boolean
}
export function bodyStyle(n: Block, s: Layout, flow: Slot = {}): BodyCard {
  if (n.type !== 'paragraph') return 'none'
  const card = s.bodyMode === 'all' || (s.bodyMode === 'smart' && flow.feature)
  return pick(n.attrs?.card, bodyCards, card && !n.attrs?.variant && !n.attrs?.pcBand ? s.bodyCard : 'none')
}
export function headingStyleCard(n: Block, s: Layout): TitleCard {
  return pick(n.attrs?.card, titleCards, n.attrs?.level === 1 ? s.titleCard : s.chapterCard)
}
export function frameOf(n: Block, s: Layout): Frame {
  return pick(n.attrs?.frame, frames, s.imageFrame)
}
// A connected card is a visual run, never a new document node. This keeps
// editor positions, AI source rows, review annotations and plain text stable.
export function flowFor(blocks: Block[], s: Layout): Flow[] {
  const slots = arrange(blocks, s)
  const connected = (i: number) => {
    const a = blocks[i],
      b = blocks[i + 1]
    if (!a || !b || a.empty || b.empty || a.type !== 'paragraph' || b.type !== 'paragraph') return false
    if (slots[i].group !== slots[i + 1].group) return false
    const style = bodyStyle(a, s, slots[i])
    return (
      style !== 'none' &&
      style === bodyStyle(b, s, slots[i + 1]) &&
      (a.attrs?.card ?? null) === (b.attrs?.card ?? null) &&
      (a.attrs?.paper ?? null) === (b.attrs?.paper ?? null) &&
      !a.attrs?.pcBand &&
      !b.attrs?.pcBand
    )
  }
  const chapters = s.transition === 'all' || s.transition === 'chapters'
  const titles = s.transition === 'all' || s.transition === 'titles'
  const automatic = s.ornaments && s.rule === byTheme(s.theme).settings.rule
  const content = (b?: Block) =>
    !!b && !b.empty && !b.attrs?.pcBand && b.type !== 'horizontalRule' && b.type !== 'heading'
  return blocks.map((b, i) => {
    const heading = b.type === 'heading' && !b.empty && !b.attrs?.pcBand
    const next = blocks[i + 1]
    const follows = next?.type === 'image' && !next.attrs?.pcBand ? i + 2 : i + 1
    return {
      ...slots[i],
      motif: automatic && heading ? slots[follows]?.feature : undefined,
      previous: connected(i - 1),
      next: connected(i),
      starts: i === 0 || blocks[i - 1].type === 'horizontalRule',
      above: chapters && heading && (b.attrs?.level ?? 2) <= 2 && content(blocks[i - 1]),
      below:
        titles &&
        heading &&
        (content(blocks[i + 1]) ||
          (blocks[i + 1]?.type === 'heading' &&
            !blocks[i + 1].empty &&
            !blocks[i + 1].attrs?.pcBand &&
            (blocks[i + 1].attrs?.level ?? 2) > (b.attrs?.level ?? 2))),
    }
  })
}
export function afterTitle(s: Layout, first?: Block) {
  return (
    (s.transition === 'all' || s.transition === 'titles') &&
    !!first &&
    !first.empty &&
    first.type !== 'horizontalRule' &&
    !first.attrs?.pcBand
  )
}

export function bodyPaint(style: BodyCard, s: Layout): Paint {
  const c = s.accent,
    fine = '1px solid ' + mix(c, 0.26)
  switch (style) {
    case 'none':
      return {}
    case 'outline':
      return { backgroundColor: '#ffffff', border: fine, borderRadius: '10px' }
    case 'wash':
      return { backgroundColor: mix(c, 0.065), borderRadius: '13px' }
    case 'rail':
      return { backgroundColor: mix(c, 0.055), borderLeft: '3px solid ' + c }
    case 'letter':
      return { backgroundColor: mix(c, 0.035), border: '4px double ' + mix(c, 0.48) }
    case 'stitch':
      return { backgroundColor: mix(c, 0.045), border: '1px dashed ' + mix(c, 0.67), borderRadius: '9px' }
    case 'inset':
      return { backgroundColor: mix(c, 0.04), borderTop: fine, borderBottom: fine }
    case 'shadow':
      return {
        backgroundColor: '#ffffff',
        border: '1px solid ' + c,
        borderWidth: '1px 4px 4px 1px',
        borderRadius: '3px',
      }
    case 'column':
      return { backgroundColor: mix(c, 0.025), borderLeft: fine, borderRight: fine }
  }
}
export function bodyCardCss(n: Block, s: Layout, flow: Flow, gap: number) {
  const style = bodyStyle(n, s, flow)
  if (style === 'none') return ''
  const { previous, next } = flow
  const pad = clamp(n.attrs?.pad, 0, 60, 14)
  return (
    'box-sizing:border-box;' +
    declarations(bodyPaint(style, s)) +
    'padding:' +
    (previous ? 0 : pad) +
    'px ' +
    (n.attrs?.pad == null ? 17 : pad) +
    'px ' +
    (next ? (flow.feature ? 6 : gap) : pad) +
    'px;' +
    (previous ? 'border-top-width:0;border-top-left-radius:0;border-top-right-radius:0;' : '') +
    (next
      ? 'margin-bottom:0;border-bottom-width:0;border-bottom-left-radius:0;border-bottom-right-radius:0;'
      : '')
  )
}

export function frameSpec(kind: Frame, accent: string, compact = false) {
  const c = hex(accent),
    tint = mix(c, 0.15),
    line = mix(c, 0.44)
  // Separate the mat from the stroke so photo collages can draw the same finish on canvas.
  const spec = {
    color: line,
    paper: '#ffffff',
    stroke: 1,
    pad: compact ? 3 : 7,
    foot: 0,
    side: 0,
    pattern: 'solid',
  }
  switch (kind) {
    case 'none':
      return { ...spec, stroke: 0, pad: 0 }
    case 'mat':
      return spec
    case 'keyline':
      return { ...spec, color: mix(c, 0.65), pad: 0 }
    case 'double':
      return { ...spec, color: mix(c, 0.64), stroke: compact ? 3 : 4, pattern: 'double' }
    case 'film':
      return {
        ...spec,
        color: '#252933',
        paper: '#252933',
        stroke: 0,
        pad: compact ? 2 : 5,
        side: compact ? 5 : 11,
      }
    case 'instant':
      return { ...spec, color: '#d8d9de', foot: compact ? 7 : 16 }
    case 'tint':
      return { ...spec, color: tint, paper: tint, stroke: 0, pad: compact ? 4 : 9 }
    case 'stamp':
      return { ...spec, color: mix(c, 0.72), stroke: 2, pattern: 'dashed', paper: mix(c, 0.05) }
    case 'print':
      return {
        ...spec,
        color: c,
        stroke: compact ? 2 : 4,
        foot: compact ? 3 : 7,
        pad: compact ? 2 : 4,
        paper: tint,
      }
  }
}
export function framePaint(kind: Frame, accent: string, compact = false): Paint {
  if (kind === 'none') return {}
  const { color, paper, stroke, pad, foot, side, pattern } = frameSpec(kind, accent, compact)
  return {
    boxSizing: 'border-box',
    backgroundColor: paper,
    border: stroke + 'px ' + pattern + ' ' + color,
    padding: pad + side + 'px ' + pad + 'px ' + (pad + side + foot) + 'px',
  }
}

// The transitions are made of inline borders and fills. No SVG, pseudo elements,
// external fonts or extra characters in the article or clipboard text.
export function motif(rule: Rule, accent: string, feature?: Feature) {
  const c = hex(accent),
    soft = mix(c, 0.38),
    mid = mix(c, 0.65)
  const span = (css: string) => '<span style="display:inline-block;vertical-align:middle;' + css + '"></span>'
  const dot = (size: number, radius: string, color = c) =>
    'width:' + size + 'px;height:' + size + 'px;background-color:' + color + ';border-radius:' + radius + ';'
  const line = (w: string, color: string, style = 'solid', thick = 1) =>
    'width:' + w + ';border-top:' + thick + 'px ' + style + ' ' + color + ';'
  const pair = (a: string, b: string, gap = 3) => span(a + 'margin-right:' + gap + 'px;') + span(b)
  const triple = (a: string, b: string, gap = 4) => span(a) + span(b + 'margin:0 ' + gap + 'px;') + span(a)
  // The opening content of a chapter informs its small divider. Never insert
  // labels, generated copy or icons into selectable text.
  if (feature === 'metric')
    return [5, 9, 6, 11]
      .map((h, i) =>
        span(
          'width:3px;margin:0 2px;vertical-align:bottom;height:' +
            h +
            'px;background-color:' +
            (i % 2 ? c : mid) +
            ';',
        ),
      )
      .join('')
  if (feature === 'answer')
    return pair(
      'width:13px;height:9px;background-color:' + c + ';border-radius:5px 5px 5px 0;',
      'width:10px;height:7px;background-color:' + soft + ';border-radius:5px 5px 0 5px;margin-top:4px;',
    )
  if (feature === 'schedule' || feature === 'steps')
    return (
      span(dot(6, '50%')) +
      span(line('25px', mid, 'dashed')) +
      span(dot(6, '50%', soft)) +
      span(line('25px', mid, 'dashed')) +
      span(dot(6, '50%'))
    )
  if (feature === 'facts') return triple(dot(5, '50%', mid), line('42px', c, 'dashed', 2))
  if (feature === 'summary') return pair(line('27px', c, 'solid', 3), line('13px', mid, 'solid', 3), 4)
  function mark() {
    switch (rule) {
      case 'sprig':
        return pair(dot(8, '0 8px 0 8px', mid), dot(8, '8px 0 8px 0'), 2)
      case 'diamond':
        return span('width:6px;height:6px;border:2px solid ' + c + ';')
      case 'rails':
        return span(
          'width:6px;height:10px;border-left:3px double ' + c + ';border-right:3px double ' + c + ';',
        )
      case 'beads':
        return triple(dot(4, '50%', mid), dot(8, '50%'))
      case 'petals':
        return pair(dot(9, '50% 50% 0 50%'), dot(9, '50% 50% 50% 0', mid), 1)
      case 'steps':
        return triple(dot(5, '0', mid), dot(8, '0'), 3)
      case 'knot':
        return pair(
          'width:9px;height:6px;border:2px solid ' + c + ';border-radius:7px 0;',
          'width:9px;height:6px;border:2px solid ' + c + ';border-radius:0 7px;',
          1,
        )
      case 'pin':
        return pair(dot(5, '50%'), line('20px', mid, 'solid', 2))
      case 'hair':
        return span(line('60%', mid))
      case 'dots':
        return triple(dot(4, '50%'), dot(4, '50%'), 6)
      case 'star':
        return triple(dot(4, '4px 0'), dot(8, '8px 0'), 5)
      case 'dash':
        return span(line('55%', mid, 'dashed'))
      case 'end':
        return span(dot(6, '50%'))
      case 'short':
        return span(line('36px', c, 'solid', 2))
      case 'leaf':
        return span(dot(9, '9px 0 9px 0'))
      case 'wave':
        return pair(
          'width:14px;height:6px;border-bottom:2px solid ' + mid + ';border-radius:50%;',
          'width:14px;height:6px;border-top:2px solid ' + c + ';border-radius:50%;',
          0,
        )
    }
  }
  const center = mark()
  if (['short', 'dots', 'pin', 'beads', 'hair', 'dash'].includes(rule)) return center
  const bar = line(rule === 'rails' ? '30%' : '18%', soft, rule === 'steps' ? 'dashed' : 'solid')
  return span(bar + 'margin-right:9px;') + center + span(bar + 'margin-left:9px;')
}

export function transitionMarkup(
  s: Layout,
  kind: 'above' | 'below' | 'title',
  heading?: Block,
  feature?: Feature,
) {
  const c = hex(s.accent)
  if (kind === 'above')
    return (
      '<span style="display:block;line-height:0;font-size:0;text-align:center;margin:25px 0 17px;">' +
      motif(s.rule, c, feature) +
      '</span>'
    )
  const footer = kind === 'title'
  const a = heading?.attrs
  const variant = pick(a?.variant, headings, (a?.level ?? 2) === 2 ? s.heading : 'classic')
  const pos = footer
    ? s.titleAlign
    : a?.textAlign || (['center', 'bracket'].includes(variant) ? 'center' : 'left')
  const margin =
    '0 ' + (pos === 'center' ? 'auto ' : '0 ') + (footer ? '18px' : '13px') + (pos === 'right' ? ' auto' : '')
  const round = ['sprig', 'petals', 'beads', 'leaf', 'wave', 'dots', 'pin'].includes(s.rule)
  const width = footer ? 37 : round ? 16 : 21
  const rule = round ? 'border-radius:4px;' : ''
  const size = ['hair', 'short', 'diamond'].includes(s.rule) ? 1 : 3
  return (
    '<span style="display:block;width:' +
    width +
    'px;height:' +
    size +
    'px;' +
    rule +
    'background-color:' +
    mix(c, 0.26) +
    ';border-left:' +
    (footer ? 23 : 12) +
    'px solid ' +
    c +
    ';margin:' +
    margin +
    ';"></span>'
  )
}
