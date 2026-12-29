import { openDB } from 'idb'
import {
  asDraft,
  card,
  demo,
  normalize,
  type Draft,
  type Article,
  type Card,
  type Version,
} from '../content/article'
export const browserOnly = import.meta.env.MODE === 'static'
const db = openDB('papercrane-workspace', 1, {
  upgrade(store) {
    for (const table of ['articles', 'checkpoints', 'resources', 'cache']) store.createObjectStore(table)
  },
})
export const resources = {
  async get<T>(key: string): Promise<T | undefined> {
    return (await db).get('resources', key)
  },
  async put<T>(key: string, value: T) {
    return (await db).put('resources', value, key)
  },
  async del(key: string) {
    await (await db).delete('resources', key)
  },
}
export type Status = {
  protected: boolean
  reviews?: boolean
  locked: boolean
  model: string | null
  papercrane: number
  inspiration?: boolean
  photos?: boolean
  webPhotos?: boolean
  editorial?: boolean
  kylin?: boolean
  chinaOnly?: boolean
  wechat?: string | null
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
export async function request<T>(
  url: string,
  method = 'GET',
  value?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response
  try {
    response = await fetch('/api/' + url, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Papercrane': '1' },
      body: value ? JSON.stringify(value) : undefined,
      signal: signal ?? AbortSignal.timeout(25000),
    })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new ApiError(0, '无法连接纸鹤服务，请检查网络并重试')
  }
  const json = await response.json().catch(() => null)
  if (response.status === 401 && url !== 'login') window.dispatchEvent(new Event('papercrane:expired'))
  if (!response.ok || json === null)
    throw new ApiError(response.status, json?.error ?? '服务器未返回预期结果')
  return json
}
function conflict() {
  return new ApiError(409, '该稿件在其他窗口发生过变动')
}
type Snapshot = Version & { article: Article }
export const store = {
  status: (): Promise<Status> =>
    browserOnly
      ? Promise.resolve({ protected: false, locked: false, papercrane: 1, model: null, inspiration: true })
      : request('status'),
  reviews: (draft: string) => request<import('./review').ReviewInfo[]>('reviews/' + draft),
  createReview: (id: string, rev: number, hours: number) =>
    request<import('./review').NewReview>('reviews/' + id, 'POST', { rev, hours, confirm: true }),
  revokeReview: (draft: string, id: string) => request('reviews/' + draft + '/' + id, 'DELETE'),
  login: (password: string) => request('login', 'POST', { password }),
  logout: () => request('logout', 'POST', {}),
  sharePack: (pack: import('./packs').Pack) =>
    request<{ id: string; version: number }>('materials', 'POST', { pack, confirm: true }),
  unsharePack: (hash: string) => request('materials/' + hash + '.json', 'DELETE'),
  sendDraft: (payload: {
    id: string
    rev: number
    digest: string
    images: string[]
    cover: string
    confirm: true
  }) =>
    request<{ mediaId: string; account: string; reused?: boolean }>(
      'wechat/draft',
      'POST',
      payload,
      AbortSignal.timeout(300000),
    ),
  ai: async <T>(task: string, input: string, signal?: AbortSignal) =>
    (await request<{ result: T }>('ai', 'POST', { task, input }, signal)).result,
  async list(): Promise<Card[]> {
    if (!browserOnly) return request('drafts')
    return (await (await db).getAll('articles')).map(card).sort((a, b) => b.updated - a.updated)
  },
  async get(id: string): Promise<Draft> {
    const d: Draft = browserOnly ? await (await db).get('articles', id) : await request('drafts/' + id)
    if (!d) throw new ApiError(404, '稿件已删除')
    return { ...d, ...normalize(d) }
  },
  async save(d: Draft, checkpoint = ''): Promise<Card> {
    if (!browserOnly) return request('drafts/' + d.id, 'PUT', { ...d, checkpoint })
    const tx = (await db).transaction(['articles', 'checkpoints'], 'readwrite')
    const articles = tx.objectStore('articles'),
      hist = tx.objectStore('checkpoints')
    const before: Draft | undefined = await articles.get(d.id)
    if ((before?.rev ?? 0) !== d.rev) throw conflict()
    const updated = Date.now()
    const next = { ...d, updated, rev: d.rev + 1 }
    const history: Snapshot[] = (await hist.get(d.id)) ?? []
    if (checkpoint || (before && (!history[0] || updated - history[0].created > 600000))) {
      const article = checkpoint ? next : before!
      history.unshift({
        article,
        id: (history[0]?.id ?? 0) + 1,
        created: article.updated,
        title: article.title,
        label: checkpoint || '自动保存',
      })
      await hist.put(history.slice(0, 16), d.id)
    }
    await articles.put(next, d.id)
    await tx.done
    return card(next)
  },
  async remove(id: string, rev: number) {
    if (!browserOnly) {
      await request('drafts/' + id + '?rev=' + rev, 'DELETE')
      await resources.del('reviews/' + id).catch(() => {})
      return
    }
    const tx = (await db).transaction(['articles', 'checkpoints'], 'readwrite')
    if ((await tx.objectStore('articles').get(id))?.rev !== rev) throw conflict()
    await tx.objectStore('articles').delete(id)
    await tx.objectStore('checkpoints').delete(id)
    await tx.done
    await resources.del('reviews/' + id).catch(() => {})
  },
  async versions(id: string): Promise<Version[]> {
    if (!browserOnly) return request('drafts/' + id + '/versions')
    return (((await (await db).get('checkpoints', id)) ?? []) as Snapshot[]).map(
      ({ id, created, title, label }) => ({ id, created, title, label }),
    )
  },
  async version(id: string, v: number): Promise<Article> {
    if (!browserOnly) return normalize(await request<Article>('drafts/' + id + '/versions/' + v))
    const item: Snapshot | undefined = ((await (await db).get('checkpoints', id)) ?? []).find(
      (entry: Snapshot) => entry.id === v,
    )
    if (!item) throw Error('版本已过期')
    return normalize(item.article)
  },
  async initial() {
    const list = await store.list(),
      last = localStorage.getItem('pc:last')
    if (list.length) return store.get(list.find((c) => c.id === last)?.id ?? list[0].id)
    const d = asDraft(demo())
    return { ...d, ...(await store.save(d, '示例原稿')) }
  },
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : '操作未完成，请重试')
export type SaveState = 'clean' | 'dirty' | 'saving' | 'error'
// Serialize saves, including explicit checkpoints, so a slower response cannot overwrite a newer edit.
export class DraftSession {
  private queue: Promise<unknown> = Promise.resolve()
  private dirty = 0
  private saved = 0
  private timer?: number
  private current: Draft
  private active = true
  onState: (state: SaveState, error?: string) => void = () => {}
  onConflict: () => void = () => {}
  get draft() {
    return this.current
  }
  get pending() {
    return this.dirty !== this.saved
  }
  constructor(initial: Draft) {
    this.current = initial
  }
  edit(value: Article) {
    this.current = { ...this.current, ...value }
    this.dirty++
    this.onState('dirty')
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.flush().catch(() => {}), 650)
  }
  flush(label = ''): Promise<Card | undefined> {
    clearTimeout(this.timer)
    const save = async () => {
      if (!this.pending && !label) return
      const revision = this.dirty
      this.onState('saving')
      try {
        let result
        try {
          result = await store.save(this.current, label)
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 409)) throw err
          const copy = asDraft(this.current)
          result = await store.save(copy, '冲突保留副本')
          if (this.active) this.onConflict()
        }
        const { id, rev, updated } = result
        this.current = { ...this.current, id, rev, updated }
        if (this.active) localStorage.setItem('pc:last', id)
        this.saved = revision
        this.onState(this.pending ? 'dirty' : 'clean')
        return result
      } catch (e) {
        this.onState('error', errorText(e))
        throw e
      }
    }
    const next = this.queue.then(save, save)
    this.queue = next
    return next
  }
  stop() {
    this.active = false
    clearTimeout(this.timer)
  }
}
