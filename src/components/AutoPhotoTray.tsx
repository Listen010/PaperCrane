import { imageUrl } from '../lib/assets'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Check, CircleOff, RotateCcw, X } from 'lucide-react'
import { type useAutoPhotos } from '../inspiration/autoPhotos'
import { mediumLabels, noAttribution, searchCards, type PhotoCard } from '../inspiration/match'
import { cardUrl } from '../inspiration/stockClient'
import './autoPhotoTray.css'

type Props = {
  inline: ReturnType<typeof useAutoPhotos>
  pane: RefObject<HTMLDivElement | null>
  preview: string
  reveal: () => void
}

function thumb(card: PhotoCard) {
  return (
    <img
      alt={card.label}
      src={cardUrl(card.source, true)}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  )
}
export function AutoPhotoTray({ inline, pane, preview, reveal }: Props) {
  const { slots, picks, available, update } = inline
  const [active, select] = useState('')
  const [query, search] = useState('')
  const [medium, kind] = useState('')
  const [limit, more] = useState(8)
  const slot = slots.find((s) => s.id === active)
  const tray = useRef<HTMLDivElement>(null)
  const [jump, scroll] = useState(0)
  const open = (id: string) => {
    select(id)
    search('')
    kind('')
    more(8)
    if (id) {
      reveal()
      scroll((n) => n + 1)
    }
  }
  useLayoutEffect(() => {
    if (jump && active) tray.current?.parentElement?.scrollIntoView({ block: 'start' })
  }, [jump, active])
  useEffect(() => {
    if (active && !slot) select('')
  }, [active, slot])

  // Link just the auto-inserted pictures in THIS preview. No controls or
  // annotation attributes are written to the actual article or clipboard.
  useLayoutEffect(() => {
    const imgs = pane.current?.querySelectorAll<HTMLImageElement>('img')
    if (!imgs) return
    const cleanup: Array<() => void> = []
    for (const img of imgs) {
      const pick = picks.find((item) => imageUrl(item.src) === img.getAttribute('src'))
      const s = pick && slots.find((v) => v.after === pick.after && !v.skip)
      if (!s) continue
      const launch = () => open(s.id)
      const key = (evt: KeyboardEvent) => {
        if (evt.key === 'Enter' || evt.key === ' ') {
          evt.preventDefault()
          evt.stopPropagation()
          launch()
        }
      }
      const previous = ['tabindex', 'title', 'role', 'aria-label', 'data-auto-pick'].map(
        (k) => [k, img.getAttribute(k)] as const,
      )
      img.setAttribute('role', 'button')
      img.setAttribute('aria-label', '调整配图「' + s.selected.label + '」')
      img.setAttribute('data-auto-pick', active === s.id ? 'selected' : '')
      img.tabIndex = 0
      img.title = '点图更换，或跳过这一段'
      if (s.id === active && pane.current && img.offsetWidth) {
        const panel = pane.current
        const box = panel.getBoundingClientRect(),
          pic = img.getBoundingClientRect()
        if (pic.top < box.top || pic.bottom > box.bottom)
          panel.scrollTop += pic.top - box.top - Math.max(0, (box.height - pic.height) * 0.42)
      }
      img.addEventListener('click', launch)
      img.addEventListener('keydown', key)
      cleanup.push(() => {
        img.removeEventListener('click', launch)
        img.removeEventListener('keydown', key)
        for (const [k, v] of previous)
          if (v == null) img.removeAttribute(k)
          else img.setAttribute(k, v)
      })
    }
    return () => cleanup.forEach((c) => c())
  }, [pane, picks, slots, preview, active])
  const found = useMemo(() => {
    if (!slot) return []
    const options = [slot.choices[0].card, ...available].filter(
      (c) => c.key !== slot.selected.key && (!medium || c.medium === medium),
    )
    if (query.trim()) return searchCards(options, query)
    const ids = new Set(options.map((c) => c.key))
    return slot.choices.map((c) => c.card).filter((c) => ids.has(c.key))
  }, [query, medium, available, slot])
  if (!slots.length) return null
  return (
    <div className="auto-pick-tray" ref={tray}>
      <div className="auto-photo-row">
        {slots.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-label={'调整第' + (i + 1) + '张正文配图'}
            aria-expanded={s.id === active}
            title={s.selected.label + ' · 点图更换'}
            onClick={() => open(active === s.id ? '' : s.id)}
          >
            {thumb(s.selected)}
            <span>{s.skip ? '已跳过' : s.changed ? '已换图' : '换图'}</span>
          </button>
        ))}
      </div>
      {slot && (
        <div className="auto-pick-details">
          <div className="pick-heading">
            <b title={slot.caption}>{slot.heading || slot.caption}</b>
            <button type="button" aria-label="收起配图选择" onClick={() => open('')}>
              <X size={15} />
            </button>
          </div>
          <p>
            {slot.selected.label} · {mediumLabels[slot.selected.medium]} ·{' '}
            {noAttribution(slot.selected) ? '免署名' : slot.selected.source.license}
          </p>
          <div className="pick-reason">
            <span>
              {slot.skip
                ? '本段不加图'
                : slot.changed
                  ? '已手动选择'
                  : '匹配 ' + slot.choices[0].matches.slice(0, 3).join('、')}
            </span>
            {slot.changed && (
              <button type="button" onClick={() => update(slot.id)}>
                <RotateCcw size={13} />
                还原推荐
              </button>
            )}
            <button type="button" onClick={() => update(slot.id, { skip: !slot.skip })}>
              {slot.skip ? <Check size={13} /> : <CircleOff size={13} />}{' '}
              {slot.skip ? '恢复配图' : '跳过这张'}
            </button>
          </div>
          <div className="pick-search">
            <input
              type="search"
              aria-label="搜索备稿替换图"
              value={query}
              maxLength={60}
              placeholder="搜图，如 山水、春茶"
              onChange={(e) => {
                search(e.target.value)
                more(8)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
            />
            <select
              aria-label="替换配图类型"
              value={medium}
              onChange={(e) => {
                kind(e.target.value)
                more(8)
              }}
            >
              <option value="">全部类型</option>
              <option value="photo">摄影</option>
              <option value="art">插画与绘画</option>
            </select>
          </div>
          <div className="pick-options">
            {found.slice(0, limit).map((card) => (
              <button
                key={card.key}
                type="button"
                aria-label={'换成「' + card.label + '」'}
                title={card.label + ' · ' + card.source.license}
                onClick={() => update(slot.id, { choice: card.key, skip: false })}
              >
                {thumb(card)}
                <span>{card.label}</span>
              </button>
            ))}
          </div>
          {!found.length && (
            <p>
              {query ? '没有其他符合筛选的图，试试更简短的词。' : '没有更多同题候选，可输入关键词换个画面。'}
            </p>
          )}
          {found.length > limit && (
            <button type="button" className="mini-link" onClick={() => more((n) => n + 8)}>
              更多候选
            </button>
          )}
        </div>
      )}
    </div>
  )
}
