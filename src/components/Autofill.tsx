import { imageUrl } from '../lib/assets'
import { useEffect, useState } from 'react'
import { ImagePlus, RefreshCw } from 'lucide-react'
import type { Article } from '../content/article'
import { prepareBrief, type Brief } from '../lib/brief'
import { useToday } from '../inspiration/Today'
import type { PhotoCard } from '../inspiration/match'
import { errorText } from '../lib/store'
import './autofill.css'

export function useBrief(a: Article, enabled: boolean, cc0: boolean) {
  const { savedCards: cards } = useToday()
  const [overlay, layer] = useState(false)
  const [cover, swap] = useState(0)
  const [digest, choose] = useState(0)
  const [ready, show] = useState<{
    a: Article
    cards: PhotoCard[]
    cc0: boolean
    overlay: boolean
    digest: number
    cover: number
    result?: Brief
    error?: string
  }>()
  const state =
    enabled &&
    ready?.a === a &&
    ready.cards === cards &&
    ready.cc0 === cc0 &&
    ready.overlay === overlay &&
    ready.cover === cover &&
    ready.digest === digest
      ? ready
      : undefined
  // Bind every async preview to its exact text, template and filter. A previous
  // image finishing late should never update a new paste or its saved draft.
  useEffect(() => {
    if (!enabled || state) return
    let live = true
    const timer = setTimeout(() => {
      prepareBrief(a, { cc0, digest, cover, overlay, cards }).then(
        (result) => {
          if (live) show({ a, cc0, digest, cover, overlay, result, cards })
        },
        (e) => {
          if (live) show({ a, cc0, digest, cover, overlay, cards, error: errorText(e) })
        },
      )
    }, 140)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [a, enabled, state, cover, digest, cc0, overlay, cards])
  return {
    loading: enabled && !state,
    info: state?.result,
    error: state?.error,
    swap: () => swap(cover + 1),
    choose: () => choose(digest + 1),
    layer: () => layer((v) => !v),
    reset: () => {
      layer(false)
      swap(0)
      choose(0)
    },
  }
}
export function BriefCard({
  value,
  swap,
  choose,
  layer,
}: {
  value: Brief
  swap?: () => void
  choose?: () => void
  layer?: () => void
}) {
  const a = value.article
  return (
    <div className="brief-card">
      <div>
        {a.cover ? (
          <img src={imageUrl(a.cover)} alt="发稿封面预览" />
        ) : (
          <span>
            <ImagePlus size={17} /> 缺少标题
          </span>
        )}
        <div className="brief-actions">
          {swap && value.coverCount > 1 ? (
            <button onClick={swap} className="mini-link">
              <RefreshCw size={13} />
              换封面
            </button>
          ) : null}
          {layer && value.design?.bg && (
            <button className="mini-link" title="公众号订阅消息可能在图片下方叠加文章标题" onClick={layer}>
              {value.design.layers.length ? '用净图' : '叠加标题'}
            </button>
          )}
        </div>
      </div>
      <div>
        <small>
          {value.source || (a.cover ? '保留原封面' : '请先填写正式标题')} ·{' '}
          {value.digestCount ? '正文摘录' : a.digest ? '保留原摘要' : '暂无摘要'}
        </small>
        <p>{a.digest || '正文较少，可稍后手动补充摘要。'}</p>
        {choose && value.digestCount > 1 ? (
          <button onClick={choose} className="mini-link">
            <RefreshCw size={13} />
            换摘要
          </button>
        ) : null}
      </div>
      {value.warning && <small className="error-text">{value.warning}</small>}
    </div>
  )
}
