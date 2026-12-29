import { useMemo, useState } from 'react'
import { bodyOf, type Article } from '../content/article'
import { matchArticle, placeImages, type Placement } from '../inspiration/match'
import { loadCard } from '../inspiration/stockClient'
import { blockSummary, signal } from '../lib/arrangement'

// Trial suggestions use the bundled CC0 catalogue only. Resolve the pixels
// after the user chooses to try illustrations. Never split an information card.
function suggestions(article: Article) {
  const rows = (article.body.content ?? []).map(blockSummary)
  const labels = rows.map((row, i) => signal(row, rows[i - 1], rows[i + 1]))
  const occupied = new Set<number>()
  return matchArticle(article, undefined, { cc0: true, noCredit: true, limit: 4 }).flatMap((slot) => {
    let after = slot.after
    const label = labels[after]
    if (label && ['facts', 'schedule', 'metric', 'steps', 'answer'].includes(label))
      while (labels[after + 1] === label) after++
    if (occupied.has(after) || rows[after].attrs?.pcBand || rows[after + 1]?.attrs?.variant === 'caption')
      return []
    occupied.add(after)
    return [{ ...slot, after }]
  })
}

// Keep manual style choices attached to the same manuscript rows across
// preview, replacement and removal. Negative keys belong to temporary photos.
function illustrated(article: Article, picks: Placement[]) {
  const inserted = new Set(picks.map((p) => p.after))
  const original = article.body.content ?? []
  const ids = original.flatMap((_, i) => (inserted.has(i) ? [i, -i - 1] : [i]))
  if (!picks.length) return { ids, body: article.body }
  const nodes = placeImages(article, picks).body.content!
  // Only the new suggestions change sides. Alternate at the start of a
  // section, where the picture cannot separate existing paragraphs or cards.
  let count = 0
  for (let i = 1; i < nodes.length; i++) {
    if (ids[i] >= 0) continue
    const anchor = -ids[i] - 1
    const starts = anchor === 0 || original[anchor - 1].type === 'heading'
    if (starts && nodes[i - 1].type === 'paragraph' && count++ % 2 === 0) {
      const row = nodes[i - 1]
      nodes[i - 1] = nodes[i]
      nodes[i] = row
      ids[i - 1] = -anchor - 1
      ids[i] = anchor
    }
  }
  return { ids, body: bodyOf(nodes) }
}

export function useTrialPhotos(article: Article) {
  const slots = useMemo(() => suggestions(article), [article])
  const [picks, set] = useState<Placement[]>([])
  const [loading, busy] = useState(false)
  const [warning, warn] = useState('')
  const source = useMemo(() => illustrated(article, picks), [article, picks])
  const prepare = async () => {
    if (loading) return
    busy(true)
    warn('')
    try {
      const items = await Promise.allSettled(
        slots.map(async ({ after, choices }) => {
          const card = choices[0].card
          return { after, card, src: await loadCard(card) }
        }),
      )
      const photos = items.flatMap((item) => (item.status === 'fulfilled' ? [item.value] : []))
      set(photos)
      if (photos.length < items.length) warn('有 ' + (items.length - photos.length) + ' 张图未载入，已跳过。')
      return photos[0]?.after
    } finally {
      busy(false)
    }
  }
  const next = (item: Placement) => {
    const choices = slots.find((s) => s.after === item.after)?.choices ?? []
    const current = choices.findIndex((c) => c.card.key === item.card.key)
    return choices
      .slice(current + 1)
      .concat(choices.slice(0, current))
      .find(({ card }) => !picks.some((p) => p.card.key === card.key))?.card
  }
  const change = async (item: Placement) => {
    const card = next(item)
    if (!card || loading) return
    busy(true)
    warn('')
    try {
      const src = await loadCard(card)
      set(picks.map((p) => (p === item ? { after: p.after, card, src } : p)))
    } catch {
      warn('新图未载入，已保留上一张。')
    } finally {
      busy(false)
    }
  }
  const remove = (after?: number) => {
    if (loading) return
    warn('')
    set(after == null ? [] : picks.filter((p) => p.after !== after))
  }
  return { source, picks, loading, warning, count: slots.length, prepare, remove, next, change }
}
