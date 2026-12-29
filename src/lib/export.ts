import { imageRef, imageUrl } from './assets'
import { isEditorial, creditInfo } from '../inspiration/stock'
import { creditFile, creditMap, formatCredits, stockFileIndex } from '../inspiration/credits'
import { readBlob } from './import'
import { hasSwipe } from './photos'
import { htmlDocument, imagesOf, plain, render } from './render'
import { imageNode, type Article, type Node } from '../content/article'
import type { PictureSource } from '../inspiration/sources'
import { zipSync, strToU8 } from 'fflate'

export const filename = (name: string) =>
  (name.trim() || '未命名文章').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 80)
export function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}
export function saveText(name: string, value: string, type = 'text/plain') {
  download(new Blob([value], { type: type + ';charset=utf-8' }), name)
}
const artCache = new Map<string, Promise<string>>()
export async function localImages(a: Article) {
  const result = new Map<string, string>()
  await Promise.all(
    imagesOf(a.body)
      .filter((src) => src.startsWith('/art/'))
      .map(async (src) => {
        if (!artCache.has(src))
          artCache.set(
            src,
            fetch(imageUrl(src))
              .then((r) => {
                if (!r.ok) throw Error('配图加载失败')
                return r.blob()
              })
              .then(readBlob)
              .catch((e) => {
                artCache.delete(src)
                throw e
              }),
          )
        result.set(src, await artCache.get(src)!)
      }),
  )
  return result
}
export function manualCopy(html: string, raw: string) {
  const active = document.activeElement
  const node = document.createElement('div')
  node.style.cssText = 'position:fixed;top:0;left:-20000px;width:480px;'
  node.contentEditable = 'true'
  node.innerHTML = html
  document.body.append(node)
  const selection = window.getSelection(),
    range = document.createRange()
  const previous = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null
  range.selectNodeContents(node)
  selection?.removeAllRanges()
  selection?.addRange(range)
  const handler = (e: ClipboardEvent) => {
    if (!e.clipboardData) return
    e.preventDefault()
    e.clipboardData.setData('text/html', html)
    e.clipboardData.setData('text/plain', raw)
  }
  document.addEventListener('copy', handler)
  try {
    if (!document.execCommand('copy')) throw Error('无法写入剪贴板，请在预览中选择正文后手动复制')
  } finally {
    document.removeEventListener('copy', handler)
    node.remove()
    selection?.removeAllRanges()
    if (active instanceof HTMLElement) active.focus({ preventScroll: true })
    if (previous && previous.commonAncestorContainer.isConnected) selection?.addRange(previous)
  }
}
export async function copyRich(
  a: Article,
  header = false,
  provided?: Map<string, string>,
  expandSwipe = false,
) {
  const raw = plain(a, header)
  const promise = (provided ? Promise.resolve(provided) : localImages(a)).then((images) =>
    render(a, { header, images, expandSwipe }),
  )
  if (navigator.clipboard?.write && window.ClipboardItem) {
    try {
      const item = new ClipboardItem({
        'text/html': promise.then((html) => new Blob([html], { type: 'text/html' })),
        'text/plain': new Blob([raw], { type: 'text/plain' }),
      })
      await navigator.clipboard.write([item])
      return
    } catch {
      /* Insecure contexts and embedded browsers can still support the copy event. */
    }
  }
  manualCopy(await promise, raw)
}
export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return
  } catch {
    const node = document.createElement('textarea')
    node.value = value
    node.style.cssText = 'position:fixed;left:-9999px;'
    document.body.append(node)
    node.select()
    try {
      if (!document.execCommand('copy')) throw Error('请手动选择并复制文字')
    } finally {
      node.remove()
    }
  }
}
export async function markdownOf(a: Article, editorHtml: string, attachments?: Map<string, string>) {
  const [{ default: TurndownService }, { gfm }, images] = await Promise.all([
    import('turndown'),
    import('turndown-plugin-gfm'),
    attachments ? Promise.resolve(new Map<string, string>()) : localImages(a),
  ])
  const td = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
  })
  td.use(gfm)
  const template = document.createElement('template')
  template.innerHTML = editorHtml
  const wrapper = template.content
  for (const rule of wrapper.querySelectorAll('[data-separator]'))
    rule.replaceWith(document.createElement('hr'))
  for (const img of wrapper.querySelectorAll('img')) {
    const src = imageRef(img.getAttribute('src') ?? '')
    img.setAttribute('src', src)
    if (img.closest('[data-photo-set]')) {
      const caption = img.getAttribute('data-caption')
      const block = document.createElement('p')
      img.replaceWith(block)
      block.append(img)
      if (caption) {
        const label = document.createElement('p')
        label.textContent = caption
        block.after(label)
      }
    }
    const url = images.get(src)
    if (attachments && src.startsWith('data:')) {
      const alias = 'https://papercrane.invalid/image/' + (attachments.size + 1)
      attachments.set(alias, src)
      img.setAttribute('src', alias)
    } else if (url) img.setAttribute('src', url)
  }
  const notes = attachments
    ? []
    : [
        ...new Set(
          Array.from(creditMap(a).values())
            .flat()
            .filter(isEditorial)
            .filter((v) => v.license.startsWith('CC-BY-'))
            .map((v) => creditInfo(v).replaceAll('\n', '  \n')),
        ),
      ]
  return (
    (a.title ? '# ' + a.title + '\n\n' : '') +
    td.turndown(template.innerHTML) +
    (notes.length ? '\n\n---\n\n配图署名\n\n' + notes.join('\n\n') : '')
  )
}
export async function saveArtwork(blob: Blob, name: string, assets: PictureSource[]) {
  const base = filename(name)
  if (!assets.length) {
    download(blob, base + '.jpg')
    return false
  }
  const credits = formatCredits([{ files: ['image.jpg'], assets }])
  const files = {
    'image.jpg': new Uint8Array(await blob.arrayBuffer()),
    'credits.txt': strToU8(
      credits + '\n\n本图经纸鹤合成。发布时请保留需要署名的作品信息、链接及许可，留意相同方式共享的要求。',
    ),
  }
  download(
    new Blob([zipSync(files, { level: 1 }) as BlobPart], { type: 'application/zip' }),
    base + '-含来源.zip',
  )
  return true
}
// Keep the editable article and its originals even if one remote group cannot
// be rasterized. The manifest explains every fallback; missing images are not
// silently replaced by blank areas.
async function addCollages(a: Article, names: Map<string, string>, files: Record<string, Uint8Array>) {
  if (!a.body.content?.some((n) => n.type === 'photoSet')) return ''
  const { rasterGroup } = await import('./mosaic')
  const content: Node[] = [],
    notes: string[] = [],
    extra: string[] = []
  const outputNames = new Map(names)
  let i = 0
  for (const block of a.body.content) {
    if (block.type !== 'photoSet') {
      content.push(block)
      continue
    }
    const number = ++i
    try {
      const { blob, assets } = await rasterGroup(block, a.settings)
      const src = await readBlob(blob)
      const key = 'collages/' + String(number).padStart(2, '0') + '.jpg'
      const alt = (block.content ?? [])
        .map((n) => n.attrs?.caption || n.attrs?.alt || '')
        .filter(Boolean)
        .join(' / ')
      const credits = formatCredits([{ files: [key], assets }])
      if (credits) extra.push(credits)
      files[key] = new Uint8Array(await blob.arrayBuffer())
      outputNames.set(src, key)
      const pic = imageNode(src, alt || '拼图 ' + number, 100, assets)
      pic.attrs = { ...pic.attrs, frame: 'none', corner: 0 }
      content.push(pic)
      notes.push('组图 ' + number + ' → ' + key)
    } catch (error) {
      content.push(block)
      notes.push('组图 ' + number + ' 保留原结构，' + (error instanceof Error ? error.message : '无法合成'))
    }
  }
  files['article-flat.html'] = strToU8(
    htmlDocument({ ...a, body: { ...a.body, content } }, outputNames, true),
  )
  files['collages/readme.txt'] = strToU8(
    [
      'article-flat.html 将可合成的组图转成单张 JPG，横滑展开，动图只取静态画面。',
      'article.html 保留原版式，article.papercrane.json 可重新编辑。发布时请保留署名。',
      ...notes,
    ].join('\n'),
  )
  return extra.join('\n\n')
}
export async function saveBundle(a: Article) {
  const images = await localImages(a),
    names = new Map<string, string>(),
    files: Record<string, Uint8Array> = {}
  let index = 0
  for (const url of imagesOf(a.body)) {
    index++
    const source = images.get(url) ?? url
    if (!source.startsWith('data:')) continue
    const ext = source.slice(11, source.indexOf(';')).replace('jpeg', 'jpg')
    const name = 'images/' + String(index).padStart(2, '0') + '.' + ext
    names.set(url, name)
    const bytes = atob(source.split(',')[1])
    files[name] = Uint8Array.from(bytes, (c) => c.charCodeAt(0))
  }
  const credits = [creditFile(a, names), await addCollages(a, names, files)].filter(Boolean).join('\n\n')
  if (credits) files['credits.txt'] = strToU8(credits)
  files['article.html'] = strToU8(htmlDocument(a, names))
  if (hasSwipe(a.body)) files['article-static.html'] = strToU8(htmlDocument(a, names, true))
  files['article.txt'] = strToU8(plain(a, false))
  files['title.txt'] = strToU8(a.title)
  if (a.digest) files['digest.txt'] = strToU8(a.digest)
  let coverFile = ''
  if (a.cover) {
    const cover = await localImageBlob(a.cover)
    coverFile = 'cover.' + imageExtension(cover)
    files[coverFile] = new Uint8Array(await cover.arrayBuffer())
  }
  const indexRows = await stockFileIndex(a, names, coverFile, files)
  if (indexRows.length) files['image-sources.json'] = strToU8(JSON.stringify(indexRows, null, 2) + '\n')
  files['article.papercrane.json'] = strToU8(backup(a))
  download(
    new Blob([zipSync(files, { level: 1 }) as BlobPart], { type: 'application/zip' }),
    filename(a.title) + '-发稿包.zip',
  )
}
export const backup = (a: Article) =>
  JSON.stringify({
    format: 'papercrane',
    version: 1,
    article: {
      title: a.title,
      author: a.author,
      date: a.date,
      cover: a.cover,
      coverCredits: a.coverCredits,
      digest: a.digest,
      body: a.body,
      settings: a.settings,
    },
  })
export async function saveHtml(a: Article) {
  saveText(filename(a.title) + '.html', htmlDocument(a, await localImages(a)), 'text/html')
}
export async function longImage(a: Article) {
  const { toBlob } = await import('html-to-image')
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;top:0;left:-20000px;background:white;width:540px;'
  const page = document.createElement('div')
  page.style.cssText =
    'box-sizing:border-box;padding:32px 28px;width:540px;background:' + a.settings.page + ';'
  const images = await localImages(a)
  for (const src of imagesOf(a.body).filter((src) => /^https:/i.test(src))) {
    try {
      const response = await fetch(src, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
      })
      if (!response.ok) throw Error()
      const data = await response.blob()
      if (!/^image\/(png|jpeg|webp|gif|avif)$/i.test(data.type)) throw Error()
      images.set(src, await readBlob(data))
    } catch {
      throw Error('外链图无法导出，先下载并替换为本地图片')
    }
  }
  page.innerHTML = render(a, { header: true, images, expandSwipe: true })
  holder.append(page)
  document.body.append(holder)
  try {
    await document.fonts.ready
    await Promise.all(Array.from(page.querySelectorAll('img')).map((img) => img.decode()))
    const ratio = Math.min(2, 15500 / page.scrollHeight)
    if (ratio < 0.8) throw Error('文章太长，请拆分后导出，或使用打印保存 PDF')
    const blob = await toBlob(page, {
      pixelRatio: ratio,
      skipFonts: true,
      backgroundColor: a.settings.page,
      cacheBust: false,
    })
    if (!blob || blob.size < 256) throw Error('长图生成失败，请改用 HTML 导出')
    download(blob, filename(a.title) + '.png')
  } finally {
    holder.remove()
  }
}
export async function printDoc(a: Article) {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;bottom:0;left:-9999px;width:760px;height:600px;border:0'
  const html = htmlDocument(a, await localImages(a), true)
  const loaded = new Promise<void>((resolve) => {
    iframe.onload = () => resolve()
  })
  iframe.srcdoc = html
  document.body.append(iframe)
  await loaded
  const target = iframe.contentWindow
  if (!target) {
    iframe.remove()
    throw Error('无法打开打印窗口')
  }
  target.addEventListener('afterprint', () => iframe.remove(), { once: true })
  target.print()
  setTimeout(() => iframe.remove(), 120000)
}

export async function localImageBlob(src: string) {
  if (!/^\/art\/[a-z]+\.jpg$|^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(src))
    throw Error('此图来自外链，请先用本地图替换')
  const res = await fetch(imageUrl(src))
  if (!res.ok) throw Error('配图读取失败')
  return res.blob()
}
function imageExtension(blob: Blob) {
  return blob.type.split('/')[1].replace(/jpeg/i, 'jpg')
}
export async function saveImage(src: string, name: string) {
  const blob = await localImageBlob(src)
  download(blob, filename(name) + '.' + imageExtension(blob))
}
export async function copyImage(src: string) {
  if (!navigator.clipboard?.write || !window.ClipboardItem)
    throw Error('浏览器不支持图片剪贴板，请下载图片后上传')
  if (/^data:image\/gif/i.test(src)) throw Error('复制图片会丢失 GIF 动画，请下载原图上传')
  const png = async () => {
    const blob = await localImageBlob(src)
    if (blob.type === 'image/png') return blob
    const image = await createImageBitmap(blob)
    try {
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 4096 / image.width, 8192 / image.height)
      canvas.width = Math.max(1, Math.round(image.width * ratio))
      canvas.height = Math.max(1, Math.round(image.height * ratio))
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(Error('图片编码失败'))), 'image/png'),
      )
    } finally {
      image.close()
    }
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })])
  } catch {
    throw Error('无法复制图片，请允许剪贴板权限或下载图片')
  }
}
