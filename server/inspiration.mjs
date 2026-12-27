import { createKylin } from './kylin.mjs'
import { pictureCache } from './pictureCache.mjs'
import { createPhotography } from './photography.mjs'
import { createBulletin } from '../src/inspiration/china.ts'
import { HttpError } from './errors.mjs'
import {
  collectionUrl,
  collections,
  isCollection,
  readJson,
  readPhoto,
  feedTTL,
  parseAssets,
  imageOf,
} from '../src/inspiration/sources.ts'
import { readTrends, trendsTTL } from '../src/inspiration/trends.ts'

// A fixed set of public feeds shared across sessions. No incoming URL, article,
// cookie or account configuration is ever included in an upstream request.
export function createInspiration({
  enabled = true,
  chinaOnly = false,
  backup = true,
  cacheDir,
  kylin = true,
  now = Date.now,
  read = readJson,
  request = fetch,
} = {}) {
  const cache = pictureCache(cacheDir)
  const community = createKylin({ request, now, cache })
  const photography = createPhotography({ request, now, limit, cache })
  const bulletin = createBulletin({ now, request, backup })
  const feeds = new Map(),
    loading = new Map(),
    retry = new Map()
  const photos = new Map(),
    pendingPhotos = new Map()
  let photoBytes = 0
  const allowance = new Map()
  function limit(service, cap) {
    const bucket = allowance.get(service)
    if (!bucket || now() - bucket.since >= 60000) {
      allowance.set(service, { since: now(), count: 1 })
      return
    }
    if (bucket.count >= cap) throw new HttpError(429, '素材请求较多，请稍后再试')
    bucket.count++
  }
  async function entries(source, key) {
    const board = source === 'wiki' || source === 'tech' || source === 'search'
    if (
      board
        ? !!key
        : !['museum', 'nature'].includes(source) ||
          !isCollection(key) ||
          (source === 'nature' && !collections[key][1])
    )
      throw new HttpError(404, '此主题没有配置开放来源')
    const id = source + '/' + (key || ''),
      cached = feeds.get(id),
      time = now()
    if (cached && time >= cached.time && time - cached.time < (board ? trendsTTL : feedTTL)) return cached
    if (loading.has(id)) return loading.get(id)
    if (retry.get(id) > time) throw new HttpError(503, '上游暂时不可用，请稍后重试')
    if (loading.size >= 8) throw new HttpError(429, '正在更新其他主题，请稍后重试')
    limit(source, board ? 6 : 24)
    const task = (async () => {
      try {
        const items = board
          ? await readTrends(source, time, read)
          : parseAssets(source, key, await read(collectionUrl(source, key)), time)
        const record = { time, items }
        feeds.set(id, record)
        retry.delete(id)
        return record
      } catch {
        retry.set(id, now() + 60000)
        throw new HttpError(503, '开放来源暂时不可用，已保留本地内容')
      } finally {
        loading.delete(id)
      }
    })()
    loading.set(id, task)
    return task
  }
  async function photo(asset, small) {
    const url = imageOf(asset, small),
      hit = photos.get(url)
    if (hit && now() - hit.time < feedTTL) {
      photos.delete(url)
      photos.set(url, hit)
      return hit.data
    }
    if (hit) {
      photoBytes -= hit.data.byteLength
      photos.delete(url)
    }
    if (pendingPhotos.has(url)) return pendingPhotos.get(url)
    if (pendingPhotos.size >= 12) throw new HttpError(429, '图片正在加载，请稍后重试')
    limit('image', 90)
    const op = readPhoto(url, request)
      .then((data) => {
        photos.set(url, { time: now(), data })
        photoBytes += data.byteLength
        while (photoBytes > 24 * 1024 * 1024) {
          const first = photos.keys().next().value
          photoBytes -= photos.get(first).data.byteLength
          photos.delete(first)
        }
        return data
      })
      .catch(() => {
        throw new HttpError(502, '无法读取图片，请换一张试试')
      })
      .finally(() => pendingPhotos.delete(url))
    pendingPhotos.set(url, op)
    return op
  }
  return async (route, res, json) => {
    if (!enabled) throw new HttpError(403, '服务器已关闭联网素材')
    if (route === '/api/inspiration/china') return json(res, await bulletin())
    if (route === '/api/inspiration/editorial' || route.startsWith('/api/inspiration/editorial/'))
      return photography(route, res, json)
    if (route === '/api/inspiration/kylin' || route.startsWith('/api/inspiration/kylin/')) {
      if (!kylin) throw new HttpError(403, '服务器已关闭优麒麟更新')
      return community(route, res, json)
    }
    if (chinaOnly) throw new HttpError(403, '此工作区仅使用国内来源')
    const path =
      /^\/api\/inspiration\/(wiki|tech|search|nature|museum)(?:\/([a-z]{2,18}))?(?:\/([A-Za-z0-9._-]{1,48})\/(thumb|full)\.jpg)?$/.exec(
        route,
      )
    if (!path) throw new HttpError(404, '未收录的开放来源')
    const [, source, key, id, size] = path
    if (id && !key) throw new HttpError(404, '缺少图片主题')
    const feed = await entries(source, key)
    if (!id) return json(res, feed)
    // Require the exact item to be present in this provider's verified feed,
    // including when the caller knows a valid third-party photo ID.
    const a = feed.items.find((item) => item.id === id)
    if (!a) throw new HttpError(404, '配图已更新，请重新选择')
    const data = await photo(a, size === 'thumb')
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Content-Length': data.byteLength,
      'Cache-Control': 'private, max-age=1800',
    })
    res.end(data)
  }
}
