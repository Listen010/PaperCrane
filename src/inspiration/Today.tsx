import { useWebPhotos } from './webPhotos'
import { buildCards } from './match'
import { useCommunity } from './stockClient'
import { browserOnly } from '../lib/store'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { atChina, calendar, dailyMoment, type Moment } from './calendar'
import { type Asset, type Collection, collections, type Provider } from './sources'
import { fetchAssets, fetchTrends, supports, type Result } from './client'
import { type Board, type Trend } from './trends'
import { createBulletin, localBulletin, checkInterval, sanitizeBulletin, type Bulletin } from './china'
import { topicIndex, recommendations } from './topics'

const bulletin = browserOnly ? createBulletin() : localBulletin
const internationalKey = 'papercrane:international-inspiration'
type Report<T> = Result<T> & { loading?: boolean }
const offlineKey = 'papercrane:offline-inspiration'
function setting(key: string) {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}
function useTodayValue(
  enabled: boolean,
  chinaOnly: boolean,
  editorial: boolean,
  kylin: boolean,
  savedPhotos: boolean,
  webPhotos: boolean,
) {
  const [optedIn, optIn] = useState(() => !chinaOnly && setting(internationalKey))
  const [connected, connect] = useState(() => enabled && !setting(offlineKey))
  const international = connected && !chinaOnly && optedIn
  const toggleInternational = () => {
    if (!connected || chinaOnly) return
    try {
      localStorage.setItem(internationalKey, optedIn ? '0' : '1')
    } catch {
      /* private browser */
    }
    optIn(!optedIn)
  }
  const toggle = () => {
    if (!enabled) return
    try {
      localStorage.setItem(offlineKey, connected ? '1' : '0')
    } catch {
      /* private browser */
    }
    connect(!connected)
  }
  const [date, change] = useState(atChina())
  const [cycle, tick] = useState(() => Math.floor(Date.now() / 300000))
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    function check() {
      if (document.hidden) return
      change(atChina())
      tick(Math.floor(Date.now() / 300000))
    }
    const sync = (e: StorageEvent) => {
      if (e.key === offlineKey) connect(enabled && e.newValue !== '1')
      if (e.key === internationalKey) optIn(!chinaOnly && e.newValue === '1')
      if (e.key === null) {
        optIn(false)
        connect(enabled)
      }
    }
    const timer = setInterval(check, 60000)
    window.addEventListener('storage', sync)
    window.addEventListener('focus', check)
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', check)
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [enabled, chinaOnly])
  const events = useMemo(() => calendar(date, 91), [date])
  const daily = useMemo(() => dailyMoment(date), [date])
  const picks = useMemo(() => {
    const choices: Moment[] = []
    const add = (e?: Moment) => {
      if (e && !choices.includes(e)) choices.push(e)
    }
    if (events[0]?.when === date) add(events[0])
    if (new Date(events[0]?.when).valueOf() - new Date(date).valueOf() > 7 * 86400000) add(daily)
    add(events[0])
    add(events.find((e) => e.tag === '节日'))
    add(events.find((e) => e.tag === '节气'))
    add(daily)
    add(events.find((e) => e.tag === '选题'))
    for (const e of events) add(e)
    return choices.slice(0, 8)
  }, [date, daily, events])
  const natureKey = collections[daily.image][1]
    ? daily.image
    : (picks.find((x) => collections[x.image][1])?.image ?? 'crane')
  const artKey = picks.find((item) => item !== daily)?.image ?? picks[0].image
  const [china, setChina] = useState<Bulletin>()
  const [checking, setChecking] = useState(false)
  useEffect(() => {
    if (!connected) {
      setChina(undefined)
      setChecking(false)
      return
    }
    const now = Date.now()
    if (china && now >= china.checked && now - china.checked < checkInterval && now - refresh >= 1000) return
    let active = true
    setChecking(true)
    bulletin()
      .then((v) => {
        if (active) setChina(v)
      })
      .catch(() => {
        if (active) setChina(undefined)
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [cycle, refresh, connected, date])
  const bulletinData = useMemo(() => {
    if (!connected || !china) return
    try {
      return sanitizeBulletin(china, Date.now())
    } catch {
      return undefined
    }
  }, [connected, china, cycle])
  const index = useMemo(() => topicIndex(bulletinData), [bulletinData])
  const domestic = useMemo(
    () => recommendations(index, bulletinData?.boards ?? {}, Date.now()),
    [index, bulletinData],
  )
  const [feeds, setFeeds] = useState<Partial<Record<Board, Report<Trend>>>>({})
  useEffect(() => {
    if (!international) {
      setFeeds({})
      return
    }
    let active = true
    for (const key of ['wiki', 'tech', 'search'] as const) {
      if (key === 'search' && browserOnly) continue
      setFeeds((v) => ({ ...v, [key]: { time: 0, items: [], ...v[key], loading: true } }))
      fetchTrends(key, Date.now() - refresh < 1000).then((r) => {
        if (active) setFeeds((v) => ({ ...v, [key]: r }))
      })
    }
    return () => {
      active = false
    }
  }, [cycle, refresh, international, date])
  const photos = useImages(natureKey, artKey, international, cycle, refresh)
  const [checkPhotos, setCheckPhotos] = useState(0)
  const release = useCommunity(connected && kylin, cycle, Math.max(checkPhotos, refresh), 'kylin')
  const community = useCommunity(connected && editorial, cycle, Math.max(checkPhotos, refresh), 'editorial')
  const gallery = useWebPhotos(!browserOnly && savedPhotos, webPhotos && !chinaOnly, connected)
  const savedCards = useMemo(() => buildCards(gallery.items), [gallery.items])
  const cards = useMemo(
    () =>
      buildCards(
        [...community.items, ...release.items, ...gallery.items],
        international ? [...(photos.nature?.items ?? []), ...(photos.museum?.items ?? [])] : [],
      ),
    [community.items, release.items, photos, international, gallery.items],
  )
  const trends = useMemo(
    () =>
      international
        ? [
            ...domestic,
            ...(feeds.wiki?.items ?? []),
            ...(feeds.search?.items ?? []),
            ...(feeds.tech?.items ?? []),
          ]
        : domestic,
    [feeds, international, domestic],
  )
  return {
    date,
    events,
    daily,
    picks,
    photos,
    cards,
    gallery,
    savedCards,
    community,
    release,
    kylin,
    editorial,
    updatePhotos: () => setCheckPhotos(Date.now()),
    feeds,
    trends,
    international,
    toggleInternational,
    chinaOnly,
    index,
    checking,
    china: bulletinData,
    natureKey,
    artKey,
    connected,
    toggle,
    enabled,
    cycle,
    refresh,
    refreshNow: () => setRefresh(Date.now()),
  }
}
export function useImages(
  nature: Collection,
  art: Collection,
  connected: boolean,
  cycle: number,
  refresh: number,
  only?: Provider,
) {
  const [reports, setReports] = useState<Partial<Record<Provider, Report<Asset> & { key: Collection }>>>({})
  useEffect(() => {
    if (!connected) {
      setReports({})
      return
    }
    let active = true
    for (const provider of ['museum', 'nature'] as const) {
      const key = provider === 'nature' ? nature : art
      if ((only && only !== provider) || !supports(provider, key)) continue
      setReports((v) => ({
        ...v,
        [provider]: {
          time: 0,
          items: [],
          ...(v[provider]?.key === key ? v[provider] : {}),
          loading: true,
          key,
        },
      }))
      fetchAssets(provider, key, Date.now() - refresh < 1000).then((r) => {
        if (active) setReports((v) => ({ ...v, [provider]: { ...r, key } }))
      })
    }
    return () => {
      active = false
    }
  }, [nature, art, cycle, connected, refresh, only])
  return useMemo(
    () => ({
      nature: connected && reports.nature?.key === nature ? reports.nature : undefined,
      museum: connected && reports.museum?.key === art ? reports.museum : undefined,
    }),
    [reports, nature, art, connected],
  )
}
const Context = createContext<ReturnType<typeof useTodayValue> | null>(null)
export function TodayProvider({
  children,
  kylin,
  editorial,
  enabled,
  chinaOnly,
  savedPhotos = false,
  webPhotos = false,
}: {
  savedPhotos?: boolean
  webPhotos?: boolean
  children: ReactNode
  editorial: boolean
  kylin: boolean
  enabled: boolean
  chinaOnly: boolean
}) {
  const value = useTodayValue(enabled, chinaOnly, editorial, kylin, savedPhotos, webPhotos)
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export const useToday = () => useContext(Context)!
