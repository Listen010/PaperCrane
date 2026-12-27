import { assetUrl } from '../lib/assets'
import { browserOnly, resources } from '../lib/store'
import {
  assetKey,
  collectionUrl,
  collections,
  day,
  feedTTL,
  imageOf,
  parseAssets,
  readJson,
  readPhoto,
  validAsset,
  type Asset,
  type PictureSource,
  type Provider,
  type Collection,
} from './sources'
import { isEditorial } from './stock'
import { isGraphic } from './graphic'
import { readTrends, recent, trendsTTL, type Board, type Trend } from './trends'
import snapshots from './selection.json'

export const bundled: Asset[] = (snapshots as unknown[]).filter(validAsset)
const shipped = new Set(bundled.map(assetKey))
export const isBundled = (a: PictureSource) =>
  isEditorial(a)
    ? a.provider !== 'forum' && a.provider !== 'kylinFeed'
    : isGraphic(a) || shipped.has(assetKey(a))
export const getSrc = (a: Asset, small = false) => {
  if (!validAsset(a)) throw Error('素材来源记录无效')
  if (isBundled(a)) return assetUrl('/open/' + assetKey(a) + '.jpg')
  if (browserOnly) return imageOf(a, small)
  return (
    '/api/inspiration/' + a.provider + '/' + a.key + '/' + a.id + '/' + (small ? 'thumb' : 'full') + '.jpg'
  )
}
export const supports = (provider: Provider, key: Collection) =>
  provider === 'nature' ? !!collections[key][1] : !browserOnly
export type Result<T> = { time: number; items: T[]; cached?: boolean; failed?: boolean }
export const distinct = (list: Asset[]) => Array.from(new Map(list.map((a) => [assetKey(a), a])).values())
const pending = new Map<string, Promise<Result<unknown>>>()
const attempts = new Map<string, number>()
async function query<T>(
  slug: string,
  ttl: number,
  expiry: number,
  validate: (x: T) => boolean,
  remote: () => Promise<T[]>,
  retry = false,
): Promise<Result<T>> {
  const key = 'inspiration-2/' + slug
  if (pending.has(key)) return pending.get(key) as Promise<Result<T>>
  const load = async () => {
    const now = Date.now()
    function parse(row?: Result<T>) {
      if (
        !row ||
        !Array.isArray(row.items) ||
        !Number.isSafeInteger(row.time) ||
        row.time > now + 300000 ||
        now - row.time >= expiry
      )
        return
      return { items: row.items.filter(validate), time: row.time }
    }
    const last = parse(await resources.get<Result<T>>(key).catch(() => undefined))
    if (last && now - last.time < ttl && !retry) return last
    const fallback = { ...(last ?? { time: 0, items: [] }), cached: !!last, failed: true }
    if ((attempts.get(key) ?? 0) > now && !retry) return fallback
    try {
      const request = async () => {
        const r = await fetch('/api/inspiration/' + slug, { signal: AbortSignal.timeout(14000) })
        if (!r.ok) throw Error()
        return r.json()
      }
      const next = parse(browserOnly ? { time: now, items: await remote() } : await request())
      if (!next) throw Error()
      attempts.delete(key)
      await resources.put(key, next).catch(() => null)
      return next
    } catch {
      attempts.set(key, now + 120000)
      return fallback
    }
  }
  const task = load().finally(() => pending.delete(key))
  pending.set(key, task)
  return task
}
export function fetchTrends(board: Board, retry = false) {
  return query<Trend>(
    board,
    trendsTTL,
    8 * 3600000,
    (t) =>
      t?.board === board &&
      typeof t?.label === 'string' &&
      t.label.length <= 24 &&
      typeof t.sourceId === 'string' &&
      Number.isSafeInteger(t.score) &&
      recent(t, Date.now()),
    () => readTrends(board, Date.now()),
    retry,
  )
}
export function fetchAssets(provider: Provider, key: Collection, retry = false): Promise<Result<Asset>> {
  if (!supports(provider, key)) return Promise.resolve({ time: 0, items: [] })
  return query<Asset>(
    provider + '/' + key,
    feedTTL,
    day * 3,
    (x) => validAsset(x) && x.key === key && x.provider === provider,
    async () => parseAssets(provider, key, await readJson(collectionUrl(provider, key)), Date.now()),
    retry,
  )
}

// Convert at selection time. The stored article has no cross-site URLs and
// does not retain the upstream photo file's EXIF or location data.
const converted = new Map<string, Promise<string>>()
export function inlinePhoto(a: Asset): Promise<string> {
  const key = assetKey(a)
  const existing = converted.get(key)
  if (existing) return existing
  if (converted.size >= 12) converted.delete(converted.keys().next().value!)
  const load = async () => {
    const src = getSrc(a)
    const data = await readPhoto(src, (url, opts) =>
      fetch(url, { ...opts, credentials: src.startsWith('/') ? 'same-origin' : 'omit' }),
    )
    const img = await createImageBitmap(new Blob([data as BlobPart], { type: 'image/jpeg' }))
    try {
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 1280 / Math.max(img.width, img.height))
      canvas.width = Math.round(img.width * ratio)
      canvas.height = Math.round(img.height * ratio)
      if (canvas.width < 100 || canvas.height < 75) throw Error()
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const result = canvas.toDataURL('image/jpeg', 0.91)
      if (!result.startsWith('data:image/jpeg;')) throw Error()
      return result
    } finally {
      img.close()
    }
  }
  const task = load().catch(() => {
    converted.delete(key)
    throw Error('这张图片暂时无法载入，请换一张或选用离线精选')
  })
  converted.set(key, task)
  return task
}
