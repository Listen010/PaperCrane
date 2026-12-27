import http from 'node:http'
import product from '../package.json' with { type: 'json' }
import { readFile } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { openStorage, HttpError, maxBytes, validId } from './storage.mjs'
import { aiSettings, runAI } from './ai.mjs'
import { maxPack } from './catalog.mjs'
import { createInspiration } from './inspiration.mjs'
import { createPhotoSources } from './photoSources.mjs'
import { createPhotoLibrary } from './photoLibrary.mjs'
import { createWeChat } from './wechat.mjs'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}
const hash = (value) => createHash('sha256').update(value).digest()
const local = (host) => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host)
async function body(req, limit = maxBytes) {
  if (!/^application\/json(?:$|;)/i.test(req.headers['content-type'] || ''))
    throw new HttpError(415, '请使用 JSON 格式')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new HttpError(413, '单篇稿件过大，请压缩图片后再试')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString())
    if (!value || typeof value !== 'object') throw Error()
    return value
  } catch {
    throw new HttpError(400, '无法识别请求格式')
  }
}
const json = (res, value, status = 200) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}
export function createApp({
  env = process.env,
  path = resolve(env.DATA_DIR || 'data', 'papercrane.sqlite'),
  dist = resolve('dist'),
  photoRequest = fetch,
} = {}) {
  const ai = aiSettings(env),
    wechat = createWeChat(env)
  const online = env.PAPERCRANE_OFFLINE !== '1'
  const chinaOnly = env.PAPERCRANE_CHINA_ONLY === '1'
  const inspiration = createInspiration({
    enabled: online,
    cacheDir: path === ':memory:' ? undefined : resolve(dirname(path), 'editorial-cache'),
    kylin: env.PAPERCRANE_KYLIN_AUTO !== '0',
    chinaOnly,
    backup: env.PAPERCRANE_HOT_BACKUP !== '0',
  })
  const password = env.PAPERCRANE_PASSWORD
  const publicOrigin = env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN).origin : null
  const reviews = env.PAPERCRANE_REVIEW_LINKS !== '0'
  const host = env.HOST || '127.0.0.1'
  if ((!local(host) || (publicOrigin && !local(new URL(publicOrigin).hostname))) && !password)
    throw Error('非本机访问必须设置 PAPERCRANE_PASSWORD')
  if (password && password.length < 12) throw Error('PAPERCRANE_PASSWORD 至少 12 个字符')
  const store = openStorage(path)
  const webPhotos = online && !chinaOnly && env.PAPERCRANE_WEB_PHOTOS !== '0'
  const library = createPhotoLibrary(store.photos, {
    enabled: webPhotos,
    sources: createPhotoSources({ request: photoRequest, contact: env.PAPERCRANE_CONTACT }),
  })
  const sessions = new Map(),
    attempts = new Map()
  let lastClean = Date.now()
  let inflight = 0
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' blob: data: https:;connect-src 'self' https: blob: data: http://localhost:* http://127.0.0.1:*;worker-src 'self' blob:;object-src 'none';frame-src 'self' blob:;base-uri 'none';form-action 'self';frame-ancestors 'self'",
    )
    try {
      const rawHost = req.headers.host || ''
      if (!/^(?:[a-z0-9._-]+|\[::1\])(?::\d{1,5})?$/i.test(rawHost)) throw new HttpError(400, '主机名无效')
      const origin = new URL('http://' + rawHost)
      if (!password && !local(origin.hostname)) throw new HttpError(403, '仅允许本机访问')
      if (publicOrigin && !local(origin.hostname) && rawHost !== new URL(publicOrigin).host)
        throw new HttpError(403, '站点地址不匹配')
      const target = new URL(req.url, 'http://localhost')
      const route = target.pathname,
        method = req.method
      if (route.startsWith('/api/')) {
        const reqOrigin = req.headers.origin
        if (reqOrigin && reqOrigin !== (publicOrigin || origin.origin))
          throw new HttpError(403, '仅允许同源请求')
        if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, '请从编辑器访问')
        if (method !== 'GET' && req.headers['x-papercrane'] !== '1')
          throw new HttpError(403, '缺少客户端标识')
        const now = Date.now()
        for (const [k, v] of sessions) if (v < now) sessions.delete(k)
        for (const [k, v] of attempts) if (v.expire < now) attempts.delete(k)
        const session = req.headers.cookie?.match(/(?:^|; *)papercrane_session=([a-zA-Z0-9_-]+)/)?.[1]
        const allowed = !password || sessions.has(session)
        if (now - lastClean >= 5 * 60000) {
          store.reviews.purge(now)
          lastClean = now
        }
        if (reviews && method === 'POST' && (route === '/api/view' || route === '/api/feedback')) {
          const input = await body(req, route === '/api/view' ? 256 : 128 * 1024)
          return json(
            res,
            route === '/api/view'
              ? store.reviews.view(input.token)
              : store.reviews.reply(input.token, input.feedback),
          )
        }
        if (route === '/api/status' && method === 'GET')
          return json(res, {
            papercrane: 1,
            version: product.version,
            reviews: allowed && reviews,
            locked: !allowed,
            inspiration: allowed && online,
            editorial: allowed && online,
            kylin: allowed && online && env.PAPERCRANE_KYLIN_AUTO !== '0',
            chinaOnly,
            photos: allowed,
            webPhotos: allowed && webPhotos,
            protected: !!password,
            model: allowed ? (ai?.model ?? null) : null,
            wechat: allowed ? (wechat?.label ?? null) : null,
          })
        if (route === '/api/login' && method === 'POST' && password) {
          const ip = req.socket.remoteAddress
          const limit = attempts.get(ip) ?? { count: 0, expire: now + 60000 }
          if (limit.count >= 10) throw new HttpError(429, '尝试次数过多，请一分钟后重试')
          const input = await body(req, 4096)
          if (typeof input.password !== 'string' || !timingSafeEqual(hash(input.password), hash(password))) {
            limit.count++
            attempts.set(ip, limit)
            throw new HttpError(401, '密码不正确')
          }
          attempts.delete(ip)
          const id = randomBytes(32).toString('base64url')
          sessions.set(id, now + 12 * 3600000)
          res.setHeader(
            'Set-Cookie',
            'papercrane_session=' +
              id +
              '; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200' +
              (publicOrigin?.startsWith('https:') ? '; Secure' : ''),
          )
          return json(res, { ok: true })
        }
        if (!allowed) throw new HttpError(401, '工作区已锁定，请重新登录')
        const review = route.match(/^\/api\/reviews\/([\da-f-]{16,48})(?:\/([\da-f-]{36}))?$/i)
        if (review) {
          if (method === 'DELETE' && review[2]) return json(res, store.reviews.remove(review[1], review[2]))
          if (method === 'GET' && !review[2]) return json(res, store.reviews.list(review[1]))
          if (method === 'POST' && !review[2] && reviews) {
            const input = await body(req, 1024)
            return json(res, store.reviews.create(store.get(review[1]), input), 201)
          }
          throw new HttpError(404, '未启用阅稿链接')
        }
        if (route === '/api/logout' && method === 'POST') {
          sessions.delete(session)
          res.setHeader('Set-Cookie', 'papercrane_session=; Path=/; HttpOnly; Max-Age=0; SameSite=Strict')
          return json(res, { ok: true })
        }
        if (route === '/api/photos' && method === 'GET') return json(res, store.photos.list())
        if (route === '/api/photos/search' && method === 'POST') {
          const input = await body(req, 1024)
          return json(res, await library.search(input))
        }
        const photo = route.match(/^\/api\/photos\/([a-f0-9]{64})(?:\/(thumb\.jpg|full\.jpg|proof\.json))?$/)
        if (photo) {
          if (method === 'DELETE' && !photo[2]) return json(res, store.photos.remove(photo[1]))
          if (method === 'GET' && photo[2]) {
            if (photo[2] === 'proof.json') return json(res, store.photos.read(photo[1], 'proof'))
            const bytes = store.photos.read(photo[1], photo[2] === 'thumb.jpg' ? 'thumb' : 'full')
            res.writeHead(200, {
              'Content-Type': 'image/jpeg',
              'Content-Length': bytes.length,
              'Cache-Control': 'private, no-store',
            })
            return res.end(bytes)
          }
        }
        if (route.startsWith('/api/inspiration/') && method === 'GET')
          return await inspiration(route, res, json)
        if (route === '/api/materials/index.json' && method === 'GET') return json(res, store.catalog.index())
        if (route === '/api/materials' && method === 'POST')
          return json(res, store.catalog.publish(await body(req, maxPack + 1024)))
        const resource = route.match(/^\/api\/materials\/([a-f0-9]{64})\.json$/)
        if (resource && method === 'GET') return json(res, store.catalog.read(resource[1]))
        if (resource && method === 'DELETE') return json(res, store.catalog.remove(resource[1]))
        if (route === '/api/wechat/draft' && method === 'POST') {
          if (!wechat) throw new HttpError(409, '服务器尚未配置微信公众号')
          const input = await body(req)
          if (typeof input.id !== 'string' || !validId.test(input.id))
            throw new HttpError(400, '稿件编号无效')
          return json(res, await wechat.sync(store.get(input.id), input))
        }
        if (route === '/api/ai' && method === 'POST') {
          if (inflight >= 3) throw new HttpError(429, '模型繁忙，请稍后再试')
          const payload = await body(req, 320000)
          const abort = new AbortController()
          res.once('close', () => abort.abort())
          inflight++
          try {
            return json(res, await runAI(ai, payload, abort.signal))
          } finally {
            inflight--
          }
        }
        if (route === '/api/drafts' && method === 'GET') return json(res, store.list())
        const match = route.match(/^\/api\/drafts\/([\da-f-]+)(?:\/(versions)(?:\/(\d+))?)?$/i)
        if (match && validId.test(match[1])) {
          const [, id, version, n] = match
          if (method === 'GET')
            return json(
              res,
              version ? (n ? store.version(id, Number(n)) : store.versions(id)) : store.get(id),
            )
          if (!version && method === 'PUT') {
            const d = await body(req)
            if (id !== d.id) throw new HttpError(400, '稿件编号不一致')
            return json(res, store.save(d, d.checkpoint))
          }
          if (!version && method === 'DELETE')
            return json(res, store.remove(id, Number(target.searchParams.get('rev'))))
        }
        throw new HttpError(404, '不存在的接口')
      }
      if (!['GET', 'HEAD'].includes(method)) throw new HttpError(405, '请求方法不支持')
      const rel = route === '/' ? 'index.html' : route.slice(1)
      const file = resolve(dist, rel)
      if (
        !/^[\w./-]+$/.test(rel) ||
        !file.startsWith(resolve(dist) + sep) ||
        rel.split('/').some((p) => p.startsWith('.')) ||
        !mime[extname(file)]
      )
        throw new HttpError(404, '文件不存在')
      const data = await readFile(file).catch(() => {
        throw new HttpError(404, '请先运行 npm run build')
      })
      res.writeHead(200, {
        'Content-Type': mime[extname(file)],
        'Content-Length': data.length,
        'Cache-Control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      })
      res.end(method === 'HEAD' ? undefined : data)
    } catch (e) {
      if (!(e instanceof HttpError)) console.error('PaperCrane request error:', e.code ?? e.name)
      if (!res.headersSent && !res.destroyed)
        json(
          res,
          { error: e instanceof HttpError ? e.message : '服务器出现错误，当前稿件尚未保存' },
          e.status ?? 500,
        )
    }
  })
  server.on('close', () => store.close())
  return server
}
