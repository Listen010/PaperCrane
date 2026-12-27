import { useCallback, useEffect, useRef, useState, useMemo } from 'react'
import { errorText, request } from '../lib/store'
import { cleanEditorial, isSavedPhoto, type SavedPhoto } from './stock'
import { storedSubject, subjectFor, type Subject } from './subjects'

export type PhotoMode = 'free' | 'credit' | 'illustration'
type Outcome = 'saved' | 'reused' | 'empty' | 'unavailable' | 'full'
type SearchResult = {
  key: string
  ids: string[]
  tried: SavedPhoto['provider'][]
  failed: SavedPhoto['provider'][]
  status: Outcome
}
type Gallery = { items: SavedPhoto[]; bytes: number; maxBytes: number; maxPhotos: number }
const blank: Gallery = { items: [], bytes: 0, maxBytes: 0, maxPhotos: 0 }
const optIn = 'papercrane:collect-photos'
const changed = 'papercrane:library-updated'
const opted = () => {
  try {
    return localStorage.getItem(optIn) === '1'
  } catch {
    return false
  }
}
const announce = () => {
  try {
    localStorage.setItem(changed, String(Date.now()))
  } catch {
    /* cross-tab refresh on focus */
  }
}
export const sceneName = (key: string, extra: Subject[] = []) =>
  subjectFor(key, extra)?.label ?? (key.startsWith('my-') ? key.slice(3).replaceAll('-', ' ') : '')
export function collectionNote(rows: SearchResult[], extra: Subject[] = []) {
  const total = rows.filter((r) => r.status === 'saved').length
  const kept = rows.filter((r) => r.status === 'reused').length
  const missing = rows.filter((r) => r.status === 'empty').map((r) => sceneName(r.key, extra))
  const failed = rows.filter((r) => r.status === 'unavailable').map((r) => sceneName(r.key, extra))
  return [
    total ? '新入库 ' + total + ' 张' : '',
    kept ? '复用 ' + kept + ' 张' : '',
    missing.length ? missing.join('、') + '暂无合适新图' : '',
    failed.length ? failed.join('、') + '的部分来源暂不可用' : '',
    rows.some((r) => r.status === 'full') ? '图库已满，请先移除不需要的图片' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function useWebPhotos(supported: boolean, permitted: boolean, connected: boolean) {
  const [gallery, update] = useState<Gallery>(blank)
  const personal = useMemo(() => {
    const topics = new Map<string, Subject>()
    for (const a of gallery.items)
      if (a.subject.startsWith('my-')) {
        const t = storedSubject(a.subject, a.title)
        if (t) topics.set(t.key, t)
      }
    return [...topics.values()]
  }, [gallery.items])
  const [option, enable] = useState(opted)
  const [error, report] = useState('')
  const [syncError, setSyncError] = useState('')
  const [active, show] = useState<string[]>([])
  const [results, finish] = useState<SearchResult[]>([])
  const [initial, ready] = useState(false)
  const mounted = useRef(false),
    version = useRef(0),
    current = useRef(false)
  const recent = useRef(new Map<string, number>())
  const online = supported && permitted && connected
  const automatic = online && option
  const load = useCallback(async () => {
    if (!supported) return false
    const id = ++version.current
    try {
      const response = await request<Gallery>('photos')
      if (!mounted.current || version.current !== id) return false
      const items = response.items.slice(0, 1500).map(cleanEditorial).filter(isSavedPhoto)
      const next = {
        items,
        bytes: response.bytes,
        maxBytes: response.maxBytes,
        maxPhotos: response.maxPhotos,
      }
      update((prev) =>
        prev.bytes === next.bytes &&
        prev.maxBytes === next.maxBytes &&
        prev.items.length === items.length &&
        items.every((a, i) => prev.items[i]?.id === a.id)
          ? prev
          : next,
      )
      setSyncError('')
      ready(true)
      return true
    } catch (e) {
      if (mounted.current && version.current === id) setSyncError(errorText(e))
      return false
    }
  }, [supported])
  useEffect(() => {
    if (!supported) return
    mounted.current = true
    void load()
    const sync = (e: StorageEvent) => {
      if (e.key === changed) void load()
      if (e.key === optIn || e.key === null) enable(opted())
    }
    const focus = () => {
      if (!document.hidden) void load()
    }
    window.addEventListener('storage', sync)
    window.addEventListener('focus', focus)
    return () => {
      mounted.current = false
      version.current++
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', focus)
    }
  }, [load, supported])
  const toggle = useCallback(
    (value: boolean) => {
      if (value && !online) return
      try {
        localStorage.setItem(optIn, value ? '1' : '0')
      } catch {
        /* private browsing */
      }
      enable(value)
    },
    [online],
  )
  const find = useCallback(
    async (keys: string[], mode: PhotoMode = 'free', manual = true, custom?: Subject) => {
      if (!online || current.current || (!manual && !automatic)) return
      const topics = keys
        .slice(0, 3)
        .filter(
          (key) =>
            (subjectFor(key, personal) || key === custom?.key) &&
            (manual || (recent.current.get(key) ?? 0) <= Date.now()),
        )
      if (!topics.length) return
      current.current = true
      show(topics)
      report('')
      finish([])
      try {
        const data = await request<{ results: SearchResult[] }>(
          'photos/search',
          'POST',
          custom
            ? { custom: { label: custom.label, phrase: custom.query }, mode: 'free', more: true }
            : { topics, mode, more: manual },
          AbortSignal.timeout(52000),
        )
        if (!mounted.current) return
        const rows = data.results.filter((row) => topics.includes(row.key))
        for (const row of rows) {
          if (mode !== 'illustration')
            recent.current.set(row.key, Date.now() + (row.status === 'unavailable' ? 90_000 : 900_000))
        }
        finish(rows)
        await load()
        if (rows.some((row) => row.status === 'saved')) announce()
        return rows
      } catch (e) {
        if (mounted.current) {
          for (const k of topics) recent.current.set(k, Date.now() + 90_000)
          report(e instanceof DOMException ? '找图超时，已入库的图片仍可用' : errorText(e))
          void load()
        }
      } finally {
        current.current = false
        if (mounted.current) show([])
      }
    },
    [automatic, load, online, personal],
  )
  const remove = useCallback(
    async (id: string) => {
      if (!supported || !/^[a-f0-9]{64}$/.test(id)) return
      await request('photos/' + id, 'DELETE')
      finish((old) => old.filter((r) => !r.ids.includes(id)))
      await load()
      announce()
    },
    [supported, load],
  )
  return {
    personal,
    supported,
    permitted,
    online,
    automatic,
    option,
    toggle,
    find,
    remove,
    initial,
    active,
    results,
    error: error || syncError,
    load,
    ...gallery,
  }
}

export type WebPhotos = ReturnType<typeof useWebPhotos>
