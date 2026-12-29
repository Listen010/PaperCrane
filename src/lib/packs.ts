import type { CoverProject } from './cover'
import { checkedCredits, type PictureSource } from '../inspiration/sources'
import type { Schema } from '@tiptap/pm/model'
import { normalize, safeImage, uid, type Article, type Node } from '../content/article'
import { byTheme, cleanSettings, type Layout } from '../content/themes'
import { readEdition, type Edition } from './editions'
import { cleanTree } from './import'
import { resources } from './store'

export interface PersonalTemplate {
  id: string
  name: string
  settings: Layout
  cover: string
  sample?: Article
  edition?: Edition
}
export interface Pack {
  format: 'papercrane-pack'
  version: number
  id: string
  name: string
  author: string
  license: string
  source?: string
  templates: PersonalTemplate[]
  images: { name: string; src: string; credits?: PictureSource[] }[]
  blocks: { name: string; content: Node[] }[]
}
export interface Installation {
  current: Pack
  previous?: Pack
  origin?: string
}
export type Library = {
  defaultId?: string
  dictionary?: string
  designs?: CoverProject[]
  saved: PersonalTemplate[]
  stars: string[]
  snippets: Pack['blocks']
  packs: Installation[]
  uploads: Pack['images']
}
export const emptyLibrary: Library = { saved: [], stars: [], snippets: [], packs: [], uploads: [] }
// Templates persisted before title cards and frames have no suite fields.
// Upgrade both sides of a pack rollback in memory, without rewriting the library.
function restoreLibrary(value?: Partial<Library>): Library {
  const library = { ...emptyLibrary, ...value }
  const restore = (tpl: PersonalTemplate): PersonalTemplate => ({
    ...tpl,
    settings: cleanSettings(tpl.settings),
    ...(tpl.sample && {
      sample: { ...tpl.sample, settings: cleanSettings(tpl.sample.settings ?? tpl.settings) },
    }),
  })
  const pack = (p: Pack) => ({ ...p, templates: p.templates.map(restore) })
  return {
    ...library,
    saved: library.saved.map(restore),
    packs: library.packs.map((inst) => ({
      ...inst,
      current: pack(inst.current),
      ...(inst.previous && { previous: pack(inst.previous) }),
    })),
  }
}
export async function loadLibrary(): Promise<Library> {
  return restoreLibrary(await resources.get<Library>('library-v1'))
}
export async function persist(lib: Library) {
  await resources.put('library-v1', lib)
}
const word = (s: unknown, max = 80) => {
  if (typeof s !== 'string' || !s.trim() || s.length > max) throw Error('素材包的名称、作者或授权信息不完整')
  return s.trim()
}
const picture = (v: string) => {
  if (!safeImage(v) || /^https?:/i.test(v)) throw Error('请将素材图片内嵌到包中，避免外链失效')
  return v
}
export function readPack(schema: Schema, json: unknown): Pack {
  const raw = json as Pack
  if (
    !raw ||
    raw.format !== 'papercrane-pack' ||
    !Number.isSafeInteger(raw.version) ||
    raw.version < 1 ||
    !/^[a-z0-9][a-z0-9.-]{1,60}$/.test(word(raw.id))
  )
    throw Error('这不是有效的纸鹤素材包')
  const id = raw.id
  const templates = (raw.templates ?? []).map((tpl, i) => {
    const settings = cleanSettings(tpl.settings)
    const cover = picture(tpl.cover || byTheme(settings.theme).art)
    const sample = tpl.sample
      ? {
          ...normalize({ ...tpl.sample, settings }),
          body: cleanTree(schema, tpl.sample.body, true),
          settings,
        }
      : undefined
    return {
      id: id + '-' + i,
      name: word(tpl.name, 32),
      settings,
      cover,
      sample,
      edition: readEdition(schema, tpl.edition),
    }
  })
  const images = (raw.images ?? []).map((item) => ({
    src: picture(item.src),
    name: word(item.name),
    ...(item.credits?.length ? { credits: checkedCredits(item.credits) } : {}),
  }))
  const blocks = (raw.blocks ?? []).map((item) => ({
    name: word(item.name),
    content: cleanTree(schema, { type: 'doc', content: item.content }, true).content!,
  }))
  const size = templates.length + images.length + blocks.length
  if (!size || size > 160) throw Error('每个素材包应含 1–160 项素材')
  return {
    format: 'papercrane-pack',
    version: raw.version,
    id,
    name: word(raw.name),
    author: word(raw.author),
    license: word(raw.license, 180),
    source:
      typeof raw.source === 'string' && /^https:\/\//.test(raw.source) ? raw.source.slice(0, 500) : undefined,
    templates,
    images,
    blocks,
  }
}
export function makePack(name: string, author: string, license: string, template: PersonalTemplate): Pack {
  return {
    format: 'papercrane-pack',
    id: 'personal-' + uid(),
    version: 1,
    name,
    author,
    license,
    images: [],
    blocks: [],
    templates: [template],
  }
}
export const packLimit = 16 * 1024 * 1024
function checkUrl(input: string) {
  const url = new URL(input, location.origin)
  if (
    (url.protocol !== 'https:' &&
      url.origin !== location.origin &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) ||
    url.username ||
    url.password
  )
    throw Error('请填写 HTTPS 地址或当前站点地址')
  return url
}
async function fetchBytes(url: URL, limit = packLimit) {
  const response = await fetch(url, {
    mode: 'cors',
    cache: 'no-store',
    credentials: url.origin === location.origin ? 'same-origin' : 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(16000),
  })
  if (!response.ok || !response.body) throw Error('素材源不可用，HTTP ' + response.status)
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw Error(limit === packLimit ? '单个资源文件不能超过 16 MB' : '素材索引超过 512 KB')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const part of chunks) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}
export type FeedRecord = { id: string; name: string; version: number; url: string; sha256: string }
export async function readFeed(origin: string): Promise<FeedRecord[]> {
  const base = checkUrl(origin)
  const info = JSON.parse(new TextDecoder().decode(await fetchBytes(base, 512 * 1024)))
  if (info.format !== 'papercrane-feed' || !Array.isArray(info.packs) || info.packs.length > 100)
    throw Error('订阅地址应指向纸鹤素材索引')
  return info.packs.map((p: FeedRecord) => {
    const url = checkUrl(new URL(p.url, base).href)
    if (
      url.origin !== base.origin ||
      !/^[a-f0-9]{64}$/i.test(p.sha256) ||
      !Number.isSafeInteger(p.version) ||
      p.version < 1
    )
      throw Error('索引的资源路径、版本或校验值不正确')
    return {
      id: word(p.id),
      name: word(p.name),
      version: p.version,
      url: url.href,
      sha256: p.sha256.toLowerCase(),
    }
  })
}
export async function downloadPack(schema: Schema, entry: FeedRecord) {
  const data = await fetchBytes(checkUrl(entry.url))
  if (!crypto.subtle) throw Error('请使用 HTTPS 或 localhost 以校验文件，或离线导入可信素材包')
  const sum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  if (sum !== entry.sha256) throw Error('素材内容与索引校验值不一致，已取消安装')
  const result = readPack(schema, JSON.parse(new TextDecoder().decode(data)))
  if (result.id !== entry.id || result.version !== entry.version) throw Error('素材包版本和索引不一致')
  return result
}
export function install(previous: Installation[], next: Pack, origin?: string): Installation[] {
  const old = previous.find((item) => item.current.id === next.id)
  if (old && next.version <= old.current.version) throw Error('已安装相同或更新的版本')
  if (old && old.origin !== origin) throw Error('同名素材包来自其他来源，请核对并先卸载原包')
  return [
    { current: next, previous: old?.current, origin },
    ...previous.filter((x) => x.current.id !== next.id),
  ]
}
