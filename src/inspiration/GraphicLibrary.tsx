import { assetUrl } from '../lib/assets'
import { useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Download, LoaderCircle, PictureInPicture2, Search } from 'lucide-react'
import { saveGraphicSet } from './graphicSet'
import { useStudio } from '../studio'
import { useToday } from './Today'
import { asIdea, hashSeed } from './compose'
import { artFor } from './illustrate'
import {
  design,
  glyphList,
  graphicNames,
  graphicPage,
  graphicVersion,
  looks,
  palettes,
  type Graphic,
  type Glyph,
  type Look,
} from './graphic'
import { GraphicImage } from './GraphicImage'

type Props = {
  initial?: Graphic
  attach?: (g: Graphic) => void
  busy: boolean
  error: string
  replace: boolean
  useImage: (mode: 'body' | 'cover', item: Graphic, title: string) => void
}
const groups = [
  '节日',
  '自然',
  '城市',
  '出行',
  '阅读',
  '美食',
  '运动',
  '职场',
  '文娱',
  '科技',
  '萌宠',
  '科普',
  '日常',
]
const keyOf = (g: Graphic | Glyph) => g.provider + '-' + g.id
const favorites = [
  'iconpark-chinese-pavilion',
  'tdesign-moon-rising',
  'iconpark-teapot',
  'tdesign-city-ancient-1',
  'iconpark-panda',
  'iconpark-hot-pot',
  'tdesign-robot',
  'iconpark-basketball',
  'tdesign-book-open',
  'iconpark-camera',
  'iconpark-dragon-zodiac',
  'tdesign-rainbow',
]
const pageSize = 30
export function GraphicLibrary({ initial, attach, busy, error, replace, useImage }: Props) {
  const { date, picks, trends } = useToday()
  const { article } = useStudio()
  const [packing, setPacking] = useState(false)
  const [packError, showError] = useState('')
  const [group, chooseGroup] = useState('')
  const [vendor, chooseVendor] = useState('')
  const [query, search] = useState('')
  const [tint, recolor] = useState<number | undefined>(initial?.tint)
  const [look, format] = useState<Look>('picture')
  const [heading, rename] = useState('')
  const [choice, select] = useState('')
  const [limit, expand] = useState(pageSize)
  const list = useRef<HTMLDivElement>(null)
  const term = query.trim().toLowerCase()
  const ranking = useMemo(() => {
    const featured = new Map<string, number>()
    const add = (id: string) => {
      if (!featured.has(id)) featured.set(id, featured.size)
    }
    if (initial) add(keyOf(initial))
    for (const idea of [...picks.slice(0, 4), ...trends.slice(0, 6).map((t) => asIdea(t, date))]) {
      const graphic = artFor(idea, date)
      if (graphic) add(keyOf(graphic))
    }
    for (const favorite of favorites) add(favorite)
    return glyphList
      .map((g) => ({ g, score: featured.get(keyOf(g)) ?? 100 + (hashSeed(keyOf(g) + date) % 60000) }))
      .sort((a, b) => a.score - b.score)
      .map((o) => o.g)
  }, [initial, picks, date, trends])
  const results = useMemo(
    () =>
      ranking
        .filter(
          (g) =>
            (!vendor || g.provider === vendor) &&
            (!group || group === g.group) &&
            (!term ||
              [g.title, g.group, g.id, g.tags, g.maker, graphicNames[g.provider]]
                .join(' ')
                .toLowerCase()
                .includes(term)),
        )
        .sort((a, b) => Number(b.title === term) - Number(a.title === term)),
    [ranking, term, group, vendor],
  )
  const make = (g: Glyph) => design(g, tint ?? hashSeed(keyOf(g) + date) % palettes.length, look)
  const glyph = results.find((g) => keyOf(g) === choice) ?? results[0]
  const current = glyph ? make(glyph) : undefined
  const title = look === 'picture' && !attach ? heading.trim() : ''
  async function saveSet() {
    if (!current || packing) return
    showError('')
    setPacking(true)
    try {
      await saveGraphicSet(current, title)
    } catch {
      showError('整套配图生成失败，请检查本地图形并重试')
    } finally {
      setPacking(false)
    }
  }
  const reset = () => {
    showError('')
    select('')
    expand(pageSize)
    list.current?.scrollTo(0, 0)
  }
  return (
    <>
      <div className="graphic-controls">
        <label>
          <Search size={15} />
          <input
            type="search"
            aria-label="搜索国内图形"
            placeholder="搜索图形，如生肖、火锅、机器人"
            value={query}
            maxLength={50}
            onChange={(e) => {
              search(e.target.value)
              reset()
            }}
          />
        </label>
        <div className="graphic-select">
          <select
            aria-label="图形主题"
            value={group}
            onChange={(e) => {
              chooseGroup(e.target.value)
              reset()
            }}
          >
            <option value="">全部主题</option>
            {groups.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </div>
        <div className="graphic-select">
          <select
            aria-label="图形来源"
            value={vendor}
            onChange={(e) => {
              chooseVendor(e.target.value)
              reset()
            }}
          >
            <option value="">全部来源</option>
            <option value="iconpark">字节 IconPark</option>
            <option value="tdesign">腾讯 TDesign</option>
          </select>
          <ChevronDown size={14} />
        </div>
      </div>
      <div className="asset-caption graphic-caption">
        <strong>{results.length} 个图形</strong>
        {term || group || vendor ? '匹配结果' : '优先推荐近期节日和热门主题'} · 本地生成
      </div>
      <div className={'asset-view graphic-view' + (choice && current ? ' picked-asset' : '')}>
        <div className="asset-list graphic-list" ref={list}>
          {results.slice(0, limit).map((g) => {
            const picked = g === glyph
            return (
              <button
                key={keyOf(g)}
                className={'asset-tile graphic-tile ' + look}
                aria-pressed={picked}
                disabled={busy}
                aria-label={g.title + ' · ' + graphicNames[g.provider]}
                onClick={() => select(keyOf(g))}
              >
                <GraphicImage item={make(g)} compact />
                {picked && (
                  <i>
                    <Check size={14} />
                  </i>
                )}
                <span>
                  {g.title}
                  <small>{g.group}</small>
                </span>
              </button>
            )
          })}
          {limit < results.length && (
            <button className="more-graphics outline-btn" onClick={() => expand(limit + pageSize)}>
              加载更多 · 还有 {results.length - limit} 个
            </button>
          )}
          {!results.length && (
            <div className="no-daily">
              没有匹配的本地图形
              <button
                className="mini-link"
                onClick={() => {
                  search('')
                  chooseGroup('')
                  chooseVendor('')
                  reset()
                }}
              >
                查看全部
              </button>
            </div>
          )}
        </div>
        {current && (
          <aside className="asset-viewer graphic-viewer">
            <button className="back-to-assets mini-link" onClick={() => select('')}>
              返回图库
            </button>
            <div className={'asset-big graphic-big ' + look}>
              <GraphicImage item={current} title={title} alt={current.title + ' · ' + looks[look]} />
            </div>
            {!attach && (
              <div className="daily-segments">
                {(Object.keys(looks) as Look[]).map((k) => (
                  <button key={k} aria-pressed={look === k} disabled={busy} onClick={() => format(k)}>
                    {looks[k]}
                  </button>
                ))}
              </div>
            )}
            <div className="graphic-colors">
              {palettes.map(([name, , , color], i) => (
                <button
                  key={name}
                  disabled={busy}
                  aria-pressed={i === current.tint}
                  aria-label={name + '配色'}
                  title={name}
                  style={{ background: color }}
                  onClick={() => recolor(i)}
                >
                  {i === current.tint && <Check size={15} />}
                </button>
              ))}
            </div>
            {!attach && look === 'picture' && (
              <div className="graphic-heading">
                <input
                  aria-label="题图文字"
                  maxLength={32}
                  placeholder="输入题图文字，留空仅用插画"
                  disabled={busy}
                  value={heading}
                  onChange={(e) => rename(e.target.value)}
                />
                {!!article.title && (
                  <button
                    className="mini-link"
                    disabled={busy}
                    onClick={() => rename(Array.from(article.title.trim()).slice(0, 32).join(''))}
                  >
                    用文章标题
                  </button>
                )}
              </div>
            )}
            <div className="asset-credit">
              <strong>
                {current.title} · {graphicNames[current.provider]}
              </strong>
              <small>
                {current.maker} · {graphicVersion(current.provider)}
              </small>
              <span>
                <a target="_blank" rel="noreferrer" href={graphicPage(current.provider)}>
                  图形来源
                </a>
                <a target="_blank" rel="noreferrer" href={assetUrl('/graphics/LICENSES.txt')}>
                  {current.license} 许可
                </a>
                {!attach && (
                  <button
                    className="mini-link graphic-download"
                    type="button"
                    disabled={busy || packing}
                    title="下载同款插画、透明分隔图、贴纸和许可说明"
                    onClick={saveSet}
                  >
                    {packing ? <LoaderCircle className="spin" size={14} /> : <Download size={14} />}
                    {packing ? '正在打包…' : '下载整套'}
                  </button>
                )}
              </span>
              {packError && (
                <small className="error-text" role="alert">
                  {packError}
                </small>
              )}
            </div>
            <p className="credit-hint">
              免费可商用。
              {attach ? '发稿包附原作署名、修改说明和许可证。' : '整套含主题插画、分隔图、贴纸和许可说明。'}
              分发图形时请保留对应许可信息。
            </p>
          </aside>
        )}
      </div>
      <footer className={'dialog-foot' + (choice && current ? ' confirmed-asset' : '')}>
        <span className={'foot-status' + (error ? ' error-text' : '')}>
          {error ||
            (busy
              ? '正在生成配图…'
              : attach
                ? '模板自动添加标题和日期'
                : look === 'divider'
                  ? '透明背景 · 适合分隔正文'
                  : look === 'sticker'
                    ? '透明背景 · 可调大小'
                    : '题图 1080 × 460')}
        </span>
        <div className="push" />
        {attach ? (
          <button className="primary" disabled={!current || busy} onClick={() => current && attach(current)}>
            用作模板配图
          </button>
        ) : (
          <>
            {look === 'picture' && (
              <button
                className="outline-btn"
                disabled={!current || busy}
                onClick={() => current && useImage('cover', current, title)}
              >
                <PictureInPicture2 size={16} />
                设为封面
              </button>
            )}
            <button
              className="primary"
              disabled={!current || busy}
              onClick={() => current && useImage('body', current, title)}
            >
              {busy ? <LoaderCircle className="spin" size={15} /> : replace ? '替换所选图片' : '插入正文'}
            </button>
          </>
        )}
      </footer>
    </>
  )
}
