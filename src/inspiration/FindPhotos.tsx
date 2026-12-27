import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Database,
  Download,
  Globe2,
  ImagePlus,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { Article } from '../content/article'
import { errorText } from '../lib/store'
import { albumLimit, downloadAlbum } from './albumExport'
import { articleSubjects, type PhotoCard } from './match'
import { useToday } from './Today'
import { verifiedScenes } from './verifiedScenes'
import {
  personalScene,
  sections,
  subjectChoices,
  subjectFor,
  subjects,
  type Field,
  type Subject,
} from './subjects'
import type { SavedPhoto } from './stock'
import { sceneName, collectionNote, type PhotoMode } from './webPhotos'
import './findPhotos.css'

const names = (keys: string[], extra: Subject[]) => keys.map((k) => sceneName(k, extra)).join('、')
function Toggle() {
  const { gallery } = useToday()
  return (
    <label className="find-auto">
      <input
        type="checkbox"
        checked={gallery.automatic}
        disabled={!gallery.online}
        onChange={(e) => gallery.toggle(e.target.checked)}
      />
      按稿自动找图
    </label>
  )
}

// The scheduled effect stays local until both networking and this separate
// opt-in are enabled. The request key never contains text from the editor.
export function AutoCollect({ article, typing = false }: { article: Article; typing?: boolean }) {
  const {
    gallery: { automatic, find, active, initial, personal },
  } = useToday()
  const busy = active.length > 0
  useEffect(() => {
    if (!automatic || !initial || busy) return
    const timer = setTimeout(
      () => {
        const hints = articleSubjects(article, personal).filter((h) => h.score >= 3)
        if (hints.length)
          void find(
            hints.map((v) => v.topic.key),
            'free',
            false,
          )
      },
      typing ? 3600 : 950,
    )
    return () => clearTimeout(timer)
  }, [initial, article, automatic, find, busy, typing, personal])
  return null
}

export function OnlineMatch({
  article,
  onBrowse,
  compact = false,
}: {
  article: Article
  onBrowse?: () => void
  compact?: boolean
}) {
  const { gallery } = useToday()
  const keys = useMemo(
    () => articleSubjects(article, gallery.personal).map((h) => h.topic.key),
    [article, gallery.personal],
  )
  if (!gallery.supported || !gallery.online) return null
  const waiting = gallery.active.length > 0
  const rows = gallery.results.filter((r) => keys.includes(r.key))
  return (
    <div className={'find-inline' + (compact ? ' compact' : '')}>
      <AutoCollect article={article} />
      <div>
        <Globe2 size={15} />
        <strong>{keys.length ? names(keys, gallery.personal) : '按场景联网找图'}</strong>
        <span>
          {waiting
            ? '正在查找 ' + names(gallery.active, gallery.personal)
            : gallery.error || collectionNote(rows, gallery.personal) || '仅发送场景词 · 免署名 CC0'}
        </span>
        {keys.length > 0 && (
          <button
            type="button"
            disabled={waiting}
            onClick={() => void gallery.find(keys)}
            title="按这些场景联网找免署名配图，核验通过后自动存入工作区"
          >
            {waiting ? <LoaderCircle className="spin" size={14} /> : <ImagePlus size={14} />}
            {waiting ? '找图中' : rows.length ? '再找一批' : '联网补图'}
          </button>
        )}
        {onBrowse ? (
          <button onClick={onBrowse}>
            选词找图
            <ArrowRight size={13} />
          </button>
        ) : (
          <Toggle />
        )}
      </div>
      {compact && <small>启用后，写作和备稿时自动用通用场景词查国际图库，原文不外发。</small>}
    </div>
  )
}

function TopicPicker({ picked, change }: { picked: string[]; change: (v: string[]) => void }) {
  const {
    gallery: { personal },
  } = useToday()
  const [term, search] = useState('')
  const [field, choose] = useState<Field>(subjectFor(picked[0], personal)?.field ?? '职场')
  const options = useMemo(
    () => subjectChoices(term, personal).filter((t) => term.trim() || t.field === field),
    [term, field, personal],
  )
  const toggle = (key: string) => {
    if (picked.includes(key)) change(picked.filter((k) => k !== key))
    else change([...picked.slice(0, 2), key])
  }
  return (
    <div className="scene-choices">
      <div>
        <label>
          <Search size={14} />
          <input
            type="search"
            placeholder="输入主题，如备考、血压"
            maxLength={50}
            value={term}
            aria-label="筛选场景词"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {(personal.length ? [...sections, '自定义' as const] : sections).map((t) => (
          <button
            key={t}
            aria-pressed={!term && field === t}
            onClick={() => {
              choose(t)
              search('')
            }}
          >
            {t}
          </button>
        ))}
        <button className="find-clear" onClick={() => change([])}>
          清空
        </button>
      </div>
      <div>
        {options.map((t) => (
          <button
            key={t.key}
            aria-pressed={picked.includes(t.key)}
            title={t.terms.join('、')}
            onClick={() => toggle(t.key)}
          >
            {picked.includes(t.key) && <Check size={12} />}
            {t.label}
          </button>
        ))}
        {!options.length && <span>暂未收录这个词，试试更具体的物品或场所。</span>}
      </div>
      {picked.length === 3 && <p>已选 3 个场景。点选新词将替换最后一个。</p>}
    </div>
  )
}
const size = (n: number) =>
  n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB'

export function FindPanel({
  article,
  prefer,
  onlyFree,
  onSaved,
  onMatch,
}: {
  article: Article
  prefer?: Subject[]
  onlyFree: boolean
  onSaved: (ids: string[]) => void
  onMatch?: () => void
}) {
  const { gallery, chinaOnly, connected, enabled, toggle } = useToday()
  const recommended = useMemo(
    () => prefer ?? articleSubjects(article, gallery.personal).map((v) => v.topic),
    [article, prefer, gallery.personal],
  )
  const [custom, configure] = useState(false)
  const [label, rename] = useState('')
  const [phrase, translate] = useState('')
  const created = personalScene(label.trim(), phrase)
  const [picked, set] = useState(() => recommended.map((t) => t.key))
  const [expanded, expand] = useState(!picked.length)
  const [mode, choose] = useState<PhotoMode>('free')
  const medical = picked.length > 0 && picked.every((k) => subjectFor(k)?.medical)
  const personalOnly = custom || picked.some((k) => k.startsWith('my-'))
  const selection = personalOnly || onlyFree || (mode === 'illustration' && !medical) ? 'free' : mode
  const rows = gallery.results.filter((r) => (custom ? created?.key === r.key : picked.includes(r.key)))
  const waiting = gallery.active.length > 0
  const current = rows.flatMap((r) => r.ids)
  const run = async () => {
    expand(false)
    const found =
      custom && created
        ? await gallery.find([created.key], 'free', true, created)
        : await gallery.find(picked, selection)
    if (!found?.length) return
    const ids = found.flatMap((v) => v.ids)
    if (ids.length && custom && created) {
      configure(false)
      set([created.key])
      rename('')
      translate('')
    }
    onSaved(ids)
  }
  const filter = (v: string[]) => {
    set(v)
    if (!v.length) expand(true)
  }
  if (!gallery.online)
    return (
      <div className="find-offline">
        <Database size={17} />
        <span>
          {chinaOnly
            ? '服务器仅允许国内来源'
            : !enabled
              ? '服务器使用离线模式'
              : !gallery.permitted
                ? '服务器已关闭联网找图'
                : '正在使用离线素材'}
          ，本地入库的配图仍可复用。
        </span>
        {enabled && !connected && gallery.permitted && <button onClick={toggle}>恢复联网</button>}
      </div>
    )
  return (
    <section className="find-panel">
      <header>
        <span>
          <Globe2 size={17} />
          场景找图
        </span>
        <p>{subjects.length} 个常用场景，每次最多选 3 个</p>
        <Toggle />
      </header>
      {custom ? (
        <div className="custom-scene">
          <div>
            <label>
              中文名
              <input
                aria-label="自定义场景中文名"
                value={label}
                maxLength={12}
                placeholder="例如 蓝莓"
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <label>
              英文检索词
              <input
                lang="en"
                aria-label="自定义场景英文词"
                value={phrase}
                maxLength={45}
                placeholder="例如 blueberry"
                onChange={(e) => translate(e.target.value)}
              />
            </label>
            <button onClick={() => configure(false)}>返回选词</button>
          </div>
          <p>中文名用 2–12 个汉字，只有 1–4 个英文单词会发给图库。首张图片入库后，工作区将记住这组词。</p>
        </div>
      ) : (
        <>
          <div className="scene-tokens">
            {picked.map((k) => (
              <button
                className="scene-chosen"
                key={k}
                aria-label={'移除场景 ' + sceneName(k, gallery.personal)}
                onClick={() => filter(picked.filter((x) => x !== k))}
              >
                {sceneName(k, gallery.personal)}
                <X size={13} />
              </button>
            ))}
            <button className="scene-add" onClick={() => expand(!expanded)} aria-expanded={expanded}>
              {expanded ? <ChevronDown size={13} /> : <Plus size={14} />}
              {expanded ? '收起' : picked.length === 3 ? '换词' : '选词'}
            </button>
            <button className="find-custom" onClick={() => configure(true)}>
              自定义
            </button>
            {recommended.length > 0 && picked.join() !== recommended.map((t) => t.key).join() && (
              <button className="find-reset" onClick={() => set(recommended.map((t) => t.key))}>
                恢复推荐
              </button>
            )}
          </div>
          {expanded ? <TopicPicker picked={picked} change={filter} /> : null}
        </>
      )}
      <div className="find-controls">
        <select
          aria-label="联网图片授权"
          value={selection}
          disabled={onlyFree || waiting || personalOnly}
          onChange={(e) => choose(e.target.value as PhotoMode)}
        >
          <option value="free">仅免署名 CC0</option>
          <option value="credit">CC0 优先，可署名</option>
          {medical && <option value="illustration">医学插画 · 需署名</option>}
        </select>
        <button
          className="primary"
          disabled={(custom ? !created : !picked.length) || waiting}
          onClick={() => void run()}
        >
          {waiting ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}
          {waiting
            ? '正在找图'
            : rows.length && rows.length === (custom ? 1 : picked.length)
              ? '再找一批'
              : '联网查找并入库'}
        </button>
      </div>
      <p className="find-privacy">
        仅向国际图库查询通用场景词，原文留在工作区。
        {gallery.automatic ? '写作与备稿时自动查找免署名图。' : '核验后自动保存，可离线复用。'}
        {selection !== 'free' && ' CC BY 4.0 作品会随正文署名。'}
        {!custom &&
          picked.some((k) => subjectFor(k)?.field === '医疗') &&
          ' 医疗图片仅作示意，请核对实物、图示及用途。'}
      </p>
      {(waiting || gallery.error || rows.length > 0) && (
        <div className="find-result" role="status">
          <span>
            {waiting
              ? '正在检索并核验 ' + names(gallery.active, gallery.personal) + '，可先用本地图片'
              : gallery.error || collectionNote(rows, gallery.personal)}
          </span>
          {!waiting && current.length > 0 && onMatch && (
            <button onClick={onMatch}>
              按文匹配
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function StoredStats({
  cards,
  filter,
  change,
  free,
  onFree,
  featured,
  switchMode,
}: {
  cards: PhotoCard[]
  filter: string
  change: (t: string) => void
  free: boolean
  onFree: (v: boolean) => void
  featured: boolean
  switchMode: (v: boolean) => void
}) {
  const { gallery } = useToday()
  const count = cards.length
  const [open, show] = useState(false),
    [batch, select] = useState(0)
  const [error, report] = useState(''),
    [done, set] = useState<number>()
  const work = useRef<AbortController | undefined>(undefined)
  const sizeOfBatch = Math.min(albumLimit, count - batch * albumLimit)
  useEffect(() => () => work.current?.abort(), [])
  useEffect(() => {
    select(0)
    report('')
  }, [filter, free, featured, count])
  const save = async () => {
    if (work.current) return
    const token = new AbortController()
    work.current = token
    set(0)
    report('')
    try {
      const slice = cards.slice(batch * albumLimit, (batch + 1) * albumLimit)
      await downloadAlbum(
        slice,
        '纸鹤-' + (featured ? '场景精选' : '本地图库') + '-' + (batch + 1),
        token.signal,
        set,
      )
      show(false)
    } catch (e) {
      if (!token.signal.aborted) report(errorText(e))
    } finally {
      work.current = undefined
      set(undefined)
    }
  }
  return (
    <>
      <div className="stored-stats">
        <button className="stored-counter" aria-pressed={!featured} onClick={() => switchMode(false)}>
          <Database size={14} />
          入库 {gallery.items.length}
        </button>
        <button className="stored-counter" aria-pressed={featured} onClick={() => switchMode(true)}>
          精选 {verifiedScenes.length}
        </button>
        <span title={'上限 ' + gallery.maxPhotos + ' 张 / ' + size(gallery.maxBytes)}>
          {size(gallery.bytes)}
        </span>
        <label>
          <Search size={14} />
          <input
            type="search"
            value={filter}
            maxLength={60}
            placeholder="筛选本地图片"
            aria-label="筛选入库图片"
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <button hidden={featured} aria-pressed={free} onClick={() => onFree(!free)}>
          免署名
        </button>
        <button aria-label="刷新本地图库" onClick={() => void gallery.load()}>
          <RefreshCw size={14} />
        </button>
        <button
          className="album-trigger"
          onClick={() => show((v) => !v)}
          disabled={!count}
          aria-expanded={open}
          aria-label="导出离线图册"
        >
          <Download size={14} />
          图册
        </button>
      </div>
      {open && count > 0 && (
        <div className="album-controls">
          <p>
            导出当前筛选的{featured ? '精选图' : '入库图'}，含 JPG、离线索引和许可清单。
            {filter && '已匹配 ' + count + ' 张。'}
          </p>
          {count > albumLimit && (
            <select
              aria-label="选择要导出的图片"
              disabled={done !== undefined}
              value={batch}
              onChange={(e) => select(Number(e.target.value))}
            >
              {Array.from({ length: Math.ceil(count / albumLimit) }, (_, n) => (
                <option key={n} value={n}>
                  第 {n * albumLimit + 1}–{Math.min(count, (n + 1) * albumLimit)} 张
                </option>
              ))}
            </select>
          )}
          {done !== undefined ? (
            <button onClick={() => work.current?.abort()}>
              取消导出 {done} / {sizeOfBatch}
            </button>
          ) : (
            <button onClick={() => void save()}>下载 {sizeOfBatch} 张 ZIP</button>
          )}
          {error && <span role="alert">{error}</span>}
        </div>
      )}
    </>
  )
}

export function SavedDetails({
  photo,
  onRemove,
  used,
}: {
  photo: SavedPhoto
  onRemove: () => void
  used: boolean
}) {
  const { gallery } = useToday()
  const [asking, ask] = useState(false)
  const [error, report] = useState('')
  const [busy, set] = useState(false)
  const remove = async () => {
    set(true)
    try {
      await gallery.remove(photo.id)
      onRemove()
    } catch (e) {
      report(errorText(e))
      set(false)
    }
  }
  return (
    <div className="stored-info">
      <p>
        核验于 {photo.checked} · {subjectFor(photo.subject, gallery.personal)?.field}
      </p>
      <a href={'/api/photos/' + photo.id + '/proof.json'} download={'授权记录-' + photo.ref + '.json'}>
        <Download size={14} /> 下载许可记录
      </a>
      {asking ? (
        <div role="alert">
          <span>从共享图库移除这张图？已插入的稿件不受影响，自动找图将跳过此作品。</span>
          <button disabled={busy} onClick={() => ask(false)}>
            取消
          </button>
          <button disabled={busy} onClick={() => void remove()}>
            确认移除
          </button>
        </div>
      ) : (
        <button
          disabled={used}
          title={used ? '已被当前配图方案选中，先在方案中换图' : ''}
          onClick={() => ask(true)}
        >
          <Trash2 size={14} /> 移出图库
        </button>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
export function EmptyGallery() {
  return (
    <aside className="find-empty">
      <Database size={25} />
      <b>找到的图片会留在这里</b>
      <span>从 {subjects.length} 个日常场景中选词。下次遇到相似内容，纸鹤会从本地匹配。</span>
      <small>摄影来自 WordPress 和维基共享资源。医学插画来自 Servier Medical Art，需保留署名。</small>
    </aside>
  )
}
