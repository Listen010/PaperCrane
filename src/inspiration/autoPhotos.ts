import { useEffect, useMemo, useState } from 'react'
import type { Article } from '../content/article'
import { useToday } from './Today'
import {
  matchArticle,
  placeImages,
  existingPictureKeys,
  qualifies,
  type Placement,
  type PhotoFilter,
} from './match'
import { loadCard } from './stockClient'

function preference(key: string) {
  try {
    return localStorage.getItem('papercrane:' + key) === '1'
  } catch {
    return false
  }
}
function remember(key: string, on: boolean) {
  try {
    localStorage.setItem('papercrane:' + key, on ? '1' : '0')
  } catch {
    /* private mode */
  }
}
type Prepared = { key: string; picks: Placement[]; missed: number }
type Override = { choice?: string; skip?: boolean }
type Changes = { source: Article; data: Map<string, Override> }
export function useAutoPhotos(article: Article, quick = false, source = article) {
  const { cards } = useToday()
  const [remembered, toggle] = useState(() => preference('section-images'))
  const [quickInline, override] = useState(true)
  const enabled = quick ? quickInline : remembered
  const [cc0, simple] = useState(() => preference('section-cc0'))
  const [changes, edit] = useState<Changes>()
  const filters = useMemo<PhotoFilter>(() => ({ cc0, noCredit: quick }), [cc0, quick])
  const matches = useMemo(
    () => (enabled ? matchArticle(article, cards, filters) : []),
    [enabled, article, cards, filters],
  )
  // Bind overrides to the actual manuscript and passage rather than to a
  // changing image index. A divider or a theme switch can move a passage.
  const { slots, available } = useMemo(() => {
    if (!matches.length) return { slots: [], available: [] }
    const used = existingPictureKeys(article)
    const pool = cards.filter((c) => !used.has(c.key) && qualifies(c, filters))
    const reserved = new Set(matches.map((m) => m.choices[0].card.key))
    const seen = new Map<string, number>()
    const slots = matches.map((m) => {
      const signature = JSON.stringify([m.heading, m.caption])
      const count = seen.get(signature) ?? 0
      seen.set(signature, count + 1)
      const id = signature + count
      const override = changes?.source === source ? changes.data.get(id) : undefined
      const choice = override?.choice
      const card = choice && !reserved.has(choice) ? pool.find((c) => c.key === choice) : undefined
      if (card) reserved.add(card.key)
      const selected = card ?? m.choices[0].card
      return { ...m, id, selected, skip: !!override?.skip, changed: !!card }
    })
    return { slots, available: pool.filter((card) => !reserved.has(card.key)) }
  }, [article, cards, changes, source, matches, filters])
  const active = slots.filter((s) => !s.skip)
  const update = (id: string, change?: Override) =>
    edit((prev) => {
      const data = new Map(prev?.source === source ? prev.data : undefined)
      if (change) data.set(id, { ...data.get(id), ...change })
      else data.delete(id)
      return { source, data }
    })
  const [result, set] = useState<Prepared>()
  // Resolve exactly the selected items. If a user changes the pasted text,
  // a slow response for the old article cannot enter the new preview.
  const key = enabled ? JSON.stringify(active.map((s) => [s.after, s.selected.key])) : ''
  const wants = enabled && active.length > 0
  useEffect(() => {
    if (!wants || result?.key === key) return
    let live = true
    const timer = setTimeout(() => {
      Promise.all(
        active.map(async (slot) => {
          const card = slot.selected
          try {
            return { after: slot.after, card, src: await loadCard(card) }
          } catch {
            return undefined
          }
        }),
      ).then((all) => {
        if (live)
          set({ key, picks: all.filter((s): s is Placement => !!s), missed: all.filter((s) => !s).length })
      })
    }, 160)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [key, slots, result?.key, wants])
  const current = wants && result?.key === key ? result : undefined
  const illustrated = useMemo(
    () => (current ? placeImages(article, current.picks) : article),
    [current, article],
  )
  const picks = current?.picks ?? []
  return {
    article: illustrated,
    enabled,
    cc0,
    count: matches.length,
    slots,
    available,
    update,
    reset: () => {
      edit(undefined)
      override(true)
    },
    toggle: (v: boolean) => {
      if (quick) {
        override(v)
        return
      }
      toggle(v)
      remember('section-images', v)
    },
    simple: (v: boolean) => {
      simple(v)
      remember('section-cc0', v)
    },
    picks,
    missed: current?.missed ?? 0,
    loading: wants && !current,
  }
}
