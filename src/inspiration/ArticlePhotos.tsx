import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  CircleCheck,
  ExternalLink,
  ImageOff,
  Globe2,
  Images,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  WandSparkles,
  ZoomIn,
} from 'lucide-react'
import { Modal } from '../components/ui'
import { blank, bodyOf, imageNode, para } from '../content/article'
import { updateMeta } from '../lib/editor'
import { browserOnly, errorText } from '../lib/store'
import { useStudio } from '../studio'
import { useToday } from './Today'
import {
  articleSubjects,
  existingPictureKeys,
  noAttribution,
  matchArticle,
  mediumLabels,
  localCards,
  searchCards,
  placeImages,
  type PhotoCard,
  type PhotoFilter,
  type PhotoSlot,
} from './match'
import { cardUrl, loadCard, preparePhotos } from './stockClient'
import { pageOf, sourceNames } from './sources'
import { stockLicenses, isSavedPhoto } from './stock'
import { AutoCollect, EmptyGallery, FindPanel, OnlineMatch, SavedDetails, StoredStats } from './FindPhotos'
import { suggestSubjects, subjectFor } from './subjects'
import { verifiedScenes } from './verifiedScenes'
import './articlePhotos.css'

const examples = [
  '春节',
  '樱花',
  '咖啡',
  '教育',
  '职场',
  '科技',
  '美食',
  '亲子',
  '旅行',
  '运动',
  '城市',
  '国风',
]
const showcase = [
  '樱花树下',
  '奔向终点',
  '一杯拿铁',
  '灯笼高挂',
  '山谷中的黎明',
  '等待上课',
  '机器人实验台',
  '雨后草原',
  '图书馆',
  '梦想家',
  '水墨',
  '粽叶飘香',
  '语言模型的工作间',
  '空中的旅程',
  '芦苇草',
  '自动化生产线',
  '日出',
  '静下来',
  '林深见鹿',
  '冰天雪地',
]
const curated = new Set(verifiedScenes.map((s) => s.provider + '-' + s.id))
const domestic = new Set(['aosc', 'forum', 'kylin', 'kylinFeed'])
type Tab = 'match' | 'library' | 'web'

function Rights({ card, details = false }: { card: PhotoCard; details?: boolean }) {
  const a = card.source
  return (
    <div className="stock-credits">
      <span>
        <a href={pageOf(a)} target="_blank" rel="noreferrer">
          {sourceNames[a.provider]} <ExternalLink size={11} />
        </a>
        <i>·</i>
        <a href={stockLicenses[a.license]} target="_blank" rel="noreferrer">
          {a.license.replace(/^CC-/, 'CC ').replace(/-(\d)/, ' $1')}
        </a>
      </span>
      {details && (
        <>
          <p>作者　{a.maker || '未署名'}</p>
          <p>
            {a.provider === 'studio'
              ? '纸鹤在本机绘制，图片可用于商业文章。'
              : a.license === 'CC0'
                ? '可商用，免署名。'
                : a.license === 'CC-BY-4.0'
                  ? '可商用，保留署名和许可。'
                  : '可商用，保留署名，改编图沿用相同许可。'}
            {a.license.startsWith('CC-BY-') && '复制和导出时自动附在图下。'}
          </p>
          {a.provider === 'forum' && <p>投稿于 {a.published}。许可来自投稿说明，发布前请复核原帖。</p>}
        </>
      )}
    </div>
  )
}
function Photo({ card, large = false }: { card: PhotoCard; large?: boolean }) {
  const [failed, fail] = useState('')
  const src = cardUrl(card.source, !large)
  if (failed === src)
    return (
      <span className="stock-missing">
        <ImageOff size={20} />
        暂不可用
      </span>
    )
  return (
    <img
      src={src}
      loading={large ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => fail(src)}
      alt={card.label}
    />
  )
}

function reviewNote(card: PhotoCard) {
  const topic = 'subject' in card.source ? card.source.subject : undefined
  if (topic && subjectFor(topic)?.field === '医疗')
    return '医疗图仅作示意，请核实器械、图示和品牌，避免暗示疗效或代言。'
  return '发布前请核对画面、原作说明，以及肖像、商标等其他权利。'
}

function InspectPhoto({ card, close }: { card: PhotoCard; close: () => void }) {
  const [zoom, change] = useState(false)
  return (
    <Modal
      title={'查看大图 · ' + card.label}
      icon={ZoomIn}
      close={close}
      className="stock-inspect"
      width={1010}
      footer={
        <>
          <span>
            {card.source.width} × {card.source.height} · {card.source.license}
          </span>
          <button className="outline-btn" onClick={() => change(!zoom)}>
            {zoom ? '适应窗口' : '原始尺寸'}
          </button>
          <button className="primary" onClick={close}>
            返回选图
          </button>
        </>
      }
    >
      <div className={'inspect-pixels' + (zoom ? ' zoom' : '')}>
        <Photo card={card} large />
      </div>
      <div className="inspect-source">
        <Rights card={card} />
        <span>{reviewNote(card)}</span>
      </div>
    </Modal>
  )
}

export function StockUpdate() {
  const { community, connected, editorial, kylin, release } = useToday()
  return (
    <span className="stock-state" role="status">
      {browserOnly
        ? '静态版 · 随版本更新'
        : !connected || !editorial
          ? '离线使用'
          : community.loading
            ? '安同检查中'
            : community.error
              ? '安同暂不可用'
              : community.time
                ? '安同' +
                  (community.stale
                    ? '缓存'
                    : community.partial
                      ? '部分更新'
                      : community.items.length
                        ? '新增 ' + community.items.length + ' 张'
                        : '已检查') +
                  ' · ' +
                  new Date(community.time).toLocaleDateString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    timeZone: 'Asia/Shanghai',
                  })
                : '本地可用'}
      {connected &&
        kylin &&
        '　优麒麟' +
          (release.loading
            ? '检查中'
            : release.error
              ? '暂不可用'
              : release.time
                ? ' ' +
                  release.version +
                  (release.stale ? ' 缓存' : release.items.length ? ' · ' + release.items.length + ' 张' : '')
                : '')}
    </span>
  )
}

// Keep a stable mix of subjects during one day. An asynchronous refresh should
// not reshuffle the first screen or change a photo that has already been chosen.
function displayOrder(cards: PhotoCard[], date: string) {
  function weight(c: PhotoCard) {
    const special = showcase.indexOf(c.label)
    if (special >= 0) return special - 100
    let z = 0
    for (const char of c.key + date) z = (Math.imul(z, 31) + char.charCodeAt(0)) | 0
    return Math.imul(z ^ (z >>> 13), 2654435761) >>> 0
  }
  return cards
    .map((c) => ({ c, w: weight(c) }))
    .sort((a, b) => a.w - b.w)
    .map((r) => r.c)
}
function selectSource(cards: PhotoCard[], provider: string) {
  if (provider === 'curated') return cards.filter((c) => curated.has(c.key))
  if (provider === 'noCredit') return cards.filter(noAttribution)
  if (provider === 'cn') return cards.filter((c) => domestic.has(c.source.provider))
  if (provider === 'local') return cards.filter((c) => isSavedPhoto(c.source) || localCards.includes(c))
  if (provider === 'saved') return cards.filter((c) => isSavedPhoto(c.source))
  return provider ? cards.filter((c) => c.source.provider === provider) : cards
}
type Override = { choice?: PhotoCard; skip?: boolean }
type TemplatePicker = {
  title: string
  hint: string
  choose: (source: PhotoCard['source']) => void
  cancel: () => void
}
export function ArticlePhotos({ mode, template }: { mode: Tab; template?: TemplatePicker }) {
  const { editor, article, close, insert, apply, notify, show, open } = useStudio()
  const { cards, date, editorial, connected, community, release, updatePhotos, gallery } = useToday()
  const [tab, change] = useState<Tab>(mode)
  const [savedTerm, filterSaved] = useState('')
  const [preferScenes, modeScenes] = useState<boolean>()
  const featured = preferScenes ?? !gallery.items.length
  const [cc0Only, savedFree] = useState(false)
  const [promote, pin] = useState<string[]>([])
  const web = tab === 'web'
  const [busy, pending] = useState(false)
  const [error, report] = useState('')
  const [term, search] = useState('')
  const [planFilter, planBy] = useState({
    provider: '',
    medium: undefined as PhotoFilter['medium'],
    free: false,
  })
  const [libraryFilter, browseBy] = useState(planFilter)
  const { provider, medium, free } = tab === 'match' ? planFilter : libraryFilter
  const filterBy = tab === 'match' ? planBy : browseBy
  const [limit, cap] = useState(4)
  const [picked, pick] = useState<PhotoCard>()
  const [inspected, inspect] = useState<PhotoCard>()
  const [cover, withCover] = useState(false)
  const [at, swapAt] = useState<number>()
  const [edits, edit] = useState<Record<number, Override>>({})
  const [visible, more] = useState(36)
  const [manual, setManual] = useState(false)
  const gone = useRef(false)
  const scroll = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  const replacing = editor.isActive('image')
  const [frozen, freeze] = useState<PhotoCard[]>()
  const inUse = useMemo(() => existingPictureKeys(article), [article])
  const filters = useMemo(() => ({ cc0: free, medium, limit }), [free, medium, limit])
  const topic = template?.title,
    hint = template?.hint
  const suggested = useMemo(() => {
    if (!topic) return new Set<string>()
    const doc = { ...blank(), title: topic, body: bodyOf([para(topic + ' ' + (hint ?? ''))]) }
    return new Set(
      matchArticle(doc, cards, { limit: 1 })[0]
        ?.choices.map((c) => c.card.key)
        .slice(0, 12) ?? [],
    )
  }, [cards, topic, hint])
  const slots = useMemo(
    () =>
      tab !== 'match' && at === undefined
        ? []
        : matchArticle(article, selectSource(frozen ?? cards, planFilter.provider), {
            cc0: planFilter.free,
            medium: planFilter.medium,
            limit,
          }),
    [article, frozen, cards, planFilter, limit, tab, at],
  )
  const planTarget = at === undefined ? undefined : slots.find((slot) => slot.after === at)
  const recommended = useMemo(
    () =>
      planTarget
        ? suggestSubjects('', [planTarget], 3, gallery.personal).map((r) => r.topic)
        : (topic
            ? suggestSubjects(topic, [{ heading: '', text: hint ?? '' }], 3, gallery.personal)
            : articleSubjects(article, gallery.personal)
          ).map((r) => r.topic),
    [topic, hint, article, gallery.personal, planTarget],
  )
  const sorted = useMemo(() => {
    if (web) {
      const chosen = cards.filter((c) => (featured ? curated.has(c.key) : isSavedPhoto(c.source)))
      const subjects = recommended.map((t) => t.key)
      const ids = gallery.results.filter((r) => subjects.includes(r.key)).flatMap((r) => r.ids)
      const order = (c: PhotoCard) => {
        if (promote.includes(c.source.id)) return promote.indexOf(c.source.id)
        if (ids.includes(c.source.id)) return 5 + ids.indexOf(c.source.id)
        const key = 'subject' in c.source ? (c.source.subject ?? '') : ''
        return subjects.includes(key) ? 10 + subjects.indexOf(key) : 100
      }
      return chosen.sort((a, b) => order(a) - order(b))
    }
    const active = selectSource(cards, provider)
    const all = provider === 'forum' ? active : displayOrder(active, date)
    if (!suggested.size) return all
    const order = [...suggested]
    return [
      ...all.filter((c) => suggested.has(c.key)).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)),
      ...all.filter((c) => !suggested.has(c.key)),
    ]
  }, [cards, date, provider, suggested, web, promote, recommended, gallery.results, featured])
  const list = useMemo(
    () =>
      searchCards(
        at === undefined ? sorted : sorted.filter((c) => !inUse.has(c.key)),
        web ? savedTerm : term,
        web ? { cc0: cc0Only || (at !== undefined && planFilter.free) } : filters,
      ),
    [sorted, term, filters, inUse, at, web, savedTerm, cc0Only, planFilter.free],
  )
  const shown = slots.map((slot) => ({
    ...slot,
    choice: edits[slot.after]?.choice ?? slot.choices[0].card,
    skip: !!edits[slot.after]?.skip,
  }))
  const enabled = shown.filter((s) => !s.skip)
  const used = new Set(shown.map((s) => s.choice.key))
  const selected = picked && list.some((c) => c.key === picked.key) ? picked : list[0]
  const target = shown.find((s) => s.after === at)
  const hasCredit = enabled.some((v) => v.choice.source.license.startsWith('CC-BY-'))
  const localCount = localCards.length + gallery.items.length
  const filtered = useMemo(
    () => selectSource(cards, provider).filter((c) => !free || c.source.license === 'CC0'),
    [cards, provider, free],
  )
  const hasNew = cards.some((c) => c.medium === 'new')
  const counts = useMemo(() => {
    const providers = new Map<string, number>()
    for (const c of cards) providers.set(c.source.provider, (providers.get(c.source.provider) ?? 0) + 1)
    return [...providers]
  }, [cards])
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
    }
  }, [])
  useEffect(() => {
    more(36)
    scroll.current?.scrollTo(0, 0)
  }, [term, filters, provider, tab, savedTerm, cc0Only])
  const clearChanges = () => {
    if (tab === 'match') {
      edit({})
      freeze(undefined)
    }
    pick(undefined)
    report('')
    setManual(false)
  }
  const reset = () => {
    clearChanges()
    search('')
    filterBy({ provider: '', free: !!target && planFilter.free, medium: undefined })
  }
  const setTab = (v: Tab) => {
    change(v)
    if (v === 'match') swapAt(undefined)
    setManual(false)
    report('')
  }
  function slotTitle(slot: PhotoSlot) {
    return slot.heading || (slot.start === 0 ? '开篇' : '第 ' + (slot.after + 1) + ' 段')
  }
  function update(slot: PhotoSlot, value: Override) {
    freeze((prev) => prev ?? cards)
    edit((v) => ({ ...v, [slot.after]: { ...v[slot.after], ...value } }))
    report('')
  }
  function choose(slot: PhotoSlot, current: PhotoCard) {
    const options = slot.choices.map((v) => v.card)
    const index = options.findIndex((c) => c.key === current.key)
    const next = [...options.slice(index + 1), ...options.slice(0, Math.max(0, index))].find(
      (c) => !used.has(c.key),
    )
    if (next) update(slot, { choice: next, skip: false })
    else browse(slot, current)
  }
  function browse(slot: PhotoSlot, current: PhotoCard, online = false) {
    pin([])
    filterSaved('')
    if (online) modeScenes(undefined)
    freeze((prev) => prev ?? cards)
    browseBy({
      ...planFilter,
      provider: '',
      medium: undefined,
      free: planFilter.free && current.source.license === 'CC0',
    })
    change(online ? 'web' : 'library')
    search('')
    pick(current)
    swapAt(slot.after)
    report('')
    setManual(false)
  }
  async function run(op: () => Promise<void>) {
    if (busy) return
    report('')
    pending(true)
    try {
      await op()
    } catch (e) {
      if (!gone.current) report(errorText(e))
    } finally {
      if (!gone.current) pending(false)
    }
  }
  function commit() {
    void run(async () => {
      if (!enabled.length) return
      const additions = await preparePhotos(enabled.map((s) => ({ after: s.after, card: s.choice })))
      if (gone.current || !editor.view.dom.isConnected) return
      await apply(placeImages(article, additions, cover), '按段插入 ' + additions.length + ' 张配图')
      if (innerWidth < 940) show(null)
    })
  }
  function single(asCover = false) {
    if (!selected) return
    if (template) {
      template.choose(selected.source)
      return
    }
    if (target) {
      if (used.has(selected.key) && selected.key !== target.choice.key) {
        report('另一段已选了这张图，请重新选择')
        return
      }
      update(target, { choice: selected, skip: false })
      setTab('match')
      return
    }
    void run(async () => {
      const src = await loadCard(selected)
      if (gone.current || !editor.view.dom.isConnected) return
      const { source, label } = selected
      if (asCover) {
        updateMeta(editor, { cover: src, coverCredits: [source] }, true)
        notify('已设为文章封面', '撤销', () => editor.commands.undo())
        close()
      } else if (replacing && editor.isActive('image')) {
        close()
        editor
          .chain()
          .focus()
          .updateAttributes('image', { src, alt: label, credits: [source] })
          .run()
        notify('已替换图片', '撤销', () => editor.commands.undo())
      } else {
        close()
        insert([imageNode(src, label, 100, [source])])
      }
      if (innerWidth < 940) show(null)
    })
  }
  return (
    <>
      <Modal
        title={template ? '选择模板配图' : '文章配图'}
        icon={Images}
        width={1060}
        className="stock-dialog"
        close={template?.cancel ?? close}
        footer={
          <>
            <div className="stock-foot-note">
              {error ? (
                <span role="alert">{error}</span>
              ) : tab === 'match' ? (
                hasCredit ? (
                  '署名随图复制，请保留图下注明的来源和许可'
                ) : (
                  '只插入选中的图片，保留原文和已有图片'
                )
              ) : target ? (
                '选中后回到段落预览'
              ) : selected ? (
                selected.source.provider === 'studio' ? (
                  '本机绘制 · 可商用'
                ) : selected.source.license === 'CC0' ? (
                  'CC0 · 免署名'
                ) : (
                  '自动署名 · ' + selected.source.license
                )
              ) : (
                ''
              )}
            </div>
            <div className="stock-actions">
              {tab === 'match' ? (
                <>
                  {!article.cover && enabled.length > 0 ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={cover}
                        onChange={(e) => withCover(e.target.checked)}
                        disabled={busy}
                      />
                      首张作封面
                    </label>
                  ) : null}
                  {enabled.length || slots.length ? (
                    <button className="primary" disabled={!enabled.length || busy} onClick={commit}>
                      {busy ? <LoaderCircle size={16} className="spin" /> : <WandSparkles size={16} />}
                      {busy ? '正在准备图片' : '插入 ' + enabled.length + ' 张配图'}
                    </button>
                  ) : (
                    <button className="primary" onClick={() => setTab('library')}>
                      浏览图库 <ChevronRight size={16} />
                    </button>
                  )}
                </>
              ) : (
                <>
                  {template ? (
                    <button className="outline-btn" onClick={template.cancel}>
                      返回
                    </button>
                  ) : target ? (
                    <button className="outline-btn" onClick={() => setTab('match')}>
                      <ArrowLeft size={15} />
                      返回
                    </button>
                  ) : (
                    <button className="outline-btn" onClick={() => single(true)} disabled={!selected || busy}>
                      {article.cover ? '替换封面' : '设为封面'}
                    </button>
                  )}
                  <button className="primary" disabled={!selected || busy} onClick={() => single()}>
                    {busy ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}
                    {template
                      ? '用作模板配图'
                      : target
                        ? '用这张配图'
                        : replacing
                          ? '替换选中图'
                          : '插入正文'}
                  </button>
                </>
              )}
            </div>
          </>
        }
      >
        <div className="stock-top">
          <nav aria-label="配图方式">
            {!template && (
              <button disabled={busy} aria-pressed={tab === 'match'} onClick={() => setTab('match')}>
                <Sparkles size={16} />
                按文配图
              </button>
            )}
            <button disabled={busy} aria-pressed={tab === 'library'} onClick={() => setTab('library')}>
              <Camera size={16} />
              摄影与插画 <b>{cards.length}</b>
            </button>
            {gallery.supported && (
              <button disabled={busy} aria-pressed={web} onClick={() => setTab('web')}>
                <Globe2 size={16} />
                {gallery.permitted ? '联网找图' : '本地入库'} <b>{gallery.items.length}</b>
              </button>
            )}
          </nav>
          <div className="stock-sync">
            <StockUpdate />
            {connected && editorial && (
              <button
                disabled={busy || community.loading || release.loading}
                onClick={updatePhotos}
                title="检查国内来源，服务端共用每日缓存"
                aria-label="检查配图更新"
              >
                <RefreshCw size={14} className={community.loading || release.loading ? 'spin' : ''} />
              </button>
            )}
          </div>
        </div>
        {target ? (
          <div className="stock-context">
            <button onClick={() => setTab('match')}>
              <ArrowLeft size={14} />
              返回配图方案
            </button>
            <span>给「{slotTitle(target)}」换图</span>
          </div>
        ) : null}
        {!web && (
          <fieldset className="stock-filters" disabled={busy}>
            <div>
              {([undefined, 'photo', 'art', ...(hasNew ? ['new' as const] : [])] as const).map((value) => (
                <button
                  key={value ?? 'all'}
                  aria-pressed={medium === value}
                  onClick={() => {
                    filterBy({ provider, free, medium: value })
                    clearChanges()
                  }}
                >
                  {value ? mediumLabels[value] : '全部'}{' '}
                  <small>{value ? filtered.filter((c) => c.medium === value).length : filtered.length}</small>
                </button>
              ))}
            </div>
            <select
              aria-label="配图来源"
              value={provider}
              onChange={(e) => {
                filterBy({ provider: e.target.value, medium, free })
                clearChanges()
              }}
            >
              <option value="">全部来源</option>
              <option value="noCredit">免署名含原创 · {cards.filter(noAttribution).length}</option>
              <option value="cn">
                国内社区 · {cards.filter((c) => domestic.has(c.source.provider)).length}
              </option>
              <option value="local">本地可用 · {localCount}</option>
              <option value="curated">日常场景精选 · {curated.size}</option>
              {gallery.items.length > 0 && <option value="saved">联网入库 · {gallery.items.length}</option>}
              {counts.map(([name, count]) => (
                <option key={name} value={name}>
                  {sourceNames[name as keyof typeof sourceNames]} · {count}
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                disabled={!!target && planFilter.free}
                checked={free}
                onChange={(e) => {
                  filterBy({ provider, medium, free: e.target.checked })
                  clearChanges()
                }}
              />
              仅免署名 CC0
            </label>
            {tab === 'match' && (
              <select
                aria-label="配图数量上限"
                value={limit}
                onChange={(e) => {
                  cap(Number(e.target.value))
                  clearChanges()
                }}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    最多 {n} 张
                  </option>
                ))}
              </select>
            )}
          </fieldset>
        )}
        {tab === 'match' ? (
          <div className="stock-plan" ref={scroll}>
            <OnlineMatch article={article} onBrowse={() => setTab('web')} />
            {slots.length ? (
              <>
                <div className="stock-cap">
                  <span>
                    已为 <strong>{slots.length}</strong> 个段落找到配图
                  </span>
                  <span>本机匹配 · 正文不会发给图库</span>
                </div>
                {shown.map((slot) => {
                  const alt = slot.choices.find((v) => v.card.key === slot.choice.key)
                  const other = slot.choices.some(
                    (v) => v.card.key !== slot.choice.key && !used.has(v.card.key),
                  )
                  return (
                    <article key={slot.after} className={'stock-slot' + (slot.skip ? ' muted' : '')}>
                      <label className="stock-enable" title={slot.skip ? '选用此图' : '跳过此图'}>
                        <input
                          type="checkbox"
                          aria-label={'选用 ' + slotTitle(slot)}
                          checked={!slot.skip}
                          disabled={busy}
                          onChange={(e) => update(slot, { skip: !e.target.checked })}
                        />
                      </label>
                      <button
                        className="stock-suggest"
                        disabled={busy}
                        title="从图库自选"
                        onClick={() => browse(slot, slot.choice)}
                      >
                        <Photo card={slot.choice} />
                        <span>{slot.choice.label}</span>
                      </button>
                      <div className="stock-slot-body">
                        <h3>{slotTitle(slot)}</h3>
                        <p title={slot.caption}>
                          插在「{slot.caption}
                          {slot.caption.length >= 72 ? '…' : ''}」之后
                        </p>
                        <div className="stock-reasons">
                          {alt ? (
                            alt.matches.slice(0, 4).map((w) => <span key={w}>{w}</span>)
                          ) : (
                            <span>手动选择</span>
                          )}
                        </div>
                        <Rights card={slot.choice} />
                        {isSavedPhoto(slot.choice.source) && (
                          <button className="stock-check" onClick={() => inspect(slot.choice)}>
                            <ZoomIn size={13} />
                            {subjectFor(slot.choice.source.subject)?.field === '医疗'
                              ? '医疗示意 · 看大图核对器械和品牌'
                              : '看大图 · 核对肖像和商标'}
                          </button>
                        )}
                      </div>
                      <div className="stock-edit">
                        {other && (
                          <button
                            className="outline-btn"
                            disabled={busy}
                            onClick={() => choose(slot, slot.choice)}
                          >
                            <RefreshCw size={14} />
                            换一张
                          </button>
                        )}
                        <button
                          className="mini-link"
                          disabled={busy}
                          onClick={() => browse(slot, slot.choice)}
                        >
                          自选图片 <ChevronRight size={14} />
                        </button>
                        {gallery.online && (
                          <button
                            className="mini-link"
                            disabled={busy}
                            onClick={() => browse(slot, slot.choice, true)}
                          >
                            <Globe2 size={14} />
                            本段找图
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </>
            ) : (
              <div className="stock-empty">
                <Images size={37} />
                <h3>暂时没有合适的配图</h3>
                <p>按小标题和段落内容匹配，跳过已有图片的小节。可调整筛选条件，或打开图库自己挑选。</p>
                <div>
                  <button className="outline-btn" onClick={reset}>
                    清空筛选
                  </button>
                  <button className="mini-link" onClick={() => open('import')}>
                    导入文章 <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {!web && (
              <div className="stock-search">
                <label>
                  <Search size={16} />
                  <input
                    type="search"
                    value={term}
                    aria-label="搜索摄影与插画"
                    placeholder="搜主题、场景、作者"
                    disabled={busy}
                    maxLength={60}
                    onChange={(e) => {
                      search(e.target.value)
                      pick(undefined)
                      setManual(false)
                      report('')
                    }}
                  />
                </label>
                <div>
                  {examples.map((word) => (
                    <button
                      disabled={busy}
                      key={word}
                      aria-pressed={term === word}
                      onClick={() => {
                        search(term === word ? '' : word)
                        pick(undefined)
                        setManual(false)
                      }}
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className={'stock-browser' + (manual && selected ? ' detail' : '')}>
              <div className="stock-scroll" ref={scroll}>
                {web ? (
                  <>
                    {!template && <AutoCollect article={article} />}
                    <FindPanel
                      article={article}
                      prefer={recommended}
                      onlyFree={!!target && planFilter.free}
                      onSaved={(ids) => {
                        if (ids.length) modeScenes(false)
                        pin(ids)
                        pick(undefined)
                        filterSaved('')
                        savedFree(false)
                        setManual(false)
                        more(36)
                      }}
                      onMatch={
                        template || target
                          ? undefined
                          : () => {
                              if (!frozen) planBy({ provider: '', medium: undefined, free: planFilter.free })
                              setTab('match')
                            }
                      }
                    />
                    <StoredStats
                      featured={featured}
                      switchMode={(v) => {
                        modeScenes(v)
                        filterSaved('')
                        pick(undefined)
                        setManual(false)
                      }}
                      cards={list}
                      filter={savedTerm}
                      change={(value) => {
                        filterSaved(value)
                        pick(undefined)
                        setManual(false)
                      }}
                      free={cc0Only || (!!target && planFilter.free)}
                      onFree={(v) => {
                        if (!target || !planFilter.free) savedFree(v)
                      }}
                    />
                    {!featured && !gallery.items.length && <EmptyGallery />}
                    {featured && (
                      <p className="find-caption">
                        随附的 CC0 日常场景图，断网也能用。联网保存的新图会列在「入库」。
                      </p>
                    )}
                  </>
                ) : (
                  <div className="stock-count">
                    {list.length} 张可选　
                    <span>
                      {template && !term && list.some((c) => suggested.has(c.key))
                        ? '「' + topic + '」相关图片已排在前面'
                        : '仅统计摄影、插画和馆藏作品'}
                    </span>
                  </div>
                )}
                <div className="stock-mosaic">
                  {list.slice(0, visible).map((c) => (
                    <button
                      className="stock-tile"
                      key={c.key}
                      disabled={busy}
                      aria-pressed={selected?.key === c.key}
                      onClick={() => {
                        pick(c)
                        report('')
                        setManual(true)
                        detail.current?.scrollTo(0, 0)
                      }}
                    >
                      <div>
                        <Photo card={c} />
                        {selected?.key === c.key && (
                          <i>
                            <CircleCheck size={16} />
                          </i>
                        )}
                      </div>
                      <span>
                        <strong title={c.label}>{c.label}</strong>
                        <small>
                          {c.source.provider === 'studio'
                            ? '绘制'
                            : c.source.license === 'CC0'
                              ? 'CC0'
                              : '署名'}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                {visible < list.length && (
                  <button className="stock-more outline-btn" onClick={() => more((n) => n + 48)}>
                    再看 {Math.min(48, list.length - visible)} 张
                  </button>
                )}
                {!list.length && (!web || featured || gallery.items.length > 0) && (
                  <div className="stock-empty">
                    <Search size={28} />
                    <h3>没有找到相符的作品</h3>
                    <p>试试「咖啡」「校园」等具体词语。</p>
                    <button
                      className="outline-btn"
                      onClick={
                        web
                          ? () => {
                              filterSaved('')
                              savedFree(false)
                            }
                          : reset
                      }
                    >
                      清空筛选
                    </button>
                  </div>
                )}
              </div>
              {selected && (
                <div ref={detail} className="stock-detail">
                  <button className="stock-back" onClick={() => setManual(false)}>
                    <ArrowLeft size={15} />
                    返回图库
                  </button>
                  <button className="stock-large" aria-label="查看大图" onClick={() => inspect(selected)}>
                    <Photo card={selected} large />
                    <span>
                      <ZoomIn size={15} />
                      大图
                    </span>
                  </button>
                  <h3>{selected.label}</h3>
                  <p>
                    {mediumLabels[selected.medium]} · {selected.source.width} × {selected.source.height}
                  </p>
                  <Rights card={selected} details />
                  {isSavedPhoto(selected.source) && (
                    <SavedDetails
                      key={selected.key}
                      photo={selected.source}
                      used={
                        !!frozen &&
                        (used.has(selected.key) ||
                          Object.values(edits).some((e) => e.choice?.key === selected.key))
                      }
                      onRemove={() => {
                        pick(undefined)
                        setManual(false)
                        report('')
                      }}
                    />
                  )}
                  <div className="stock-reasons">
                    {selected.tags.slice(0, 7).map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          if (web) filterSaved(t)
                          else search(t)
                          setManual(false)
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="stock-disclaimer">{reviewNote(selected)}</p>
                </div>
              )}
            </div>
          </>
        )}
      </Modal>
      {inspected && <InspectPhoto card={inspected} close={() => inspect(undefined)} />}
    </>
  )
}
