import { imageUrl } from '../lib/assets'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  CalendarDays,
  Check,
  CloudOff,
  Flame,
  ImagePlus,
  Images,
  LoaderCircle,
  RefreshCw,
  Settings2,
  Shuffle,
  Sparkles,
} from 'lucide-react'
import { Modal, Switch } from '../components/ui'
import { TemplateFields } from '../components/Fields'
import { uid, type Article } from '../content/article'
import { byTheme, mix } from '../content/themes'
import { fieldNames } from '../lib/fields'
import { render } from '../lib/render'
import { browserOnly, errorText } from '../lib/store'
import { useStudio } from '../studio'
import { applySuite } from '../lib/editor'
import { dateText, timeAhead } from './calendar'
import { area, boardName, sourceOf, trendInfo, wikiUrl, type Trend } from './trends'
import { asIdea, formats, idOf, layoutFor, type Idea } from './compose'
import {
  assetKey,
  collections,
  creditLicense,
  pageOf,
  sourceNames,
  type Asset,
  type PictureSource,
} from './sources'
import { getSrc, isBundled, fetchAssets, supports, distinct } from './client'
import { prepare, related } from './cover'
import { ownTopic } from './topics'
import { DomesticList, DomesticStatus, DomesticSource, TopicInput } from './Domestic'
import { delayed, isPlatform, platforms, platformNames, platformPages } from './china'
import { graphicFor } from './illustrate'
import { isGraphic, glyphList } from './graphic'
import { GraphicImage } from './GraphicImage'
import { Gallery } from './Gallery'
import { useToday } from './Today'
import { localCards } from './match'
import { ArticlePhotos, StockUpdate } from './ArticlePhotos'
import { isEditorial } from './stock'
import './daily.css'

type Section = 'daily' | 'calendar' | 'trends' | 'pictures' | 'settings'
const nav = [
  ['daily', '今日推荐', Sparkles],
  ['calendar', '节气节日', CalendarDays],
  ['trends', '热门选题', Flame],
  ['pictures', '开放图库', Images],
  ['settings', '更新设置', Settings2],
] as const

function Reading({ item }: { item: Trend }) {
  return (
    <div className="daily-source">
      <span>
        {boardName(item)} · {item.date}
        {item.board === 'search' && item.posted
          ? ' ' + new Date(item.posted).toISOString().slice(11, 16)
          : ''}{' '}
        UTC{item.board === 'tech' ? ' 发帖' : ''} · {trendInfo(item)}
        {item.board === 'search' ? ' · 原词「' + item.sourceId.slice(3) + '」' : ''}
      </span>
      <span>
        {item.board === 'wiki' ? (
          <a href={wikiUrl(item.date)} target="_blank" rel="noreferrer">
            查看榜单
          </a>
        ) : null}
        <a href={sourceOf(item)} target="_blank" rel="noreferrer">
          查看{item.board === 'wiki' ? '词条' : item.board === 'search' ? '地区趋势' : '讨论'}
        </a>
      </span>
    </div>
  )
}
function FeedSettings() {
  const {
    feeds,
    photos,
    connected,
    toggle,
    enabled,
    refreshNow,
    refresh,
    checking,
    editorial,
    kylin,
    community,
    release,
    international,
    toggleInternational,
    chinaOnly,
    gallery,
  } = useToday()
  const [updating, update] = useState(false)
  const items = [
    [
      '中文维基阅读榜',
      feeds.wiki,
      '每天统计 · 近 3 个 UTC 自然日',
      'https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/reference/page-views.html',
    ],
    ...(!browserOnly
      ? [
          [
            'Google 趋势',
            feeds.search,
            '香港、台湾地区搜索词 · 近 24 小时',
            'https://trends.google.com/trending?geo=HK',
          ] as const,
        ]
      : []),
    ['Hacker News', feeds.tech, '首页讨论 · 近 48 小时', 'https://hn.algolia.com/api'],
    [
      sourceNames.nature,
      photos.nature,
      '逐图筛选 CC0 · 自然摄影',
      'https://help.inaturalist.org/en/support/solutions/articles/151000169918',
    ],
    [
      sourceNames.museum,
      photos.museum,
      '开放馆藏 · 仅 CC0 作品',
      'https://www.clevelandart.org/open-access-api',
    ],
  ] as const
  useEffect(() => {
    if (!refresh) return
    update(true)
    const timer = setTimeout(() => update(false), 1500)
    return () => clearTimeout(timer)
  }, [refresh])
  const loading =
    checking || community.loading || release.loading || items.some(([, state]) => state?.loading)
  return (
    <div className="inspire-settings">
      <div className="online-switch">
        <div>
          <h3>自动更新素材和选题</h3>
          <p>
            {enabled
              ? editorial
                ? '默认检查国内四榜和国内社区配图，不向来源发送稿件。'
                : '默认读取微博、百度、知乎、抖音的公开索引，不向来源发送稿件。'
              : '工作区管理员已关闭外部素材与热点请求。'}
          </p>
        </div>
        {enabled ? (
          <Switch label="自动更新素材和选题" checked={connected} onChange={toggle} />
        ) : (
          <CloudOff size={20} />
        )}
      </div>
      <div className="feed-summary">
        <h3>国内热榜</h3>
        <button className="mini-link" disabled={!connected || loading || updating} onClick={refreshNow}>
          <RefreshCw size={14} className={updating || loading ? 'spin' : ''} />
          {loading ? '检查中' : updating ? '已检查' : '检查更新'}
        </button>
      </div>
      <DomesticStatus />
      <div className="inspire-notice stock-notice">
        <h3>摄影与插画</h3>
        <p>
          <StockUpdate /> · 本地 {localCards.length} 张
        </p>
        <p>
          {browserOnly
            ? '静态版随版本更新本地图库。'
            : !editorial
              ? '当前工作区使用内置配图。'
              : '联网时每天按需检查安同社区投稿。' +
                (kylin
                  ? '每周检查优麒麟新系列，核对发行包许可和官网作者。发现新系列时可能下载一个不超过 60 MiB 的资源包。'
                  : '优麒麟更新已由管理员停用。')}
          按段配图在本机完成。
        </p>
      </div>
      <div className="online-switch international-switch">
        <div>
          <h3>国际图库与选题</h3>
          <p>
            {chinaOnly
              ? '此工作区限定国内来源。'
              : '默认关闭。开启后才会联网访问 iNaturalist、中文维基等国际来源，可随时关闭。'}
          </p>
        </div>
        {connected && !chinaOnly ? (
          <Switch label="国际图库与选题" checked={international} onChange={toggleInternational} />
        ) : (
          <CloudOff size={20} />
        )}
      </div>
      {gallery.supported && (
        <div className="online-switch international-switch">
          <div>
            <h3>按稿自动找图</h3>
            <p>
              {!gallery.permitted
                ? '管理员已关闭国际联网找图。'
                : !connected
                  ? '联网更新关闭时只用本地图片。'
                  : '与国际选题分开设置。启用后仅用通用场景词和自定义英文词查询国际图库。免署名新图存入本工作区。'}
              已入库 {gallery.items.length} 张。可在「图片 → {gallery.permitted ? '联网找图' : '本地入库'}
              」管理。
            </p>
          </div>
          {gallery.online ? (
            <Switch
              label="按稿自动找图"
              checked={gallery.automatic}
              onChange={() => gallery.toggle(!gallery.option)}
            />
          ) : (
            <CloudOff size={20} />
          )}
        </div>
      )}
      {international &&
        items.map(([label, stat, note, url]) => (
          <div className="feed-row" key={label}>
            <div>
              <a href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
              <small>{note}</small>
            </div>
            <div className="feed-detail">
              <strong>
                {!connected
                  ? '已停用'
                  : label === sourceNames.museum && browserOnly
                    ? '内置精选'
                    : stat?.loading
                      ? '更新中'
                      : stat?.failed
                        ? stat.cached
                          ? '上次缓存'
                          : '暂不可用'
                        : stat
                          ? stat.items.length +
                            (label === sourceNames.nature || label === sourceNames.museum
                              ? ' 张候选'
                              : ' 个选题')
                          : '等待更新'}
              </strong>
              {!!stat?.time && connected && (
                <small>
                  获取于{' '}
                  {new Date(stat.time).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              )}
            </div>
          </div>
        ))}
      <div className="inspire-notice">
        <h3>图片与日历</h3>
        {international && (
          <p>
            国际榜单缓存 1 小时，国际图库缓存 12 小时。各平台数据单独统计。
            {browserOnly ? '静态版直接连接开放来源。' : '自托管服务会合并更新请求。'}
          </p>
        )}
        <p>
          节气与节日按北京时间在本地计算，不代表法定放假安排。断网时仍有 {localCards.length} 张内置配图（其中{' '}
          {localCards.filter((v) => v.source.license === 'CC0').length} 张 CC0）、
          {glyphList.length} 个国内开源图形和本地模板。
        </p>
        <p>
          纸鹤原创场景可免费用于商业图文。其他摄影与插画按作品采用 CC BY、CC BY-SA 或{' '}
          <a href={creditLicense} target="_blank" rel="noreferrer">
            CC0 许可
          </a>
          。署名类图片请保留作者、原作与许可说明，改编 BY-SA 图片时应沿用相同许可。
        </p>
      </div>
    </div>
  )
}

function IdeaTile({
  idea,
  chosen,
  pick,
  pool,
}: {
  idea: Idea
  chosen: boolean
  pick: () => void
  pool: Asset[]
}) {
  const { date } = useToday()
  const theme = byTheme(idea.theme)
  const asset = findMatch(idea, date, pool, 0)
  const accent = layoutFor(idea, date, 0, 0).accent
  return (
    <button
      className="idea-tile"
      aria-label={'预览' + idea.name + '模板'}
      aria-pressed={chosen}
      onClick={pick}
    >
      <span className="idea-art" style={{ backgroundColor: mix(accent, 0.15) }}>
        {isGraphic(asset) ? (
          <GraphicImage item={asset} fallback={theme.art} compact />
        ) : (
          <img
            alt=""
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            src={asset ? getSrc(asset, true) : imageUrl(theme.art)}
            loading="lazy"
            onError={(e) => {
              if (e.currentTarget.getAttribute('src') !== imageUrl(theme.art))
                e.currentTarget.src = imageUrl(theme.art)
            }}
          />
        )}
        <em>{idea.trend ? idea.trend.category : idea.tag}</em>
        {chosen && (
          <i>
            <Check size={13} />
          </i>
        )}
      </span>
      <b>{idea.name}</b>
      <small>
        {idea.trend
          ? idea.trend.board === 'own'
            ? '自拟选题 · 本地生成'
            : isPlatform(idea.trend.board)
              ? platformNames[idea.trend.board] + ' · 榜单第 ' + idea.trend.rank + ' 位'
              : idea.trend.board === 'search'
                ? area(idea.trend) + '搜索 · ' + idea.trend.score + '+'
                : idea.trend.board === 'wiki'
                  ? '中文维基 · ' + idea.trend.score.toLocaleString('zh-CN') + ' 次'
                  : 'HN · ' + idea.trend.score + ' 分'
          : dateText(idea.when) + ' · ' + timeAhead(idea.when, date)}
      </small>
    </button>
  )
}
type Preview = { draft: Article; asset?: PictureSource; notice?: string }
type Choice = {
  idea: Idea
  kind: number
  variant: number
  asset?: PictureSource
  manual?: boolean
  selected?: boolean
}
function findMatch(i: Idea, date: string, assets: Asset[], variant: number) {
  const graphic = graphicFor(i, date, variant)
  if (graphic) return graphic
  const list = related(i, assets, date)
  return list[variant % (list.length + 1)]
}
export function Inspiration({ entry }: { entry: 'today' | 'gallery' | 'hot' | 'graphics' }) {
  const gallery = entry === 'gallery' || entry === 'graphics'
  const { editor, close, show, notify, library, saveLibrary, create, open: openStudio } = useStudio()
  const {
    date,
    picks,
    events,
    photos,
    trends,
    feeds,
    connected,
    refreshNow,
    international,
    index,
    china,
    checking,
  } = useToday()
  const [tab, setTab] = useState<Section>(gallery ? 'pictures' : entry === 'hot' ? 'trends' : 'daily')
  const [filter, setFilter] = useState('全部')
  const [mobile, look] = useState(false)
  const [attaching, attach] = useState(false)
  const [stock, showStock] = useState(false)
  const previous = useRef<{ tab: Section; filter: string }>({ tab: 'daily', filter: '全部' })
  const [error, report] = useState('')
  const [form, fill] = useState<Article>()
  const [submitting, lock] = useState(false)
  const [saved, bookmark] = useState('')
  const [loaded, renderPreview] = useState<
    Preview & { choice: Choice; date: string; international: boolean }
  >()
  const ref = useRef<HTMLDivElement>(null)
  const [extra, remember] = useState<Asset[]>([])
  useEffect(() => {
    if (!international) remember([])
  }, [international])
  const pool = useMemo(
    () =>
      distinct([
        ...(photos.nature?.items ?? []),
        ...(photos.museum?.items ?? []),
        ...(international ? extra : []),
      ]),
    [photos, international, extra],
  )
  const [original, write] = useState('')
  const personal = useMemo(
    () => (original ? asIdea(ownTopic(original, date), date) : undefined),
    [original, date],
  )
  const articles = useMemo(() => trends.map((t) => asIdea(t, date)), [trends, date])
  const [choice, select] = useState<Choice>(() => ({
    idea: picks[0],
    kind: 0,
    variant: 0,
    asset: findMatch(picks[0], date, pool, 0),
  }))
  const { idea, kind, variant, asset } = choice
  // Invalidate the previous draft in the selection render itself. Waiting for
  // the effect can briefly enable Create with the preceding topic's draft.
  const view =
    loaded?.choice === choice && loaded.date === date && loaded.international === international
      ? loaded
      : undefined
  const currentKey = [idOf(idea), idea.name, kind, variant, view?.asset && assetKey(view.asset)].join('-')
  const article = view?.draft
  const count = useMemo(() => (article ? fieldNames(article).length : 0), [article])
  const design = useMemo(() => (article ? render(article, { header: true, titleSize: 22 }) : ''), [article])
  const leads = useMemo(() => {
    return [
      picks[0],
      picks[1],
      picks[2],
      articles[0],
      articles[1],
      picks[3],
      picks[4],
      articles[2],
      articles[3],
      picks[5],
      articles[4],
      articles[5],
    ].filter(Boolean)
  }, [picks, articles])
  const options =
    tab === 'trends'
      ? [
          '推荐',
          ...platforms.map((k) => platformNames[k]),
          ...(international ? ['中文维基', ...(!browserOnly ? ['地区搜索'] : []), '科技话题'] : []),
        ]
      : ['全部', '节气', '节日', '选题']
  const activeFilter = options.includes(filter) ? filter : options[0]
  const platform = tab === 'trends' ? platforms.find((k) => platformNames[k] === activeFilter) : undefined
  const board = platform && china?.boards[platform]
  const rows = useMemo(
    () =>
      platform && board && !delayed(board, Date.now())
        ? index.flatMap((e) => (e.platform === platform && e.trend ? [asIdea(e.trend, date)] : []))
        : [],
    [index, date, platform, board],
  )
  const list =
    tab === 'calendar'
      ? events.filter((e) => activeFilter === '全部' || activeFilter === e.tag)
      : tab === 'trends'
        ? platform
          ? rows
          : (personal ? [personal, ...articles] : articles).filter(
              (i) =>
                activeFilter === '推荐' ||
                i.trend?.board ===
                  (activeFilter === '中文维基' ? 'wiki' : activeFilter === '地区搜索' ? 'search' : 'tech'),
            )
        : leads
  const showing = tab !== 'settings' && tab !== 'pictures'
  function pick(e: Idea, focus = true) {
    report('')
    select({ idea: e, kind: 0, variant: 0, asset: findMatch(e, date, pool, 0), selected: focus })
    look(focus)
  }
  function open(section: Section, forCover = false) {
    if (submitting) return
    if (forCover) previous.current = { tab, filter }
    setTab(section)
    setFilter('全部')
    attach(forCover)
    report('')
    look(false)
    if (section === 'daily') pick(picks[0], false)
    if (section === 'calendar') pick(events[0], false)
    if (section === 'trends' && (personal || articles.length)) pick(personal ?? articles[0], false)
  }
  const showList = showing && list.length > 0
  const valid = showList && list.some((x) => idOf(x) === idOf(idea))
  useEffect(() => {
    if (showList && !valid) pick(list[0], false)
    // Resolve the initial selection when a live feed becomes available.
  }, [showList, valid, list[0] && idOf(list[0])])
  useEffect(() => {
    if (!showing || !valid) return
    let live = true
    renderPreview(undefined)
    report('')
    ref.current?.scrollTo(0, 0)
    async function load() {
      // A new lookup is allowed only after the reader clicks a topic.
      // The initial card, imports and draft previews never wait on a new search.
      const key = idea.image
      const source = key && collections[key][1] ? 'nature' : 'museum'
      const query =
        international &&
        !isPlatform(idea.trend?.board) &&
        idea.trend?.board !== 'own' &&
        choice.selected &&
        !choice.manual &&
        !variant &&
        (!asset || (!isGraphic(asset) && isBundled(asset))) &&
        key &&
        key !== 'festive' &&
        !['小寒', '立春'].includes(idea.name) &&
        supports(source, key)
      let expired = false
      let chosen =
        asset && !international && !isBundled(asset) && !isEditorial(asset)
          ? related(idea, [], date)[0]
          : asset
      const build = async (): Promise<Preview | undefined> => {
        if (query && key) {
          const { items } = await fetchAssets(source, key)
          if (!live || expired) return
          if (items.length) {
            const compatible = related(idea, items, date)
            chosen = compatible.find((a) => !isBundled(a)) ?? compatible[0] ?? asset
            if (!expired) remember((old) => distinct([...items, ...old]).slice(0, 90))
          }
        }
        return { draft: await prepare(idea, date, kind, variant, chosen), asset: chosen }
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const quick = query || (chosen && !isBundled(chosen) && !choice.manual)
        const result = quick
          ? await Promise.race([
              build(),
              new Promise<never>((_, reject) => {
                timer = setTimeout(() => {
                  expired = true
                  reject(Error('配图超时'))
                }, 2200)
              }),
            ])
          : await build()
        if (live && result) renderPreview({ ...result, choice, date, international })
      } catch (e) {
        if (!live) return
        if (!chosen && !query) throw e
        const local = related(idea, [], date)[0]
        const fallback =
          local && (expired || !chosen || assetKey(local) !== assetKey(chosen)) ? local : undefined
        const draft = await prepare(idea, date, kind, variant, fallback)
        if (live)
          renderPreview({
            choice,
            date,
            international,
            draft,
            asset: fallback,
            notice: '配图未载入，已用内置配图',
          })
      } finally {
        clearTimeout(timer)
      }
    }
    load().catch((e) => {
      if (live) report(errorText(e))
    })
    return () => {
      live = false
    }
  }, [choice, showing, valid, date, international])
  const change = (patch: Partial<Choice>) => {
    report('')
    select({ ...choice, ...patch })
  }
  const apply = () => {
    if (!article) return
    applySuite(editor, article.settings)
    close()
    if (innerWidth < 940) show(null)
    notify('已套用「' + idea.name + '」样式，保留原文和图片', '撤销', () => editor.commands.undo())
  }
  const save = async (asTemplate = false) => {
    if (!article || !valid || submitting) return
    if (!asTemplate && count) {
      fill(article)
      return
    }
    lock(true)
    try {
      if (asTemplate) {
        const id = uid()
        await saveLibrary({
          stars: [id, ...library.stars],
          saved: [
            {
              id,
              name: idea.name + ' · ' + formats(idea)[kind],
              settings: article.settings,
              cover: article.cover!,
              sample: article,
            },
            ...library.saved,
          ],
        })
        bookmark(currentKey)
      } else await create(article)
    } catch (e) {
      report(errorText(e))
    } finally {
      lock(false)
    }
  }
  const waiting =
    tab === 'trends' && (checking || feeds.tech?.loading || feeds.wiki?.loading || feeds.search?.loading)
  const back = () => {
    if (submitting) return
    if (attaching) {
      setTab(previous.current.tab)
      setFilter(previous.current.filter)
      attach(false)
      look(true)
      return
    }
    close()
  }
  if (stock)
    return (
      <ArticlePhotos
        mode="library"
        template={{
          title: idea.name,
          hint: idea.image ? collections[idea.image][0] : '',
          cancel: () => showStock(false),
          choose: (photo) => {
            showStock(false)
            if (attaching) back()
            change({ asset: photo, manual: true, selected: false })
          },
        }}
      />
    )
  if (form) return <TemplateFields sample={form} exit={() => fill(undefined)} />
  return (
    <Modal
      title={attaching ? '选择模板配图' : gallery ? '开放图库' : '今日灵感'}
      width={1000}
      icon={gallery ? Images : Sparkles}
      close={back}
      className={
        'inspire-dialog' + (mobile && showList ? ' reading-idea' : '') + (showList ? ' has-list' : '')
      }
      footer={
        showList ? (
          <>
            <button className="outline-btn go-ideas" onClick={() => look(false)}>
              选题
            </button>
            <button
              className="mini-link collect-idea"
              aria-label="收藏这套模板"
              disabled={submitting || !article || saved === currentKey}
              onClick={() => save(true)}
            >
              <Bookmark size={16} fill={saved === currentKey ? 'currentColor' : 'none'} />
              {saved === currentKey ? '已收藏' : '收藏模板'}
            </button>
            <span className={'foot-status' + (error || view?.notice ? ' error-text' : '')}>
              {error || view?.notice || (count ? count + ' 项可填写' : '新建不会覆盖当前文章')}
            </span>
            <div className="push" />
            <button className="outline-btn" disabled={submitting || !article || !valid} onClick={apply}>
              套用样式
            </button>
            <button
              className="primary"
              disabled={submitting || !article || !valid}
              onClick={() => save(false)}
            >
              {submitting ? <LoaderCircle className="spin" size={16} /> : count ? '填空新建' : '新建文章'}
            </button>
          </>
        ) : undefined
      }
    >
      {!attaching && (
        <div className="inspire-nav">
          {nav.map(([id, label, Icon]) => (
            <button key={id} aria-pressed={tab === id} disabled={submitting} onClick={() => open(id)}>
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === 'settings' ? (
        <FeedSettings />
      ) : tab === 'pictures' ? (
        <Gallery
          key={attaching ? 'attach' : 'insert'}
          morePhotos={() => (attaching ? showStock(true) : openStudio('stock'))}
          preset={attaching ? idea.image : undefined}
          initial={attaching && isGraphic(asset) ? asset : undefined}
          graphics={!attaching && entry === 'graphics'}
          attach={
            attaching
              ? (a) => {
                  back()
                  change({ asset: a, manual: true })
                }
              : undefined
          }
        />
      ) : (
        <div className="inspire-content">
          <div className="idea-picker" key={tab}>
            {tab === 'daily' ? (
              <div className="idea-intro">
                <h3>{dateText(date)} · 编辑日历</h3>
                <small>北京时间</small>
              </div>
            ) : (
              <div className={'daily-segments' + (tab === 'trends' ? ' cn-tabs' : '')}>
                {options.map((x) => (
                  <button
                    key={x}
                    aria-pressed={activeFilter === x}
                    onClick={() => {
                      setFilter(x)
                      look(false)
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
            )}
            {tab === 'trends' && (activeFilter === '推荐' || platform) && (
              <TopicInput
                initial={original}
                add={(label) => {
                  write(label)
                  setFilter('推荐')
                  pick(asIdea(ownTopic(label, date), date))
                }}
              />
            )}
            {tab === 'trends' && (
              <div className="feed-note">
                <span>
                  {!connected ? (
                    '离线可用，选题在本地生成。'
                  ) : platform ? (
                    <>
                      <a href={platformPages[platform]} target="_blank" rel="noreferrer">
                        前往{platformNames[platform]}原站
                      </a>
                      {' · '}仅供选题，原帖不转载
                    </>
                  ) : (
                    '按主题去重，点击平台查看各自榜单。'
                  )}
                </span>
                <button className="mini-link" disabled={!connected || waiting} onClick={refreshNow}>
                  检查更新
                </button>
              </div>
            )}
            {tab === 'calendar' && <div className="feed-note">未来 90 天 · 日期按北京时间计算</div>}
            {platform && board ? (
              <DomesticList key={platform} platform={platform} current={idea} pick={pick} />
            ) : (
              <div className="idea-grid" key={filter}>
                {list.map((item) => (
                  <IdeaTile
                    key={idOf(item)}
                    idea={item}
                    pool={pool}
                    chosen={idOf(item) === idOf(idea)}
                    pick={() => pick(item)}
                  />
                ))}
              </div>
            )}
            {!list.length && !board && (
              <div className="no-daily">
                {waiting
                  ? '正在读取公开榜单…'
                  : !connected
                    ? '联网更新已关闭。节气节日和内置图片仍然可用。'
                    : platform
                      ? platformNames[platform] + '榜单暂不可用。可在上方输入自己的选题，或切换平台。'
                      : '暂时没有符合条件的近期选题。可切换平台查看原榜或使用本地节日模板。'}
                <button className="mini-link" onClick={() => open('settings')}>
                  查看更新设置
                </button>
              </div>
            )}
          </div>
          {showList && (
            <div className="idea-work">
              <div className="idea-options">
                <div className="daily-segments">
                  {formats(idea).map((label, k) => (
                    <button
                      key={label}
                      aria-pressed={kind === k}
                      onClick={() =>
                        change({ kind: k, ...(view ? { asset: view.asset, selected: false } : {}) })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="remix-actions">
                  <button onClick={() => showStock(true)}>
                    <Images size={15} />
                    按题选图
                  </button>
                  <button onClick={() => open('pictures', true)}>
                    <ImagePlus size={15} />
                    换配图
                  </button>
                  <button
                    onClick={() =>
                      change({
                        variant: variant + 1,
                        asset: choice.manual ? asset : findMatch(idea, date, pool, variant + 1),
                      })
                    }
                  >
                    <Shuffle size={15} />
                    换设计
                  </button>
                </div>
              </div>
              {idea.trend &&
                (idea.trend.board === 'own' ? (
                  <div className="daily-source">自拟选题 · 根据{idea.trend.category}主题在本地生成</div>
                ) : isPlatform(idea.trend.board) ? (
                  <DomesticSource
                    key={idOf(idea)}
                    item={idea.trend}
                    rename={(name) => {
                      if (idea.trend) {
                        const personal = ownTopic(name, date)
                        const next = asIdea(
                          {
                            ...idea.trend,
                            label: name,
                            category: personal.category === '观察' ? idea.trend.category : personal.category,
                          },
                          date,
                        )
                        change({
                          idea: next,
                          asset: choice.manual ? asset : findMatch(next, date, pool, variant),
                        })
                      }
                    }}
                  />
                ) : (
                  <Reading item={idea.trend} />
                ))}
              <div className="idea-preview" ref={ref}>
                {article ? (
                  <div className="idea-paper" style={{ background: article.settings.page }}>
                    <div
                      className="rendered"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('a')) e.preventDefault()
                      }}
                      dangerouslySetInnerHTML={{ __html: design }}
                    />
                  </div>
                ) : (
                  <div className="draft-loading">
                    {error || (
                      <>
                        <LoaderCircle size={19} className="spin" />
                        正在生成题图与版式…
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="idea-credit">
                {view?.asset ? (
                  <a href={pageOf(view.asset)} target="_blank" rel="noreferrer">
                    {isGraphic(view.asset) ? '本地图形' : isBundled(view.asset) ? '内置精选' : '开放图库'} ·{' '}
                    {sourceNames[view.asset.provider]} · {view.asset.license}
                  </a>
                ) : (
                  <span>{view ? '内置插图' : '生成中'}</span>
                )}
                <span>手机预览</span>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
