// Public title index for mainland editorial teams. Only keep this response in
// memory, never in a draft, the template library, IndexedDB or a server log.
import { agent, readLimited } from './sources.ts'

export const platforms = ['weibo', 'baidu', 'zhihu', 'douyin'] as const
export type Platform = (typeof platforms)[number]
export const platformNames = { weibo: '微博', baidu: '百度', zhihu: '知乎', douyin: '抖音' }
// Links for deliberate navigation only. Never fetch a platform page automatically.
export const platformPages: Record<Platform, string> = {
  weibo: 'https://s.weibo.com/top/summary?cate=realtimehot',
  baidu: 'https://top.baidu.com/board?tab=realtime',
  zhihu: 'https://www.zhihu.com/hot',
  douyin: 'https://www.douyin.com/hot',
}
export function isPlatform(value: unknown): value is Platform {
  return typeof value === 'string' && Object.hasOwn(platformNames, value)
}
export const indexDocs = 'https://douyinhuo.cn/api/docs'
export const backupDocs = 'https://uapis.cn/docs/api-reference/get-misc-hotboard'
export const indexUrl = 'https://douyinhuo.cn/api/data?platform=' + platforms.join(',') + '&limit=30'
const fallbackUrl = (platform: Platform) => 'https://uapis.cn/api/v1/misc/hotboard?type=' + platform
export type Entry = { rank: number; title: string; url: string }
export type Snapshot = { source: 'index' | 'backup'; updated: number; items: Entry[] }
export type Bulletin = { checked: number; boards: Partial<Record<Platform, Snapshot>> }

const minute = 60000
export const checkInterval = 30 * minute
const backupInterval = 180 * minute
const lifetime = 720 * minute
export const beijing = (n: number) => new Date(n + 480 * minute).toISOString().slice(0, 16).replace('T', ' ')
export const delayed = (snapshot: Snapshot, now: number) => now - snapshot.updated > 120 * minute
function timely(time: number, now: number) {
  return Number.isSafeInteger(time) && time <= now + 5 * minute && now - time < lifetime
}
// Rebuild only known article/search paths. Drop redirects, trackers, credentials,
// non-platform hosts, fragments and unrelated query fields before returning links.
function directLink(platform: Platform, link: unknown) {
  if (typeof link !== 'string' || link.length > 2600 || !link.startsWith('https://')) return ''
  try {
    const url = new URL(link)
    if (url.username || url.password || url.port || url.hash) return ''
    const { hostname, pathname, searchParams } = url
    if (platform === 'weibo' || platform === 'baidu') {
      const key = platform === 'weibo' ? 'q' : 'wd'
      const base = platform === 'weibo' ? 'https://s.weibo.com/weibo' : 'https://www.baidu.com/s'
      const q = searchParams.get(key)?.trim()
      if (url.origin + pathname === base && q && q.length <= 220 && clean(q))
        return base + '?' + key + '=' + encodeURIComponent(q)
    }
    if (platform === 'zhihu' && hostname === 'www.zhihu.com' && /^\/question\/[1-9]\d{0,21}$/.test(pathname))
      return url.origin + pathname
    if (platform === 'douyin' && hostname === 'www.douyin.com') {
      if (/^\/hot\/[1-9]\d{0,21}$/.test(pathname)) return url.origin + pathname
      if (/^\/search\/[^/]+$/.test(pathname)) {
        const term = decodeURIComponent(pathname.slice(8)).trim()
        if (term && term.length <= 220 && clean(term) && !/[\\/]/.test(term))
          return url.origin + '/search/' + encodeURIComponent(term)
      }
    }
  } catch {
    // One malformed entry must not disable the other platforms.
  }
  return ''
}
const clean = (s: string) =>
  !/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>{}]/u.test(s)

function entries(platform: Platform, raw: unknown, backup = false): Entry[] {
  if (!Array.isArray(raw)) return []
  const items: Entry[] = []
  for (const [i, item] of raw.slice(0, 30).entries()) {
    const rank = backup ? i + 1 : item?.rank
    if (typeof item?.title !== 'string' || !Number.isSafeInteger(rank) || rank < 1 || rank > 100) continue
    const title = item.title.trim().replace(/ +/g, ' ')
    const url = directLink(platform, item.url)
    if (!title || title.length > 220 || !clean(title) || !url) continue
    if (!items.some((x) => x.rank === rank || x.title === title || x.url === url))
      items.push({ rank, title, url })
  }
  return items.sort((a, b) => a.rank - b.rank)
}

export function parseIndex(raw: unknown, now: number) {
  const data = raw as {
    last_update?: string
    platforms?: { id?: string; status?: string; stale?: boolean; items?: unknown }[]
  }
  const value = data?.last_update
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value) ||
    !Array.isArray(data.platforms)
  )
    throw Error('热榜索引格式有变')
  const updated = Date.parse(value.replace(' ', 'T') + '+08:00')
  if (!timely(updated, now) || beijing(updated) !== value.slice(0, 16)) throw Error('热榜索引已过期')
  const boards: Bulletin['boards'] = {}
  for (const row of data.platforms.slice(0, 12)) {
    if (!isPlatform(row?.id) || row.status !== 'ok' || (row.stale !== undefined && row.stale !== false))
      continue
    const items = entries(row.id, row.items)
    if (items.length) boards[row.id] = { updated, source: 'index', items }
  }
  return boards
}
export function parseBackup(platform: Platform, raw: unknown, now: number): Snapshot | undefined {
  const data = raw as { type?: string; list?: unknown; update_time?: string }
  if (
    data?.type !== platform ||
    typeof data.update_time !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(data.update_time)
  )
    return
  const updated = Date.parse(data.update_time)
  if (!timely(updated, now) || new Date(updated).toISOString().slice(0, 19) !== data.update_time.slice(0, 19))
    return
  const items = entries(platform, data.list, true)
  if (items.length) return { updated, source: 'backup', items }
}

// Validate same-origin JSON as well. If a platform fails, retain its own time
// and label the last in-memory result separately from a fresh response.
export function sanitizeBulletin(raw: unknown, now: number): Bulletin {
  const data = raw as Bulletin
  if (!timely(data?.checked, now) || !data.boards) throw Error('近期榜单暂不可用')
  const boards: Bulletin['boards'] = {}
  for (const platform of platforms) {
    const row = data.boards[platform]
    if (!row || !timely(row.updated, now) || !['index', 'backup'].includes(row.source)) continue
    const items = entries(platform, row.items)
    if (items.length) boards[platform] = { source: row.source, updated: row.updated, items }
  }
  return { checked: data.checked, boards }
}

async function readResponse(r: Response) {
  if (!/^application\/json(?:;|$)/i.test(r.headers.get('content-type') ?? '')) {
    await r.body?.cancel()
    throw Error('热榜暂不可用')
  }
  return JSON.parse(new TextDecoder().decode(await readLimited(r, 384 * 1024))) as unknown
}

type Options = {
  now?: () => number
  request?: typeof fetch
  backup?: boolean
  pause?: (ms: number) => Promise<void>
}
export function createBulletin({
  now = Date.now,
  request = fetch,
  backup = false,
  pause = (ms) => new Promise<void>((r) => setTimeout(r, ms)),
}: Options = {}) {
  let previous: Bulletin | undefined
  let conditional: { tag: string; boards: Bulletin['boards'] } | undefined
  let running: Promise<Bulletin> | undefined
  let retryAfter = 0
  const nextBackup = new Map<Platform, number>()
  const get = (url: string, tag = '', ms = 4700) => {
    const headers: Record<string, string> = {}
    if (typeof window === 'undefined') headers['User-Agent'] = agent
    if (tag) headers['If-None-Match'] = tag
    return request(url, {
      signal: AbortSignal.timeout(ms),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      headers,
    })
  }
  async function refresh() {
    const checked = now()
    let boards: Bulletin['boards'] = {}
    try {
      const r = await get(indexUrl, conditional?.tag)
      if (r.status === 304 && conditional) {
        boards = sanitizeBulletin({ checked, boards: conditional.boards }, checked).boards
      } else {
        const data = parseIndex(await readResponse(r), checked)
        const tag = r.headers.get('etag')
        conditional = tag && /^(?:W\/)?"[!#-~]{1,128}"$/.test(tag) ? { tag, boards: data } : undefined
        boards = { ...data }
      }
    } catch {
      // Only the B/S server may use the limited, anonymous secondary feed.
    }
    if (backup && checked >= retryAfter) {
      const missing = platforms.filter(
        (p) => (!boards[p] || delayed(boards[p]!, checked)) && (nextBackup.get(p) ?? 0) <= checked,
      )
      const until = now() + 4450
      for (const [i, key] of missing.entries()) {
        if (i) await pause(300)
        if (now() + 350 > until) break
        nextBackup.set(key, checked + backupInterval)
        try {
          const r = await get(fallbackUrl(key), '', Math.min(2100, Math.max(350, until - now())))
          if (r.status === 429 || r.status === 403 || r.status === 402) {
            const delay = Number(r.headers.get('retry-after')) * 1000
            retryAfter =
              checked +
              Math.max(
                backupInterval,
                Number.isFinite(delay) ? delay : 0,
                Date.parse(r.headers.get('retry-after') ?? '') - checked || 0,
              )
            await r.body?.cancel()
            break
          }
          const other = parseBackup(key, await readResponse(r), checked)
          if (other && (!boards[key] || other.updated > boards[key]!.updated)) boards[key] = other
        } catch {
          // A missing source is explicitly shown as unavailable in the UI.
        }
      }
    }
    for (const platform of platforms) {
      const old = previous?.boards[platform]
      if (
        old?.source === 'backup' &&
        timely(old.updated, checked) &&
        (!boards[platform] || old.updated > boards[platform]!.updated)
      )
        boards[platform] = old
    }
    previous = { checked, boards }
    return previous
  }
  return () => {
    const time = now()
    if (previous && time >= previous.checked && time - previous.checked < checkInterval)
      return Promise.resolve(sanitizeBulletin(previous, time))
    if (!running)
      running = refresh().finally(() => {
        running = undefined
      })
    return running
  }
}

export async function localBulletin(request = fetch) {
  const response = await request('/api/inspiration/china', {
    signal: AbortSignal.timeout(11500),
    cache: 'no-store',
  })
  return sanitizeBulletin(await readResponse(response), Date.now())
}
