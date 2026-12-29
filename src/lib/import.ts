import { imageRef } from './assets'
import { DOMParser as PMParser, type Schema } from '@tiptap/pm/model'
import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'
import { unzipSync } from 'fflate'
import {
  bodyOf,
  blank,
  imageNode,
  nodeText,
  normalize,
  para,
  safeImage,
  safeLink,
  type Article,
  type Node,
} from '../content/article'
import { bodyCards, clamp, frames, hex, titleCards, type Layout } from '../content/themes'
import { captionOf, focusAt, photoOptions } from './photos'
import { checkedCredits } from '../inspiration/sources'
import { colorValue } from './render'
const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false, typographer: false })
const acceptedNodes = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'blockquote',
  'horizontalRule',
  'image',
  'photoSet',
  'bulletList',
  'orderedList',
  'listItem',
  'codeBlock',
  'hardBreak',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
])
const acceptedMarks = new Set(['bold', 'italic', 'underline', 'strike', 'code'])
const strings = ['variant', 'textAlign', 'language']
export const importTypes = '.docx,.md,.markdown,.txt,.html,.htm,.json'
export function cleanTree(schema: Schema, raw: Node, offline = false) {
  let count = 0
  function scan(n: Node, depth = 0): Node {
    if (++count > 60000 || depth > 36 || !n?.type || !acceptedNodes.has(n.type))
      throw Error('文档包含不支持的组件或嵌套过深')
    const out: Node = { type: n.type }
    if (n.type === 'text') {
      if (!n.text || typeof n.text !== 'string') throw Error('文字结构有误')
      out.text = n.text
    }
    if (Array.isArray(n.marks))
      out.marks = n.marks.flatMap((m): NonNullable<Node['marks']> => {
        if (acceptedMarks.has(m.type)) return [{ type: m.type }]
        const a = m.attrs ?? {}
        if (m.type === 'link' && safeLink(a.href)) return [{ type: 'link', attrs: { href: a.href } }]
        if (m.type === 'highlight')
          return [{ type: 'highlight', attrs: { color: colorValue(a.color, '#fff1a8') } }]
        if (m.type === 'textStyle') {
          const attrs: Record<string, string> = {}
          if (a.color) attrs.color = colorValue(a.color, '#30343a')
          if (typeof a.fontSize === 'string' && /^[0-9]{1,2}px$/.test(a.fontSize))
            attrs.fontSize = clamp(parseInt(a.fontSize), 10, 60, 16) + 'px'
          return Object.keys(attrs).length ? [{ type: 'textStyle', attrs }] : []
        }
        return []
      })
    const a = n.attrs ?? {},
      attrs: Record<string, unknown> = {}
    if (n.type === 'photoSet') Object.assign(attrs, photoOptions(a))
    if (
      typeof a.card === 'string' &&
      ((n.type === 'heading' && Object.hasOwn(titleCards, a.card)) ||
        (n.type === 'paragraph' && Object.hasOwn(bodyCards, a.card)))
    )
      attrs.card = a.card
    if (n.type === 'image') {
      if (typeof a.frame === 'string' && Object.hasOwn(frames, a.frame)) attrs.frame = a.frame
      if (a.caption) attrs.caption = captionOf(a.caption)
      if (a.focusX != null) attrs.focusX = focusAt(a.focusX)
      if (a.focusY != null) attrs.focusY = focusAt(a.focusY)
      if (!safeImage(a.src) || (offline && /^https:/i.test(a.src)))
        throw Error('只支持内置插图、内嵌图片或安全的 HTTPS 图片链接。素材包不允许远程图片。')
      attrs.src = a.src
      if (a.credits && a.src.startsWith('data:image/')) attrs.credits = checkedCredits(a.credits)
      attrs.alt = typeof a.alt === 'string' ? a.alt.slice(0, 480) : ''
    }
    if (n.type === 'heading') attrs.level = Math.round(clamp(a.level, 1, 6, 2))
    for (const key of strings)
      if (typeof a[key] === 'string' && /^[a-zA-Z0-9_+-]{1,32}$/.test(a[key])) attrs[key] = a[key]
    if (a.textAlign && !['left', 'right', 'center', 'justify'].includes(a.textAlign)) delete attrs.textAlign
    for (const key of ['line', 'gap', 'fontPx', 'space', 'pad', 'percent', 'corner', 'start'])
      if (typeof a[key] === 'number') attrs[key] = clamp(a[key], 0, 99999, 0)
    if (typeof a.indent === 'boolean') attrs.indent = a.indent
    for (const key of ['ink', 'paper']) if (a[key]) attrs[key] = hex(a[key])
    for (const key of ['colspan', 'rowspan']) if (a[key]) attrs[key] = Math.round(clamp(a[key], 1, 64, 1))
    if (Object.keys(attrs).length) out.attrs = attrs
    if (Array.isArray(n.content)) out.content = n.content.map((c) => scan(c, depth + 1))
    return out
  }
  const doc = schema.nodeFromJSON(scan(raw))
  doc.check()
  return doc.toJSON() as Node
}
function sanitize(html: string, allowStyles = false, images?: Map<string, string>) {
  const standalone = !allowStyles && !!exportHead(html)
  const cleaned = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'a',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'strong',
      'b',
      'em',
      'i',
      'u',
      'ins',
      's',
      'del',
      'strike',
      'br',
      'mark',
      'blockquote',
      'code',
      'pre',
      'hr',
      'section',
      'article',
      'div',
      'span',
      'ol',
      'ul',
      'li',
      'img',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'tfoot',
      'figure',
      'figcaption',
    ],
    ALLOWED_ATTR: [
      'href',
      'src',
      'alt',
      'start',
      'colspan',
      'rowspan',
      ...(standalone ? ['data-pc-decoration'] : []),
      ...(allowStyles
        ? [
            'style',
            'data-pc-credits',
            'data-caption',
            'data-pc-x',
            'data-pc-y',
            'data-gutter',
            'data-radius',
            'data-photo-set',
            'data-ratio',
          ]
        : []),
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  })
  if (!cleaned) throw Error('没有可用的文章内容')
  if (standalone) {
    // Strip exactly the unedited, generated text at its original heading edge.
    // Do not guess from "01" or punctuation in a hand-written heading.
    // Check both edges before removing either one, including on empty headings.
    const marks = [...cleaned.querySelectorAll('span[data-pc-decoration]')].filter((el) => {
      const heading = el.parentElement
      if (!heading || !/^H[1-6]$/.test(heading.tagName) || el.childElementCount) return false
      const mark = el.getAttribute('data-pc-decoration')
      const label = el.textContent ?? ''
      return (
        (el === heading.firstChild &&
          mark === 'before-' + label &&
          /^[「—●A-Z0-9一二三四五六七八九十、]+$/.test(label)) ||
        (el === heading.lastChild && mark === 'after-' + label && /^[」—]$/.test(label))
      )
    })
    marks.forEach((mark) => mark.remove())
  }
  for (const el of cleaned.querySelectorAll('[style]')) {
    const node = el as HTMLElement
    const safe = [
      'font-style',
      'font-weight',
      'text-decoration',
      'text-decoration-line',
      'color',
      'text-align',
      'font-size',
    ]
      .map((k) => [k, node.style.getPropertyValue(k)])
      .filter(([, v]) => v && !/url|var\(|[\\"'<>;]/i.test(v))
    node.removeAttribute('style')
    for (const [k, v] of safe) node.style.setProperty(k, v)
  }
  for (const el of cleaned.querySelectorAll('a'))
    if (!safeLink(el.getAttribute('href'))) el.removeAttribute('href')
  for (const img of cleaned.querySelectorAll('img')) {
    const url = imageRef(img.getAttribute('src') ?? '')
    if (url && images?.has(url)) img.setAttribute('src', images.get(url)!)
    else if (!safeImage(url) || url.startsWith('https://papercrane.invalid/image/'))
      img.replaceWith(document.createTextNode('〔请补图：' + (img.alt || '图片来源不可用') + '〕'))
  }
  for (const span of cleaned.querySelectorAll('th,td'))
    for (const key of ['rowspan', 'colspan'])
      if (Number(span.getAttribute(key)) > 64) span.removeAttribute(key)
  for (const p of cleaned.querySelectorAll('p:has(>img:only-child)'))
    if (!p.textContent?.trim()) p.replaceWith(...p.childNodes)
  return cleaned
}
export function cleanPaste(html: string) {
  const host = document.createElement('div')
  host.append(sanitize(html, true))
  return host.innerHTML
}
export function fromHTML(schema: Schema, html: string, images?: Map<string, string>) {
  const fragment = sanitize(html, false, images)
  return cleanTree(schema, PMParser.fromSchema(schema).parse(fragment).toJSON())
}
export function fromText(
  schema: Schema,
  value: string,
  mode: 'markdown' | 'text' | 'html' = 'text',
  attachments?: Map<string, string>,
) {
  const images = new Map(attachments)
  let raw = value.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '')
  if (mode !== 'text' && raw.includes('data:image/'))
    raw = raw.replace(/data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z\d+/]+=*/gi, (src) => {
      const ref = 'https://papercrane.invalid/image/' + (images.size + 1)
      images.set(ref, src)
      return ref
    })
  if (raw.length > 500000) throw Error('文字过长，请拆分为多篇文章')
  if (mode === 'html') return fromHTML(schema, raw, images)
  if (mode === 'text')
    return bodyOf(
      raw
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => para(line)),
    )
  // Treat each non-empty prose line as a paragraph, while preserving Markdown structures.
  const parsed = fromHTML(schema, markdown.render(raw), images)
  const blocks = (parsed.content ?? []).flatMap((node) => {
    if (node.type !== 'paragraph' || !node.content?.some((child) => child.type === 'hardBreak')) return [node]
    const list: Node[] = [{ ...node, content: [] }]
    for (const n of node.content)
      if (n.type === 'hardBreak') list.push({ ...node, content: [] })
      else list.at(-1)!.content!.push(n)
    return list
  })
  return bodyOf(blocks)
}
export function hasMarkdown(value: string) {
  return /^(?:#{1,6}\s|>\s|[-*+]\s|\d+\.\s[^\n]*\n\d+\.\s|~~~|\x60\x60\x60)|\*\*[^\n]+\*\*|\[[^\]]*\]\(https?:/m.test(
    value,
  )
}
function headingIndex(blocks: Node[]) {
  return blocks[0]?.type === 'image' && blocks[1]?.type === 'heading' && blocks[1].attrs?.level === 1 ? 1 : 0
}
export function articleFromBody(body: Node, settings: Layout, firstLine = true, fallback = ''): Article {
  const blocks = [...(body.content ?? [])],
    index = headingIndex(blocks),
    first = blocks[index]
  let title = ''
  if (
    firstLine &&
    first &&
    ['paragraph', 'heading'].includes(first.type ?? '') &&
    blocks.length > 1 &&
    nodeText(first).trim().length > 0 &&
    nodeText(first).length <= (first.type === 'heading' && first.attrs?.level === 1 ? 300 : 120)
  ) {
    title = nodeText(first).trim()
    blocks.splice(index, 1)
  }
  return { ...blank(), title: title || fallback.slice(0, 150), body: bodyOf(blocks), settings }
}
function exportHead(source: string) {
  return source
    .slice(0, 5000)
    .match(
      /<meta name="generator" content="PaperCrane"><meta name="author" content="[^"<>]*"><meta name="papercrane-date" content="[^"<>]*"><title>[^<]*<\/title>/,
    )
}
// Standalone exports preserve a visible byline in plain text. Only consume it
// when it exactly matches the exported fields and is in its expected position.
// Never treat a date-like paragraph or a third-party author's name as metadata.
function exportedArticle(source: string, body: Node, settings: Layout): Article | undefined {
  const marker = exportHead(source)
  if (!marker) return
  const head = new DOMParser().parseFromString(marker[0], 'text/html').head
  const field = (name: string) =>
    head.querySelector<HTMLMetaElement>('meta[name="' + name + '"]')?.content ?? ''
  const title = head.querySelector('title')?.textContent ?? ''
  const author = field('author')
  const date = field('papercrane-date')
  if (title.length > 300 || author.length > 80 || date.length > 40) return
  const blocks = [...(body.content ?? [])]
  const index = title ? headingIndex(blocks) : 0
  const visible = (s: string) => s.replace(/[ \r\n\t]+/g, ' ').trim()
  if (title) {
    const heading = blocks[index]
    if (
      heading?.type !== 'heading' ||
      heading.attrs?.level !== 1 ||
      visible(nodeText(heading)) !== visible(title)
    )
      return
    blocks.splice(index, 1)
  }
  const line = [author, date].filter(Boolean).join('　')
  if (line) {
    const byline = blocks[index]
    if (byline?.type !== 'paragraph' || visible(nodeText(byline)) !== visible(line)) return
    blocks.splice(index, 1)
  }
  return { ...blank(), settings, title, author, date, body: bodyOf(blocks) }
}
export async function importArticle(schema: Schema, file: File, settings: Layout): Promise<Article> {
  if (file.size > 24 * 1024 * 1024) throw Error('文件超过 24 MB，请压缩后导入')
  const ext = file.name.split('.').at(-1)?.toLowerCase()
  let body: Node
  if (ext === 'docx') {
    const data = await file.arrayBuffer()
    let total = 0,
      count = 0
    unzipSync(new Uint8Array(data), {
      filter: (f) => {
        total += f.originalSize
        if (total > 60 * 1024 * 1024 || ++count > 3000) throw Error('Word 解压后文件过大，请先压缩图片')
        return false
      },
    })
    const { default: mod } = await import('mammoth/mammoth.browser')
    const res = await mod.convertToHtml(
      { arrayBuffer: data },
      {
        styleMap: [
          "p[style-name='标题'] => h1:fresh",
          "p[style-name='标题 1'] => h1:fresh",
          "p[style-name='标题 2'] => h2:fresh",
          "p[style-name='引用'] => blockquote > p:fresh",
        ],
      },
    )
    body = fromHTML(schema, res.value)
  } else {
    const source = await file.text()
    if (ext === 'json') {
      const parsed = JSON.parse(source)
      const article = normalize(parsed.article ?? parsed)
      return { ...article, body: cleanTree(schema, article.body) }
    }
    if (!['md', 'markdown', 'html', 'htm', 'txt'].includes(ext ?? ''))
      throw Error('请使用 DOCX、Markdown、TXT、HTML 或纸鹤 JSON 文件')
    body = fromText(schema, source, ext === 'txt' ? 'text' : ext?.startsWith('htm') ? 'html' : 'markdown')
    if (ext === 'html' || ext === 'htm') {
      const exported = exportedArticle(source, body, settings)
      if (exported) return exported
    }
  }
  const first = body.content?.[headingIndex(body.content ?? [])]
  const title = nodeText(first ?? {})
  const promote =
    (first?.type === 'heading' && first.attrs?.level === 1) ||
    (first?.type === 'paragraph' && title.length <= 38 && !/[。；！]$/.test(title.trim()))
  return articleFromBody(body, settings, promote, file.name.replace(/\.[^.]+$/, ''))
}
export function readBlob(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('图片读取失败'))
    reader.readAsDataURL(blob)
  })
}
export async function imageFile(file: File): Promise<Node> {
  if (!/^image\/(jpeg|png|gif|webp|avif)$/i.test(file.type) || file.size > 20 * 1024 * 1024)
    throw Error('请选择小于 20 MB 的 PNG、JPEG、WebP、AVIF 或 GIF')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('此图片不能解码，请更换图片')
  })
  let src
  try {
    if (
      file.type !== 'image/gif' &&
      (file.size > 1.3 * 1024 * 1024 || bitmap.width > 1800 || bitmap.height > 5500)
    ) {
      const ratio = Math.min(1, 1800 / bitmap.width, 5500 / bitmap.height)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * ratio)
      canvas.height = Math.round(bitmap.height * ratio)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      src = canvas.toDataURL('image/jpeg', 0.91)
    } else src = await readBlob(file)
  } finally {
    bitmap.close()
  }
  if (!safeImage(src)) throw Error('图片无法用于排版')
  return imageNode(src, file.name.replace(/\.[^.]+$/, ''))
}
