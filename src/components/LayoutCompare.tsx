import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Columns3, RefreshCw, Maximize2, Minimize2 } from 'lucide-react'
import { byTheme, themes, type Layout } from '../content/themes'
import { type Article } from '../content/article'
import { arrange, blockSummary, designOf, layoutHints } from '../lib/arrangement'
import { render } from '../lib/render'
import { Modal, Select, IconButton } from './ui'
import './layoutCompare.css'

type Props = {
  article: Article
  rated: string[]
  sample: boolean
  onClose: () => void
  onChoose: (s: Layout, index: number) => void
}

// Start with visibly different treatments of the same eligible opening photo.
// Use actual columns, since captions or the author's overrides can rule one out.
function alternatives(article: Article, rated: string[]) {
  const current = article.settings
  const ids = Array.from(new Set([...rated, ...themes.map((t) => t.id)])).filter((id) => id !== current.theme)
  if (article.body.content?.[0]?.type !== 'image') return ids
  const rows = article.body.content.map(blockSummary)
  const treatment = (s: Layout) => {
    const first = arrange(rows, s)[0]
    return first.photoFirst && article.title.trim() ? 'photo' : (first.column?.kind ?? 'wide')
  }
  const pool = ids.map((id) => ({ id, style: treatment(byTheme(id).settings) }))
  const used = treatment(current)
  const contrasting = ['aside', 'photo', 'wide']
    .filter((style) => style !== used)
    .flatMap((style) => pool.find((candidate) => candidate.style === style)?.id ?? [])
  return Array.from(new Set([...contrasting, ...ids]))
}

export function LayoutCompare({ article, rated, sample, onClose, onChoose }: Props) {
  const current = article.settings
  const [items, order] = useState(() => alternatives(article, rated))
  const [compact, setCompact] = useState(() => matchMedia('(max-width:940px)').matches)
  const [expanded, expand] = useState(-1)
  const [anchor, align] = useState({ index: -1 })
  useLayoutEffect(() => {
    const small = matchMedia('(max-width:940px)')
    const resize = () => {
      setCompact(small.matches)
      expand(-1)
    }
    small.addEventListener('change', resize)
    return () => small.removeEventListener('change', resize)
  }, [])
  const count = compact ? 1 : 2
  const columns = [current, ...items.slice(0, count).map((id) => byTheme(id).settings)]
  const rotate = () => order([...items.slice(count), ...items.slice(0, count)])
  const swap = (at: number, id: string) => {
    const next = items.slice(),
      position = items.indexOf(id)
    if (position < 0) return
    next[position] = next[at]
    next[at] = id
    order(next)
  }
  const choices = Object.fromEntries(themes.filter((t) => t.id !== current.theme).map((t) => [t.id, t.name]))
  const points = useMemo(() => {
    const rows = (article.body.content ?? []).map(blockSummary)
    return [
      { label: '开篇', values: [-1] },
      { label: '章节', values: rows.flatMap((r, i) => (r.type === 'heading' && !r.empty ? [i] : [])) },
      {
        label: '配图',
        values: rows.flatMap((r, i) => (r.type === 'image' || r.type === 'photoSet' ? [i] : [])),
      },
      {
        label: '重点',
        values: layoutHints(rows, { ...current, bodyMode: 'smart' }).flatMap((h) =>
          h.kind === 'feature' ? [h.index] : [],
        ),
      },
    ].filter((p) => p.values.length)
  }, [article, current])
  return (
    <Modal
      title="并排对比"
      icon={Columns3}
      width={1160}
      className="layout-compare"
      close={onClose}
      headAction={
        <button className="trial-compare-entry" onClick={onClose}>
          <ArrowLeft size={15} />
          返回试排
        </button>
      }
    >
      <div className="compare-toolbar">
        {points.map(({ label, values }) => {
          const position = values.indexOf(anchor.index)
          return (
            <button
              key={label}
              aria-label={'对齐' + label}
              aria-pressed={position !== -1}
              title={values.length > 1 ? '再次点击跳到下一处' : ''}
              onClick={() => align({ index: values[(position + 1) % values.length] })}
            >
              {label}
              {position >= 0 && values.length > 1 && (
                <small>
                  {position + 1}/{values.length}
                </small>
              )}
            </button>
          )
        })}
        <button
          className="compare-next"
          onClick={() => {
            rotate()
            expand(-1)
          }}
        >
          <RefreshCw size={14} />
          换一组
        </button>
      </div>
      <div className="compare-grid">
        {columns.map((s, i) => {
          const t = byTheme(s.theme)
          return (
            <section key={i} hidden={expanded !== -1 && expanded !== i} className="compare-column">
              <div className="compare-label">
                {i === 0 ? (
                  <strong>{t.name}</strong>
                ) : (
                  <Select
                    label={'对比模板 ' + i}
                    options={choices}
                    value={t.id}
                    onChange={(id) => swap(i - 1, id)}
                  />
                )}
                {compact && (
                  <IconButton
                    icon={expanded === i ? Minimize2 : Maximize2}
                    label={(expanded === i ? '缩回' : '放大') + t.name}
                    onClick={() => expand(expanded === i ? -1 : i)}
                    size={14}
                  />
                )}
              </div>
              <div className="compare-kind">
                {i === 0 ? '当前试排' : rated.slice(0, 3).includes(t.id) ? '按文推荐' : '整套换版'} ·{' '}
                {designOf(s).label}
              </div>
              <ComparePaper article={article} settings={s} anchor={anchor} align={align} />
              <button
                className={i === 0 ? 'outline-btn' : 'primary'}
                aria-label={'试排' + t.name}
                onClick={() => onChoose(s, anchor.index)}
              >
                {i === 0 ? '沿用当前' : '选这套试排'}
              </button>
            </section>
          )
        })}
      </div>
      <p className="compare-tip">
        {sample ? '示例预览，不会写入示例内容。' : '点任意一段，其他栏会对齐到同一段。'}
        选好后返回试排，确认应用才会修改草稿。
      </p>
    </Modal>
  )
}

function ComparePaper({
  article,
  settings,
  anchor,
  align,
}: {
  article: Article
  settings: Layout
  anchor: { index: number }
  align: (a: { index: number }) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const html = useMemo(
    () => render({ ...article, settings }, { header: true, review: true }),
    [article, settings],
  )
  useLayoutEffect(() => {
    const pane = ref.current!
    const marker = pane.querySelector<HTMLElement>('[data-annotation="' + anchor.index + '"]')
    const place = () => {
      if (!pane.clientWidth) return
      pane.style.setProperty('--fit', String(Math.min(1, pane.clientWidth / 347)))
      pane.scrollTop = marker
        ? pane.scrollTop + marker.getBoundingClientRect().top - pane.getBoundingClientRect().top - 32
        : 0
    }
    marker?.classList.add('aligned')
    place()
    const observer = new ResizeObserver(place)
    observer.observe(pane)
    if (pane.firstElementChild) observer.observe(pane.firstElementChild)
    return () => {
      marker?.classList.remove('aligned')
      observer.disconnect()
    }
  }, [anchor, html])
  return (
    <div
      ref={ref}
      tabIndex={0}
      className="compare-paper"
      aria-label={byTheme(settings.theme).name + '预览'}
      onClick={(e) => {
        e.preventDefault()
        const source = (e.target as Element).closest<HTMLElement>('[data-annotation]')
        if (source) align({ index: Number(source.dataset.annotation) })
      }}
      onAuxClick={(e) => e.preventDefault()}
    >
      <div style={{ background: settings.page }} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}
