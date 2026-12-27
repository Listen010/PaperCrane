// The only outbound operations are the four allow-listed, documented WeChat APIs below.
// Content is rendered from the saved document. No HTML or remote URL is accepted from the client.
import { createHash } from 'node:crypto'
import { HttpError } from './storage.mjs'
import { render, imagesOf } from '../src/lib/render.ts'
import { nodeText } from '../src/content/article.ts'

const origin = 'https://api.weixin.qq.com/cgi-bin/'
const quota = 1024 * 1024
const asError = (message) => new HttpError(400, message)
const len = (s) => Array.from(s).length
function file(raw, name) {
  if (typeof raw !== 'string' || !/^data:image\/(jpeg|png);base64,[a-z0-9+/]+=*$/i.test(raw))
    throw asError('请使用 JPEG 或 PNG 格式的配图')
  const bytes = Buffer.from(raw.split(',')[1], 'base64')
  const isJPEG = raw.startsWith('data:image/jpeg;')
  const signature = isJPEG ? 'ffd8ff' : '89504e470d0a1a0a'
  if (
    bytes.length >= quota ||
    bytes.length < 20 ||
    bytes.subarray(0, signature.length / 2).toString('hex') !== signature
  )
    throw asError('图片格式不正确或单张超过 1 MB')
  const form = new FormData()
  form.set(
    'media',
    new Blob([bytes], { type: isJPEG ? 'image/jpeg' : 'image/png' }),
    name + (isJPEG ? '.jpg' : '.png'),
  )
  return form
}
function checkHTML(html) {
  if (len(html) >= 20000 || Buffer.byteLength(html) >= quota)
    throw asError('排版后超过微信草稿接口长度限制，请缩短文章、减少组件或使用复制方式')
}
function apiError(stage, result) {
  const code = Number(result?.errcode)
  const explanation =
    {
      40164: '请在微信平台检查 IP 白名单',
      40013: '请检查 AppID',
      40125: '请检查 AppSecret',
      40001: '请检查凭证',
      40014: '访问凭证无效',
      42001: '访问凭证已过期',
      45009: '微信接口请求次数超限',
      48001: '当前公众号没有接口权限',
      40007: '素材 ID 无效',
      40009: '图片大小或格式不支持',
      45003: '标题超长',
      45004: '正文超长',
    }[code] || '请在公众号后台核对权限或内容'
  return new HttpError(
    502,
    stage + '失败' + (Number.isFinite(code) ? '（微信错误码 ' + code + '）' : '') + '，' + explanation,
  )
}

export function createWeChat(env, send = fetch) {
  const appId = env.WECHAT_APP_ID?.trim(),
    secret = env.WECHAT_APP_SECRET?.trim()
  if (!appId || !secret) return null
  const label = env.WECHAT_ACCOUNT_NAME?.trim() || '公众号（尾号 ' + appId.slice(-4) + '）'
  let token = '',
    expiry = 0
  const completed = new Map()
  let locked = false
  async function call(stage, path, data, qs = {}) {
    const url = new URL(path, origin)
    for (const [k, v] of Object.entries(qs)) url.searchParams.set(k, v)
    const form = data instanceof FormData
    let res
    try {
      res = await send(url, {
        method: 'POST',
        headers: form ? {} : { 'Content-Type': 'application/json' },
        body: form ? data : JSON.stringify(data),
        signal: AbortSignal.timeout(30000),
        redirect: 'error',
      })
    } catch {
      throw new HttpError(502, stage + '时网络异常。请先核对微信草稿箱，再决定是否重试')
    }
    const result = await res.json().catch(() => null)
    if (!res.ok || !result || Number(result.errcode)) {
      if ([40001, 40014, 42001].includes(result?.errcode)) {
        token = ''
        expiry = 0
      }
      throw apiError(stage, result)
    }
    return result
  }
  async function access() {
    if (token && Date.now() < expiry) return token
    const response = await call('获取微信凭证', 'stable_token', {
      grant_type: 'client_credential',
      appid: appId,
      secret,
      force_refresh: false,
    })
    if (!response.access_token) throw apiError('获取微信凭证', response)
    expiry = Date.now() + Math.max(0, Number(response.expires_in) - 300) * 1000
    token = response.access_token
    return token
  }
  async function sync(draft, payload) {
    if (payload.confirm !== true || draft.rev !== payload.rev)
      throw new HttpError(409, '稿件已更新或尚未确认，请刷新后核对并重试')
    if (locked) throw new HttpError(409, '有稿件正在同步，请稍后重试')
    if (!draft.title.trim() || len(draft.title) > 32) throw asError('草稿标题应为 1 到 32 个字')
    if (len(draft.author) > 16) throw asError('草稿署名应控制在 16 个字内')
    const digest = typeof payload.digest === 'string' ? payload.digest.trim() : ''
    if (len(digest) > 120) throw asError('摘要过长，请精简到 120 字内')
    const sources = imagesOf(draft.body)
    if (sources.some((s) => /^https:|^data:image\/gif/i.test(s)))
      throw asError('请先将外链或 GIF 图片替换为本地静态图片')
    if (!sources.length && !nodeText(draft.body).trim()) throw asError('请先填写正文')
    if (!Array.isArray(payload.images) || payload.images.length !== sources.length)
      throw asError('图片与保存的稿件不一致')
    const cover = file(payload.cover, 'cover')
    const pictures = payload.images.map((data, i) => file(data, 'image-' + (i + 1)))
    const key =
      draft.id +
      ':' +
      draft.rev +
      ':' +
      createHash('sha256').update(digest).update('\0').update(payload.cover).digest('hex')
    if (completed.has(key)) return { ...completed.get(key), reused: true }
    checkHTML(
      render(draft, {
        expandSwipe: true,
        images: new Map(sources.map((s) => [s, 'https://mmbiz.qpic.cn/' + 'a'.repeat(128)])),
      }),
    )
    locked = true
    try {
      const auth = { access_token: await access() }
      const map = new Map()
      for (let i = 0; i < pictures.length; i++) {
        const uploaded = await call('上传第 ' + (i + 1) + ' 张配图', 'media/uploadimg', pictures[i], auth)
        if (typeof uploaded.url !== 'string' || !/^https?:\/\/[a-z\d.-]+\.qpic\.cn\//i.test(uploaded.url))
          throw apiError('上传正文图片', uploaded)
        map.set(sources[i], uploaded.url)
      }
      const content = render(draft, { expandSwipe: true, images: map })
      checkHTML(content)
      const asset = await call('上传封面', 'material/add_material', cover, { ...auth, type: 'image' })
      if (!asset.media_id) throw apiError('上传封面', asset)
      const article = {
        article_type: 'news',
        title: draft.title,
        author: draft.author,
        digest,
        content,
        thumb_media_id: asset.media_id,
        need_open_comment: 0,
      }
      const saved = await call('新增微信草稿', 'draft/add', { articles: [article] }, auth)
      if (typeof saved.media_id !== 'string') throw apiError('新增微信草稿', saved)
      const result = { mediaId: saved.media_id, account: label }
      if (completed.size >= 128) completed.delete(completed.keys().next().value)
      completed.set(key, result)
      return result
    } finally {
      locked = false
    }
  }
  return { label, sync }
}
