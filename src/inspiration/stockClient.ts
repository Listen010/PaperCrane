import { assetUrl } from '../lib/assets'
import { useEffect, useState } from 'react'
import { renderScene, sceneUrl } from './scenes'
import { browserOnly } from '../lib/store'
import { getSrc, inlinePhoto } from './client'
import type { ArticleImage, PhotoCard, Placement } from './match'
import { assetKey, day, readLimited } from './sources'
import { cleanEditorial, isEditorial, isSavedPhoto, type CommunityPicture } from './stock'

type Feed = {
  items: CommunityPicture[]
  time: number
  stale?: boolean
  partial?: boolean
  error?: boolean
  version?: string
}
type Provider = 'editorial' | 'kylin'
const sources: Partial<Record<Provider, Feed>> = {}
const tasks: Partial<Record<Provider, Promise<Feed>>> = {}
const empty: Feed = { items: [], time: 0 }
async function refresh(provider: Provider): Promise<Feed> {
  const pending = tasks[provider]
  if (pending) return pending
  const read = async () => {
    const r = await fetch('/api/inspiration/' + provider, {
      signal: AbortSignal.timeout(provider === 'kylin' ? 85000 : 30000),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      credentials: 'same-origin',
      redirect: 'error',
    })
    if (!r.ok) throw Error()
    const payload = await r.json()
    if (!Number.isSafeInteger(payload?.time) || !Array.isArray(payload.items)) throw Error()
    const items = payload.items
      .slice(0, 200)
      .map(cleanEditorial)
      .filter(
        (v: CommunityPicture | undefined) => v?.provider === (provider === 'kylin' ? 'kylinFeed' : 'forum'),
      )
    return {
      items,
      time: payload.time,
      stale: !!payload.stale,
      partial: !!payload.partial,
      version: typeof payload.version === 'string' ? payload.version : undefined,
    }
  }
  const task = read()
    .then(
      (result) => (sources[provider] = result),
      () => ({ ...empty, error: true }),
    )
    .finally(() => {
      delete tasks[provider]
    })
  tasks[provider] = task
  return task
}
// Fixed daily batch, independent of title, body, selections and search terms.
// Do not persist a feed when a user has turned off networking or logged out.
export function useCommunity(enabled: boolean, cycle: number, retry: number, provider: Provider) {
  const [state, set] = useState<Feed & { loading?: boolean }>(empty)
  const active = enabled && !browserOnly
  useEffect(() => {
    if (!active) {
      set(empty)
      return
    }
    const now = Date.now(),
      feed = sources[provider]
    const cached =
      feed &&
      now >= feed.time &&
      now - feed.time < (feed.partial ? 3600000 : provider === 'kylin' ? day * 7 : day) &&
      !feed.stale
    if (cached && now - retry > 1200) {
      set(feed!)
      return
    }
    let live = true
    set((prev) => ({ ...prev, loading: true }))
    refresh(provider).then((v) => {
      if (live) set(v)
    })
    return () => {
      live = false
    }
  }, [active, cycle, retry, provider])
  return active ? state : (empty as typeof state)
}
export function cardUrl(a: ArticleImage, thumb = false) {
  if (!isEditorial(a)) return getSrc(a, thumb)
  if (!cleanEditorial(a)) throw Error('配图记录无效')
  if (isSavedPhoto(a)) return '/api/photos/' + a.id + '/' + (thumb ? 'thumb.jpg' : 'full.jpg')
  if (a.provider === 'studio') return sceneUrl(a.id)
  if (a.provider === 'kylinFeed') return '/api/inspiration/kylin/' + a.id + '/' + (thumb ? 'thumb' : 'full')
  if (a.provider === 'forum') return '/api/inspiration/editorial/' + a.id + '/' + (thumb ? 'thumb' : 'full')
  return assetUrl('/editorial/' + (thumb ? 'thumb' : 'full') + '/' + assetKey(a) + '.jpg')
}
const imageCache = new Map<string, Promise<string>>()
export async function loadCard(card: PhotoCard): Promise<string> {
  const a = card.source
  if (!isEditorial(a)) return inlinePhoto(a)
  const key = assetKey(a)
  const hit = imageCache.get(key)
  if (hit) return hit
  const load = async () => {
    if (a.provider === 'studio') return renderScene(a.id)
    const r = await fetch(cardUrl(a), {
      signal: AbortSignal.timeout(18000),
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      credentials: 'same-origin',
    })
    const type = r.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
    if (!r.ok || !type || !['image/jpeg', 'image/png'].includes(type)) throw Error()
    const bytes = await readLimited(r, 6 * 1024 * 1024)
    const img = await createImageBitmap(new Blob([bytes as BlobPart], { type }))
    try {
      if (
        img.width < (a.provider === 'servier' ? 140 : 250) ||
        img.height < (a.provider === 'servier' ? 140 : 160) ||
        img.width * img.height > 55000000
      )
        throw Error()
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1440 / Math.max(img.width, img.height))
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const src = canvas.toDataURL('image/jpeg', 0.91)
      if (!src.startsWith('data:image/jpeg;base64,')) throw Error()
      return src
    } finally {
      img.close()
    }
  }
  const job = load().catch(() => {
    imageCache.delete(key)
    throw Error('《' + card.label + '》未能载入，请换图或稍后重试')
  })
  if (imageCache.size >= 14) imageCache.delete(imageCache.keys().next().value!)
  imageCache.set(key, job)
  return job
}
export async function preparePhotos(selected: Pick<Placement, 'after' | 'card'>[]) {
  return Promise.all(selected.map(async (p) => ({ ...p, src: await loadCard(p.card) })))
}
