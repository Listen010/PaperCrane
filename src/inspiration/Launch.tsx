import { imageUrl } from '../lib/assets'
import { useDeferredValue, useMemo } from 'react'
import {
  ChevronRight,
  LoaderCircle,
  Flame,
  Images,
  Palette,
  Sparkles,
  WandSparkles,
  Camera,
  Globe2,
  Database,
} from 'lucide-react'
import { byTheme } from '../content/themes'
import { useStudio } from '../studio'
import { useToday } from './Today'
import { getSrc } from './client'
import { related } from './cover'
import { glyphList } from './graphic'
import { articleSubjects } from './match'
import { cardUrl } from './stockClient'
import { verifiedScenes } from './verifiedScenes'
import './daily.css'
import './articlePhotos.css'
import './launch.css'

export function TodayLaunch() {
  const { open } = useStudio()
  const { date, picks, connected, checking, china } = useToday()
  const count = Object.keys(china?.boards ?? {}).length
  const item = picks[0],
    second = picks.find((a) => a.tag === '节气' && a !== item) ?? picks[1]
  const pic = related(item, [], date)[0]
  return (
    <div className="daily-launch">
      <button className="launch-calendar" aria-label="今日灵感" onClick={() => open('today')}>
        <span className="launch-text">
          <strong>
            <Sparkles size={15} />
            今日灵感 <time>{date.slice(5).replace('-', '.')}</time>
          </strong>
          <span>
            {item.name} · {second.name}
          </span>
        </span>
        <span className="launch-art" aria-hidden="true">
          <img src={imageUrl(byTheme(second.theme).art)} alt="" />
          <span>
            <img src={pic ? getSrc(pic) : imageUrl(byTheme(item.theme).art)} alt="" />
            <i />
            <i />
          </span>
        </span>
      </button>
      {connected ? (
        <button
          className="quick-topic"
          aria-label="国内热榜"
          title="微博、百度、知乎、抖音"
          onClick={() => open('hot')}
        >
          <Flame size={14} />
          国内热榜 <span>{count ? count + ' 个平台' : checking ? '更新中' : '查看来源'}</span>
        </button>
      ) : (
        <button className="quick-topic" onClick={() => open('hot')}>
          自拟选题 · 离线排版
        </button>
      )}
      <button className="stock-quick" onClick={() => open('match')} aria-label="按文配图">
        <WandSparkles size={14} />
        按文配图<span>匹配标题与段落</span>
      </button>
    </div>
  )
}
function FindLaunch() {
  const { open, article } = useStudio()
  const { gallery } = useToday()
  const deferred = useDeferredValue(article)
  const names = useMemo(() => articleSubjects(deferred, gallery.personal), [deferred, gallery.personal])
  const matches = useMemo(() => {
    const collection = [...gallery.items, ...verifiedScenes].filter((a) => a.license === 'CC0')
    const results = names.flatMap(({ topic }) =>
      collection.filter((a) => a.subject === topic.key).slice(0, 1),
    )
    return results.length ? results : collection.slice(0, 3)
  }, [names, gallery.items])
  const working = gallery.active.length > 0
  const text = working
    ? '正在找图'
    : gallery.items.length
      ? '已入库 ' + gallery.items.length + ' 张'
      : '精选 ' + verifiedScenes.length + ' 张'
  return (
    <div className="photo-search-entry">
      <button
        className="web-photos-launch"
        aria-label={gallery.permitted ? '联网找图' : '本地入库'}
        onClick={() => open('webPhotos')}
      >
        <span className="photo-entry-head">
          {working ? (
            <LoaderCircle size={16} className="spin" />
          ) : gallery.online ? (
            <Globe2 size={16} />
          ) : (
            <Database size={16} />
          )}
          {gallery.permitted ? '联网找图' : '本地入库'}
          <small aria-live="polite">{text}</small>
          <ChevronRight size={14} />
        </span>
        <span className="photo-strip">
          {matches.map((photo) => (
            <span key={photo.id}>
              <img src={cardUrl(photo, true)} alt="" loading="lazy" />
              <b>{photo.title}</b>
            </span>
          ))}
        </span>
      </button>
      {gallery.online ? (
        <div className="photo-autosave">
          <label>
            <input
              type="checkbox"
              role="switch"
              aria-label="写作时自动联网找图"
              checked={gallery.automatic}
              onChange={(e) => gallery.toggle(e.target.checked)}
            />
            按稿自动找图
          </label>
          <span>仅收 CC0</span>
          <p>只向国际图库查场景词，不发原文</p>
        </div>
      ) : null}
    </div>
  )
}
export function ImagesLaunch() {
  const { open } = useStudio()
  const { cards, gallery } = useToday()
  return (
    <div className="images-entries">
      <button className="stock-launch" aria-label="摄影与插画" onClick={() => open('stock')}>
        <Camera size={17} />
        摄影与插画 <small>{cards.length} 张</small>
      </button>
      <button className="match-launch" aria-label="按文配图" onClick={() => open('match')}>
        <WandSparkles size={17} />
        按文配图 <small>自动匹配段落</small>
      </button>
      {gallery.supported && <FindLaunch />}
      <button className="images-launch" onClick={() => open('gallery')}>
        <Images size={17} />
        开放图库 <small>自然与馆藏</small>
      </button>
      <button className="graphics-launch" aria-label="国内图形库" onClick={() => open('graphics')}>
        <Palette size={17} />
        国内图形 <small>{glyphList.length} 个 · 本地生成</small>
      </button>
    </div>
  )
}
