// Read the public wallpaper submissions of the Chinese AOSC community. Every
// candidate has to pass its own rights checks. The terms for an event, an
// author, or a different work never imply a license for the current image.
import { pictureCache, bitmapDimensions } from './pictureCache.mjs'
import { HttpError } from './errors.mjs'
import { agent, day, isoDay, readLimited } from '../src/inspiration/sources.ts'
import { cleanEditorial, safeLabel, stockIndex } from '../src/inspiration/stock.ts'

const home = 'https://bbs.aosc.io'
const official = /^安同(?:\s*\+\s*星霞)?\s*OS\s*壁纸征集公告[（(]20\d\d\s*年[上下]半年[）)]$/
const blocked =
  /\bN[CＤD]\b|BY[\s-]*N[CD]|非商业|非商用|禁止|仅限|限于|保留权利|不可商用|不允许|不得|另行授权|不支持商用|仅供|侵删|转载自|版权归|AI\s*(生成|绘[画制]|作画|辅助)|AIGC|文生图|画师授权|Unsplash|Pixabay|Pexels|商标|拼图|拼了|贴纸|平铺图案|趣味组|水印|有效期|已撤回|已删除|撤销|取消授权/i
const tagLine = /^(?:壁纸|照片|图片|作品)?(?:许可(?:证)?|协议|授权)\s*[:：]\s*(.*)$/i
const named = /^(?:壁纸|照片|图片|作品)?(?:标题|名称)\s*[:：]\s*(.+)$/
function permission(text) {
  const code = text
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '-')
  if (/^CC-?0(?:-1\.0)?$/.test(code)) return 'CC0'
  if (/^CC-BY(?:-SA)?-4\.0$/.test(code)) return code
}
// Discourse records the original dimensions and the actual thumbnail variants.
// Keep only typed hash/dimension tokens. Even a compromised feed cannot choose
// a new host, an arbitrary path or a redirect for the downloader.
function imageRecord(html) {
  const source =
    /<a class="lightbox" href="https:\/\/bbs\.aosc\.io\/uploads\/default\/original\/1X\/([a-f0-9]{40})\.(jpeg|jpg|png)"/.exec(
      html,
    )
  const size = /<span class="informations">(\d{3,5})×(\d{3,5})\s/.exec(html)
  if (!size || !source) return
  const [, id, ext] = source
  const width = Number(size[1]),
    height = Number(size[2])
  if (Math.max(width, height) < 850 || width * height > 55e6) return
  const variants = Array.from(
    html.matchAll(
      /https:\/\/bbs\.aosc\.io\/uploads\/default\/optimized\/1X\/([a-f0-9]{40})_2_(\d{3,4})x(\d{3,4})\.(jpeg|jpg|png)\b/g,
    ),
  )
    .filter((m) => m[1] === id && Number(m[2]) <= 1800 && Number(m[3]) <= 1800)
    .sort((a, b) => Number(a[2]) - Number(b[2]))
  if (!variants.length) return
  const path = (m) => 'optimized/1X/' + id + '_2_' + m[2] + 'x' + m[3] + '.' + m[4]
  const biggest = variants.at(-1)
  // Prefer the public high-resolution, re-encoded version for size and privacy.
  return {
    id,
    width,
    height,
    thumb: path(variants[0]),
    full:
      Math.max(Number(biggest[2]), Number(biggest[3])) >= 950
        ? path(biggest)
        : 'original/1X/' + id + '.' + ext,
  }
}
function textParts(html, images) {
  return html
    .replace(/<div class="lightbox-wrapper">[\s\S]{0,8000}?<\/a><\/div>/gi, (block) => {
      images.push(imageRecord(block))
      return '\n\u0001\n'
    })
    .replace(/<br\s*\/?>|<\/?(?:p|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}
export function readSubmission(topic, p, time) {
  const cooked = p?.cooked
  if (
    !p ||
    p.hidden ||
    p.deleted_at ||
    p.user_deleted ||
    p.post_number < 2 ||
    p.post_type !== 1 ||
    typeof cooked !== 'string' ||
    cooked.length > 150000 ||
    !cooked.includes('lightbox-wrapper') ||
    /<aside|<blockquote|<del\b|<s>|[\x00-\x08]/i.test(cooked)
  )
    return []
  const images = []
  const lines = textParts(cooked, images)
  if (
    !images.length ||
    images.length > 60 ||
    images.length !== (cooked.match(/class="lightbox-wrapper"/g) || []).length ||
    lines.some((s) => blocked.test(s))
  )
    return []
  const authors = new Set(),
    licenses = []
  for (const [i, line] of lines.entries()) {
    const author = line.match(/^(?:壁纸|图片|作品)?作者(?:名称|名)?\s*[:：]\s*(.+)$/)
    if (author) {
      const by = author[1].trim()
      if (!safeLabel(by) || by.length > 48) return []
      authors.add(by)
    }
    const declaration = line.match(tagLine)
    if (declaration) {
      const value = permission(declaration[1])
      if (!value) return []
      licenses.push({ i, value })
    } else if (
      /(?:CC\s*[- ]?\s*(?:by|0)|许可|授权|协议|版权|限制|不得使用|commercial|permission)/i.test(line)
    )
      return []
  }
  if (authors.size !== 1 || !licenses.length || new Set(licenses.map((l) => l.value)).size !== 1) return []
  const maker = Array.from(authors)[0],
    license = licenses[0].value
  const positions = lines.flatMap((s, i) => (s === '\u0001' ? [i] : []))
  const atEnd = licenses.length === 1 && licenses[0].i > positions.at(-1)
  const titles = lines.map((v) => v.match(named)?.[1]).filter(Boolean)
  const results = []
  for (const [j, i] of positions.entries()) {
    const photo = images[j]
    if (!photo) continue
    const block = lines.slice(i + 1, positions[j + 1])
    if (!atEnd && !block.some((v) => tagLine.test(v))) continue
    let title = block.map((v) => v.match(named)?.[1]).find(Boolean)
    // A couple of long albums give a short caption immediately below each
    // photo, then one author and license at the end. Never use arbitrary fields.
    if (
      !title &&
      !titles.length &&
      atEnd &&
      images.length > 1 &&
      block[0] &&
      /^[\p{Script=Han}][\p{Script=Han} 0-9“”·、-]{1,22}$/u.test(block[0]) &&
      !/作者|地址|地点|方式|联系|邮箱|通讯|省|投稿|简介|拍摄/.test(block[0])
    )
      title = block[0]
    if (!title && titles.length === 1 && atEnd && images.length > 1) title = titles[0]
    if (!title || /^无题$|^未命名$|^测试$/.test(title)) continue
    const item = cleanEditorial({
      provider: 'forum',
      id: photo.id,
      title,
      maker,
      license,
      medium: /插画|手绘|绘画|数字绘制/.test(lines.join(' ')) ? 'art' : 'photo',
      checked: isoDay(time),
      published: String(p.created_at).slice(0, 10),
      topic,
      post: p.post_number,
      width: photo.width,
      height: photo.height,
    })
    if (item) results.push({ item, thumb: photo.thumb, full: photo.full })
  }
  return results
}
// Skip prints with a camera label or identifying watermark in the bottom margin.
const omitted = [
  '0a385ba940ea44ba4d378eac85fbc988d366964b',
  '8aab7e9ba386ea981636bc56f6025cd94f5dae83',
  'cf3ee4847ed42aeb4e768411e3f52f181c80aebf',
]
export const duplicateImages = () =>
  new Set([
    ...omitted,
    ...Array.from(stockIndex.values())
      .map((a) => a.original)
      .filter(Boolean),
  ])
export function createPhotography({
  request = fetch,
  now = Date.now,
  limit = () => {},
  cache = pictureCache(),
} = {}) {
  let restored
  let last,
    task,
    retryAt = 0,
    index = new Map(),
    pageCache = new Map()
  const byteCache = new Map(),
    loading = new Map()
  let bytes = 0
  async function get(path, signal) {
    return request(home + path, {
      headers: { 'User-Agent': agent },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal,
    })
  }
  async function feed(path) {
    const r = await get(path, AbortSignal.timeout(6500))
    return JSON.parse(new TextDecoder().decode(await readLimited(r, 3 * 1024 * 1024)))
  }
  async function readTopic(topic) {
    const rows = []
    const id = topic.id
    let page = 1,
      count = 1
    do {
      const payload = await feed('/t/' + id + '.json' + (page > 1 ? '?page=' + page : ''))
      const posts = payload?.post_stream?.posts
      if (payload?.id !== id || !official.test(payload?.title) || !Array.isArray(posts) || !posts.length)
        throw Error('征集页格式变化')
      if (page === 1)
        count = Math.min(
          5,
          Math.ceil((payload.post_stream.stream?.length || topic.posts_count || posts.length) / posts.length),
        )
      for (const p of posts) rows.push(...readSubmission(id, p, now()))
      page++
    } while (page <= count)
    return rows
  }
  async function restore() {
    const saved = await cache.read('forum')
    if (
      !saved ||
      !Number.isSafeInteger(saved.time) ||
      saved.time > now() ||
      now() - saved.time > 7 * day ||
      !Array.isArray(saved.entries) ||
      saved.entries.length > 200
    )
      return
    const known = duplicateImages()
    for (const entry of saved.entries) {
      const item = cleanEditorial(entry?.item)
      if (item?.provider !== 'forum' || known.has(item.id)) continue
      const { thumb, full } = entry
      if (
        ![thumb, full].every(
          (path) =>
            typeof path === 'string' &&
            /^(?:optimized\/1X\/[a-f0-9]{40}_2_\d{3,4}x\d{3,4}|original\/1X\/[a-f0-9]{40})\.(png|jpe?g)$/.test(
              path,
            ) &&
            path.includes('/' + item.id),
        )
      )
        continue
      index.set(item.id, { item, thumb, full })
    }
    last = {
      time: saved.time,
      partial: !!saved.partial,
      items: [...index.values()].map((e) => e.item).sort((a, b) => b.published.localeCompare(a.published)),
    }
  }
  async function update() {
    const topics = (await feed('/c/announcements/8.json'))?.topic_list?.topics
    if (!Array.isArray(topics)) throw Error('找不到征集目录')
    const wanted = topics
      .filter((t) => Number.isSafeInteger(t?.id) && t.id >= 2 && t.id < 1e8 && official.test(t.title))
      .sort((a, b) => b.id - a.id)
      .slice(0, 3)
    if (!wanted.length) throw Error('征集目录格式变化')
    const next = new Map(),
      known = duplicateImages(),
      pages = new Map()
    let partial = false,
      success = 0
    const all = await Promise.allSettled(
      wanted.map((t) => {
        const hit = pageCache.get(t.id)
        return hit && hit.version && hit.version === t.last_posted_at && now() - hit.time < day * 5
          ? hit.rows
          : readTopic(t)
      }),
    )
    all.forEach((result, i) => {
      const topic = wanted[i]
      if (result.status === 'rejected') {
        partial = true
        return
      }
      success++
      pages.set(topic.id, {
        time: pageCache.get(topic.id)?.rows === result.value ? pageCache.get(topic.id).time : now(),
        version: topic.last_posted_at,
        rows: result.value,
      })
      for (const entry of result.value)
        if (!known.has(entry.item.id) && next.size < 200) {
          known.add(entry.item.id)
          next.set(entry.item.id, entry)
        }
    })
    if (!success) throw Error('暂时无法读取征集页')
    index = next
    pageCache = pages
    const time = now()
    await cache.save('forum', { time, partial, entries: [...index.values()] })
    return {
      time,
      partial,
      items: [...next.values()].map((v) => v.item).sort((a, b) => b.published.localeCompare(a.published)),
    }
  }
  async function sync() {
    restored ??= restore()
    await restored
    const time = now()
    if (last && time >= last.time && time - last.time < (last.partial ? 60 * 60 * 1000 : day)) return last
    if (task) return task
    const fail = () => {
      if (last && time - last.time < 7 * day) return { ...last, stale: true }
      throw new HttpError(503, '安同投稿暂时未更新，可继续使用本地图库')
    }
    if (time < retryAt) return fail()
    task = update()
      .then(
        (r) => {
          last = r
          return r
        },
        () => {
          retryAt = now() + 15 * 60000
          return fail()
        },
      )
      .finally(() => {
        task = undefined
      })
    return task
  }
  async function load(path, key) {
    const type = path.endsWith('.png') ? 'image/png' : 'image/jpeg'
    const saved = await cache.get(key)
    if (saved && bitmapDimensions(saved)?.type === type) return { data: saved, type }
    const r = await get('/uploads/default/' + path, AbortSignal.timeout(12500))
    if (r.headers.get('content-type')?.split(';')[0].toLowerCase() !== type) {
      await r.body?.cancel().catch(() => null)
      throw Error('格式不符')
    }
    const data = await readLimited(r, 6 * 1024 * 1024)
    const shape = bitmapDimensions(Buffer.from(data.buffer, data.byteOffset, data.byteLength))
    if (
      shape?.type !== type ||
      shape.width * shape.height > 55e6 ||
      Math.min(shape.width, shape.height) < 100
    )
      throw Error('格式不符')
    await cache.put(key, data)
    byteCache.set(path, { data, type, time: now() })
    bytes += data.byteLength
    while (bytes > 32 * 1024 * 1024) {
      const key = byteCache.keys().next().value
      bytes -= byteCache.get(key).data.byteLength
      byteCache.delete(key)
    }
    return { data, type }
  }
  return async (route, res, json) => {
    if (route === '/api/inspiration/editorial') return json(res, await sync())
    const match = route.match(/^\/api\/inspiration\/editorial\/([a-f0-9]{40})\/(full|thumb)$/)
    if (!match) throw new HttpError(404, '未收录的配图')
    await sync()
    const path = index.get(match[1])?.[match[2]]
    if (!path) throw new HttpError(404, '投稿未收录或已更新')
    const cached = byteCache.get(path)
    if (cached && now() - cached.time >= day) {
      bytes -= cached.data.byteLength
      byteCache.delete(path)
    }
    if (!byteCache.has(path) && !loading.has(path)) {
      if (loading.size >= 16) throw new HttpError(429, '正在载入配图，请稍后再试')
      limit('editorial', 100)
      loading.set(
        path,
        load(path, match[1] + '-' + match[2])
          .catch(() => {
            throw new HttpError(502, '原图不可用，请换一张试试')
          })
          .finally(() => loading.delete(path)),
      )
    }
    const { data, type } = byteCache.get(path) ?? (await loading.get(path))
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.byteLength,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(data)
  }
}
