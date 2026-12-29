import { imageUrl } from './assets.ts'
import { cleanCredits, assetKey } from '../inspiration/sources.ts'
import {
  isEditorial,
  kylinCopyright,
  stockLicenses,
  stockPage,
  stockSources,
  type Editorial,
} from '../inspiration/stock.ts'
import { nodeText, safeImage, safeLink, type Article, type Node } from '../content/article.ts'
import { clamp, cleanSettings, hex, mix, type Layout } from '../content/themes.ts'
import { photoOptions, captionOf, focusAt, photoRows } from './photos.ts'
import { documentCss, metaCss, nodeStyle, titleCss, type Ornament } from './styles.ts'
import { masthead, headlineSize, featureAccent } from './direction.ts'
import {
  afterTitle,
  blockSummary,
  declarations,
  flowFor,
  frameOf,
  framePaint,
  transitionMarkup,
  type Flow,
} from './decoration.ts'

export const escapeHtml = (s: string) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const css = (s: string) => (s ? ' style="' + escapeHtml(s) + '"' : '')
// Only a saved HTML document needs a way to distinguish a generated chapter
// label from an author's own number or punctuation when it is opened again.
function deco(d: Ornament | undefined, edge?: 'before' | 'after') {
  if (!d) return ''
  const label = escapeHtml(d.text)
  const mark = edge ? ' data-pc-decoration="' + edge + '-' + label + '"' : ''
  return '<span' + mark + css(d.style) + '>' + label + '</span>'
}
export function colorValue(value: unknown, base: string): string {
  if (typeof value !== 'string') return base
  const match = value.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/)
  if (match)
    return (
      '#' +
      match
        .slice(1)
        .map((v) => Math.min(255, +v).toString(16).padStart(2, '0'))
        .join('')
    )
  return hex(value, base)
}
function inline(node: Node, s: Layout, code: boolean, boldInk: string) {
  let html = escapeHtml(node.text ?? '')
  if (!code)
    html = html.replace(/ {2,}/g, (raw) => '&nbsp;'.repeat(raw.length - 1) + ' ').replace(/\n/g, '<br>')
  const marks = node.marks ?? []
  for (const m of marks) {
    const a = m.attrs ?? {}
    if (m.type === 'bold')
      html =
        '<strong' +
        css(
          'font-weight:700;color:' +
            (marks.some((x) => x.type === 'textStyle' && x.attrs?.color) ? 'inherit' : boldInk) +
            ';',
        ) +
        '>' +
        html +
        '</strong>'
    if (m.type === 'italic') html = '<em style="font-style:italic;">' + html + '</em>'
    if (m.type === 'underline') html = '<span style="text-decoration:underline;">' + html + '</span>'
    if (m.type === 'strike') html = '<span style="text-decoration:line-through;">' + html + '</span>'
    if (m.type === 'textStyle') {
      let style = a.color ? 'color:' + colorValue(a.color, s.color) + ';' : ''
      if (/^\d+px$/.test(a.fontSize))
        style += 'font-size:' + clamp(parseInt(a.fontSize), 10, 60, s.size) + 'px;'
      if (style) html = '<span' + css(style) + '>' + html + '</span>'
    }
    if (m.type === 'highlight')
      html =
        '<span' +
        css('background-color:' + colorValue(a.color, mix(s.accent, 0.2)) + ';') +
        '>' +
        html +
        '</span>'
    if (m.type === 'code')
      html =
        '<code style="background-color:#f1f3f6;padding:2px 4px;color:#b44056;font-family:Menlo,monospace;font-size:0.91em;">' +
        html +
        '</code>'
    if (m.type === 'link' && safeLink(a.href))
      html =
        '<a href="' +
        escapeHtml(a.href) +
        '"' +
        css('color:#576b95;text-decoration:underline;') +
        '>' +
        html +
        '</a>'
  }
  return html
}
export type RenderOptions = {
  header?: boolean
  standalone?: boolean
  review?: boolean
  editable?: ReadonlyMap<Node, number>
  images?: Map<string, string>
  titleSize?: number
  expandSwipe?: boolean
}

// Native overflow is optional in a publishing client. The expanded view never
// hides a photo off the page. Credits live below the whole group in both views.
export function renderPhotos(n: Node, opts: RenderOptions = {}, ink = '#5e6370', s?: Layout) {
  const { ratio, layout, gutter, radius } = photoOptions(n.attrs)
  const pictures = (n.content ?? []).filter((p) => p.type === 'image' && safeImage(p.attrs?.src))
  if (!pictures.length) return ''
  const swipe = layout === 'swipe' && !opts.expandSwipe && pictures.length > 1
  const rows: string[] = []
  for (const [i, row] of photoRows(pictures, layout, swipe).entries()) {
    const thumb = row
      .map((pic, j) => {
        const a = pic.attrs!
        const width = swipe ? '91%' : (100 / row.length).toFixed(4) + '%'
        const caption = captionOf(a.caption)
        const frame = s ? declarations(framePaint(frameOf(n.attrs?.frame ? n : pic, s), s.accent, true)) : ''
        const ratioCss =
          ratio === '原图' || (opts.expandSwipe && layout === 'swipe')
            ? ''
            : `aspect-ratio:${ratio.replace(':', '/')};object-fit:cover;object-position:${focusAt(a.focusX)}% ${focusAt(a.focusY)}%;`
        const img =
          '<img src="' +
          escapeHtml(opts.images?.get(a.src) ?? imageUrl(a.src)) +
          '" alt="' +
          escapeHtml(a.alt || caption || '') +
          '"' +
          css(
            `display:block;width:100%;max-width:100%;height:auto;margin:0;border-radius:${radius}px;` +
              ratioCss +
              frame,
          ) +
          '>'
        const label = caption
          ? '<section' +
            css(
              'padding:5px 2px 1px;text-align:center;font-size:12px;font-weight:400;line-height:1.6;letter-spacing:0;overflow-wrap:anywhere;color:' +
                hex(ink, '#5e6370') +
                ';',
            ) +
            '>' +
            escapeHtml(caption) +
            '</section>'
          : ''
        // Use in-flow inline blocks with symmetric internal gutters. No floats,
        // absolute positions, scripts, generated SVG, or dependencies on a CSS file.
        return (
          '<section' +
          css(
            `display:inline-block;vertical-align:top;box-sizing:border-box;white-space:normal;width:${width};padding:0 ${(gutter * (row.length - 1 - j)) / row.length}px 0 ${(gutter * j) / row.length}px;` +
              (swipe ? 'scroll-snap-align:start;' : ''),
          ) +
          '>' +
          img +
          label +
          '</section>'
        )
      })
      .join('')
    rows.push(
      '<section' +
        (swipe ? ' tabindex="0" aria-label="左右滑动查看组图"' : '') +
        css(
          'width:100%;max-width:100%;margin:' +
            (i ? gutter : 0) +
            'px 0 0;line-height:0;letter-spacing:0;font-size:0;white-space:nowrap;text-align:left;' +
            (swipe
              ? 'overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;'
              : ''),
        ) +
        '>' +
        thumb +
        '</section>',
    )
  }
  const tip = swipe
    ? '<section' +
      css(
        'text-align:center;letter-spacing:1px;font-size:12px;font-weight:400;line-height:1.6;margin:8px 0 0;color:' +
          hex(ink, '#5e6370') +
          ';',
      ) +
      '>← 左右滑动查看 ' +
      pictures.length +
      ' 张图片 →</section>'
    : ''
  return (
    '<section style="width:100%;max-width:100%;padding:0;margin:12px auto 20px;text-indent:0;">' +
    rows.join('') +
    tip +
    '</section>'
  )
}
export function render(a: Article, opts: RenderOptions = {}) {
  const s = cleanSettings(a.settings)
  let sequence = 0
  const credited = new Set<string>()
  // Credits are derived at output time so moving or deleting an image always
  // moves or removes its attribution. Handle a unique cover separately.
  function attribution(raw: unknown, cover = false, crop = false) {
    return cleanCredits(raw)
      .filter(isEditorial)
      .filter((v) => v.license.startsWith('CC-BY-') && !credited.has(assetKey(v)))
      .map((v: Editorial) => {
        credited.add(assetKey(v))
        const link = (url: string, text: string) =>
          '<a href="' +
          escapeHtml(url) +
          '" style="color:inherit;text-decoration:underline">' +
          escapeHtml(text) +
          '</a>'
        return (
          '<span style="display:block;text-align:center;margin:6px 0 16px;color:' +
          hex(s.color, '#424242') +
          ';opacity:0.74;font-size:12px;font-weight:400;letter-spacing:0;line-height:1.75;overflow-wrap:anywhere">' +
          (cover ? '封面图' : '配图') +
          ' / ' +
          escapeHtml(v.maker) +
          ' · ' +
          link(stockPage(v), '《' + v.title + '》') +
          '（' +
          escapeHtml(stockSources[v.provider]) +
          '） · ' +
          link(stockLicenses[v.license], v.license.replace(/^CC-/, 'CC ').replace(/-(\d)/, ' $1')) +
          (crop ? ' · 已缩放或转码，按版面裁切展示' : ' · 已缩放或转码') +
          (v.license.startsWith('CC-BY-SA-') ? '，改编图同许可' : '') +
          (v.provider === 'kylin' || v.provider === 'kylinFeed' ? '<br>' + kylinCopyright : '') +
          '</span>'
        )
      })
      .join('')
  }
  function walk(n: Node, depth: number, inside = '', grid = false, boldInk = s.accent, flow?: Flow): string {
    if (n.type === 'text') return inline(n, s, inside === 'codeBlock', boldInk)
    if (n.type === 'hardBreak') return '<br>'
    if (n.type === 'heading' && n.attrs?.level === 2) sequence++
    if (n.type === 'photoSet') {
      const group = renderPhotos(n, opts, s.color, s)
      return (
        group +
        (n.content ?? [])
          .filter((p) => p.type === 'image' && safeImage(p.attrs?.src))
          .map((p) =>
            attribution(
              p.attrs?.credits,
              false,
              n.attrs?.ratio !== '原图' && !(opts.expandSwipe && n.attrs?.layout === 'swipe'),
            ),
          )
          .join('')
      )
    }
    const d = nodeStyle(n, s, { depth, index: sequence, inside, grid, flow })
    if (n.type === 'image') {
      const src = n.attrs?.src
      if (!safeImage(src)) return ''
      return (
        '<img src="' +
        escapeHtml(opts.images?.get(src) ?? imageUrl(src)) +
        '" alt="' +
        escapeHtml(n.attrs?.alt ?? '') +
        '"' +
        css(d.css) +
        '>' +
        attribution(n.attrs?.credits)
      )
    }
    const source = depth === 0 ? opts.editable?.get(n) : undefined
    let attrs =
      source != null && Number.isInteger(source) && source >= 0
        ? ' data-pc-row="' + source + '" title="点此调整第 ' + (source + 1) + ' 段的排版"'
        : ''
    if (d.tag === 'td' || d.tag === 'th') {
      if (n.attrs?.colspan > 1) attrs += ' colspan="' + clamp(n.attrs?.colspan, 1, 100, 1) + '"'
      if (n.attrs?.rowspan > 1) attrs += ' rowspan="' + clamp(n.attrs?.rowspan, 1, 100, 1) + '"'
    }
    if (d.tag === 'ol' && n.attrs?.start > 1) attrs += ' start="' + clamp(n.attrs?.start, 1, 99999, 1) + '"'
    const ink =
      (n.type === 'blockquote' && (n.attrs?.variant ?? s.quote) === 'bold') ||
      n.attrs?.variant === 'tag' ||
      n.type === 'heading'
        ? 'inherit'
        : boldInk
    const accent = flow?.feature && featureAccent(s, flow, n)
    let pos = 0
    let inner = (n.content ?? [])
      .map((x) => {
        if (accent && x.text) {
          const from = Math.max(0, accent.from - pos),
            to = Math.min(x.text.length, accent.to - pos)
          pos += x.text.length
          if (to > from) {
            const segment = (text: string) => inline({ type: 'text', text }, s, false, ink)
            return (
              segment(x.text.slice(0, from)) +
              '<span' +
              css(accent.style) +
              '>' +
              segment(x.text.slice(from, to)) +
              '</span>' +
              segment(x.text.slice(to))
            )
          }
        }
        return walk(x, depth + 1, n.type, grid || (n.type === 'table' && n.attrs?.variant === 'grid'), ink)
      })
      .join('')
    if (n.type === 'paragraph' && !inner) inner = '<br>'
    if (n.type === 'table') inner = '<tbody>' + inner + '</tbody>'
    if (n.type === 'codeBlock') inner = '<code>' + inner + '</code>'
    if (d.rule !== undefined) inner = escapeHtml(d.rule)
    if (d.ornament) inner = d.ornament
    const mark = opts.standalone && n.type === 'heading'
    const before = deco(d.before, mark ? 'before' : undefined)
    const after = deco(d.after, mark ? 'after' : undefined)
    return `<${d.tag}${attrs}${css(d.css)}>${before}${inner}${after}</${d.tag}>`
  }
  const blocks = a.body.content ?? []
  const summary = blocks.map(blockSummary)
  const flow = flowFor(summary, s)
  const photoFirst = !!(opts.header && a.title && flow[0]?.photoFirst)
  const tail = !!a.title && afterTitle(s, summary[photoFirst ? 1 : 0])
  let header = ''
  if (opts.header) {
    if (a.title)
      header =
        '<h1' +
        css(titleCss(s) + 'font-size:' + headlineSize(s, opts.titleSize) + 'px;') +
        '>' +
        masthead(s) +
        escapeHtml(a.title) +
        '</h1>'
    if (a.author || a.date)
      header +=
        '<p' +
        css(metaCss(s) + (tail ? 'margin-bottom:12px;' : '')) +
        '>' +
        [a.author, a.date].filter(Boolean).map(escapeHtml).join('　') +
        '</p>'
    if (tail) header += transitionMarkup(s, 'title')
  }
  const body = blocks
    .map((n, i) => {
      const html = walk(n, 0, '', false, s.accent, flow[i])
      const annotated = opts.review ? html.replace(/^<([a-z0-9]+)/, '<$1 data-annotation="' + i + '"') : html
      return (
        (flow[i].above ? transitionMarkup(s, 'above', n, flow[i].motif) : '') +
        annotated +
        (photoFirst && i === 0 ? header : '') +
        (flow[i].below ? transitionMarkup(s, 'below', n) : '')
      )
    })
    .join('')
  return (
    '<section' +
    css(documentCss(s)) +
    '>' +
    (photoFirst ? '' : header) +
    body +
    (a.cover ? attribution(a.coverCredits, true) : '') +
    '</section>'
  )
}
export function htmlDocument(a: Article, images: Map<string, string>, expandSwipe = false) {
  return (
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="generator" content="PaperCrane"><meta name="author" content="' +
    escapeHtml(a.author) +
    '"><meta name="papercrane-date" content="' +
    escapeHtml(a.date) +
    '"><title>' +
    escapeHtml(a.title) +
    '</title><body style="max-width:680px;margin:0 auto;padding:28px 20px;background:' +
    hex(a.settings.page, '#ffffff') +
    '">' +
    render(a, { header: true, images, expandSwipe, standalone: true }) +
    '</body></html>'
  )
}
export function plain(a: Article, header = false) {
  return [header ? a.title : '', header ? a.author : '', header ? a.date : '', nodeText(a.body)]
    .filter(Boolean)
    .join('\n')
}
export function imagesOf(node: Node, sources = new Set<string>()) {
  if (node.type === 'image' && safeImage(node.attrs?.src)) sources.add(node.attrs!.src)
  node.content?.forEach((n) => imagesOf(n, sources))
  return Array.from(sources)
}
