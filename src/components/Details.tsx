import { imageUrl } from '../lib/assets'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  FileImage,
  ImagePlus,
  Upload,
  Sparkles,
  LoaderCircle,
  Smartphone,
  PenLine,
} from 'lucide-react'
import { useStudio } from '../studio'
import { useToday } from '../inspiration/Today'
import { sourceCredits } from '../inspiration/credits'
import { cleanCredits, type PictureSource } from '../inspiration/sources'
import { matchCovers, type PhotoCard } from '../inspiration/match'
import { cardUrl, loadCard } from '../inspiration/stockClient'
import { imageFile } from '../lib/import'
import { store, errorText } from '../lib/store'
import { imagesOf } from '../lib/render'
import { byTheme, themes } from '../content/themes'
import { nodeText, safeCover, type Article } from '../content/article'
import { updateMeta } from '../lib/editor'
import { parseSuggestions, suggestDispatch, excerptRows, type Suggestions } from '../lib/dispatch'
import { Modal } from './ui'
import './dispatch.css'

type CardInfo = Pick<Article, 'title' | 'author' | 'digest' | 'cover'>
export function MessageCards({ info }: { info: CardInfo }) {
  const { title, author, cover, digest } = info
  const label = title || '尚未填写标题'
  const image = cover ? (
    <img alt="卡片封面" src={imageUrl(cover)} />
  ) : (
    <div className="msg-placeholder">
      <FileImage size={18} />
      未选封面
    </div>
  )
  return (
    <div className="msg-panel">
      <h3>
        <Smartphone size={16} /> 消息卡片预览
      </h3>
      <small>订阅消息 · 首图</small>
      <section className="msg-feed">
        <div className="msg-meta">
          <i>{Array.from(author.trim() || '文')[0]}</i>
          {author || '未填写署名'}
        </div>
        <div className="msg-wide">
          {image}
          <b>{label}</b>
        </div>
        {digest && <p>{digest}</p>}
      </section>
      <small>分享给好友 · 方形缩略图</small>
      <section className="msg-bubble">
        <b>{label}</b>
        <div>
          <p>{digest || '尚未填写摘要'}</p>
          <div className="msg-square">{image}</div>
        </div>
        <small>{author || '未填写署名'}</small>
      </section>
      <p className="msg-caption">
        模拟常见裁切和截行，实际展示以微信客户端为准。请检查标题、摘要与封面主体。
      </p>
    </div>
  )
}
export function Details() {
  const { editor, article: a, library, open, notify, close, status } = useStudio()
  const { cards } = useToday()
  const [cover, select] = useState(a.cover ?? ''),
    [digest, set] = useState(a.digest ?? ''),
    [title, edit] = useState(a.title)
  const [error, fail] = useState(''),
    [loading, busy] = useState(false),
    [preview, show] = useState(false)
  const [model, results] = useState<Suggestions>()
  const [working, asking] = useState(false)
  const [noCredit, filter] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  const picked = useRef(new Map<string, PictureSource[]>())
  const abort = useRef<AbortController | null>(null)
  const local = useMemo(() => suggestDispatch(a), [a])
  const offered = useMemo(
    () => matchCovers({ ...a, title }, cards, { noCredit }),
    [a, title, cards, noCredit],
  )
  useEffect(() => () => abort.current?.abort(), [])
  const credits = useMemo(
    () => cleanCredits([...(picked.current.get(cover) ?? []), ...sourceCredits(a, library, cover)]),
    [a, cover, library],
  )
  async function pickCard(card: PhotoCard) {
    if (loading) return
    busy(true)
    fail('')
    try {
      const src = await loadCard(card)
      if (!safeCover(src)) throw Error('请使用本地静态图片作为封面')
      picked.current.set(src, [card.source])
      select(src)
    } catch (e) {
      fail(errorText(e))
    } finally {
      busy(false)
    }
  }
  const choices = [
    ...new Set(
      [
        cover,
        a.cover,
        ...imagesOf(a.body),
        ...library.uploads.map((x) => x.src),
        ...library.packs.flatMap((p) => p.current.images.map((x) => x.src)),
        byTheme(a.settings.theme).art,
        ...themes.map((t) => t.art),
      ].filter(safeCover),
    ),
  ]
  const excerpt = Array.from(
    (a.body.content ?? [])
      .filter((n) => n.type === 'paragraph' && !n.attrs?.pcBand && n.attrs?.variant !== 'caption')
      .map(nodeText)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, 100)
    .join('')
    .slice(0, 120)
    .replace(/[\uD800-\uDBFF]$/, '')
  async function pick(file: File) {
    busy(true)
    fail('')
    try {
      const src = (await imageFile(file)).attrs!.src
      if (!safeCover(src)) throw Error('请使用本地静态图片作为封面')
      select(src)
    } catch (e) {
      fail(errorText(e))
    } finally {
      busy(false)
    }
  }
  function save(design = false) {
    const data = { title, cover, coverCredits: credits, digest: digest.trim() }
    if (new Blob([JSON.stringify({ ...a, ...data })]).size > 24 * 1024 * 1024 - 8192) {
      fail('加上封面后稿件超过 24 MiB，请减小图片或分篇。')
      return
    }
    updateMeta(editor, data, true)
    if (design) {
      open('designCover')
      return
    }
    close()
    notify('已保存标题、封面和摘要', '撤销', () => editor.commands.undo())
  }
  async function ask() {
    const controller = new AbortController()
    abort.current = controller
    asking(true)
    fail('')
    try {
      const input = [title, ...excerptRows(a).map((r) => r.value)].join('\n')
      if (!input.trim() || input.length > 40000) throw Error('请先填写正文，并把发送的文字控制在四万字内')
      const data = await store.ai<unknown>('dispatch', input, controller.signal)
      if (!controller.signal.aborted) results(parseSuggestions(data, input))
    } catch (e) {
      if (!controller.signal.aborted) fail(errorText(e))
    } finally {
      asking(false)
    }
  }
  function candidates(kind: 'titles' | 'digests') {
    const items = [...(model?.[kind] ?? []), ...local[kind]]
    const text = kind === 'titles' ? title : digest
    return (
      !!items.length && (
        <div className={'dispatch-choices ' + kind}>
          {items.map(({ label, value }, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={text === value}
              onClick={() => (kind === 'titles' ? edit(value) : set(value))}
            >
              <small>{label}</small>
              <span>{value}</span>
            </button>
          ))}
        </div>
      )
    )
  }
  const disabled = working || loading
  return (
    <Modal
      title="封面与摘要"
      icon={FileImage}
      width={966}
      close={close}
      className={'details-dialog dispatch' + (preview ? ' see-card' : '')}
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')}>
            {error || (working ? '正在请求模型…' : '只更新发稿信息，保留正文和配图')}
          </span>
          <div className="push" />
          <button className="outline-btn dispatch-toggle" onClick={() => show(!preview)}>
            {preview ? '继续编辑' : '预览卡片'}
          </button>
          <button className="outline-btn" onClick={close}>
            取消
          </button>
          <button className="primary" disabled={disabled} onClick={() => save()}>
            保存发稿信息
          </button>
        </>
      }
    >
      <div className="dispatch-edit">
        <div className="between">
          <h3>文章封面</h3>
          <div className="push" />
          {cover && (
            <button className="mini-link" onClick={() => select('')}>
              移除封面
            </button>
          )}
          <button className="mini-link" disabled={disabled} onClick={() => save(true)}>
            <PenLine size={13} />
            {cover ? '保存并设计封面' : '保存摘要并设计封面'}
          </button>
        </div>
        <button className="article-cover" onClick={() => upload.current?.click()}>
          {cover ? (
            <img src={imageUrl(cover)} alt="当前封面" />
          ) : (
            <>
              <ImagePlus size={26} />
              从电脑上传，或从下方挑选
            </>
          )}
        </button>
        <input
          hidden
          type="file"
          aria-label="本地文章封面"
          ref={upload}
          accept="image/png,image/jpeg,image/webp,image/avif"
          onChange={(e) => {
            if (e.target.files?.[0]) void pick(e.target.files[0])
            e.target.value = ''
          }}
        />
        <div className="cover-strip">
          <button onClick={() => upload.current?.click()} aria-label="上传封面">
            <Upload size={17} />
          </button>
          {choices.map((src, i) => (
            <button
              key={i}
              aria-label={'选为封面 ' + (i + 1)}
              aria-pressed={cover === src}
              onClick={() => select(src)}
            >
              <img src={imageUrl(src)} alt="" loading="lazy" />
              {cover === src && (
                <i>
                  <Check size={12} />
                </i>
              )}
            </button>
          ))}
        </div>
        {credits.some((c) => c.license.startsWith('CC-BY-')) && (
          <p className="dispatch-license">此封面需署名，作者和许可信息会随正文输出，请保留。</p>
        )}
        {(!!offered.length || noCredit) && (
          <div className="cover-suggestions">
            <div className="between">
              <b>按文推荐封面</b>
              <label>
                <input type="checkbox" checked={noCredit} onChange={(e) => filter(e.target.checked)} />
                仅免署名
              </label>
            </div>
            {offered.length ? (
              <div>
                {offered.map(({ card, matches }) => (
                  <button
                    key={card.key}
                    disabled={loading}
                    onClick={() => pickCard(card)}
                    aria-label={'用作封面 ' + card.label}
                    title={[card.label, '命中 ' + matches.join('、'), card.source.license].join(' · ')}
                  >
                    <img src={cardUrl(card.source, true)} loading="lazy" alt={card.label} />
                    {card.source.license.startsWith('CC-BY-') && <span>需署名</span>}
                  </button>
                ))}
              </div>
            ) : (
              <p>当前没有匹配的免署名图片。</p>
            )}
          </div>
        )}
        <div className="between">
          <h3>
            标题 <small>{Array.from(title).length} 字</small>
          </h3>
          {title !== a.title && (
            <button className="mini-link" onClick={() => edit(a.title)}>
              恢复原标题
            </button>
          )}
        </div>
        <input
          className="dispatch-title"
          aria-label="发稿标题"
          maxLength={300}
          value={title}
          placeholder="写一个具体的标题"
          onChange={(e) => edit(e.target.value)}
        />
        {Array.from(title).length > 32 && (
          <p className="dispatch-license">当前标题超过纸鹤微信草稿同步的 32 字检查线，手动发稿可保留。</p>
        )}
        {candidates('titles')}
        <div className="between">
          <h3>
            摘要 <small>{digest.length} / 120</small>
          </h3>
          <button className="mini-link" disabled={!excerpt} onClick={() => set(excerpt)}>
            摘取正文开头
          </button>
        </div>
        <textarea
          aria-label="文章摘要"
          value={digest}
          maxLength={120}
          className="textarea"
          rows={3}
          placeholder="一句话，告诉读者这篇文章有什么看点…"
          onChange={(e) => set(e.target.value)}
        />

        {candidates('digests')}
      </div>
      <div className="dispatch-right">
        <MessageCards info={{ title, author: a.author, cover, digest }} />
        {status.model && (
          <div className="dispatch-ai">
            <button
              className="soft-btn"
              onClick={() => (working ? abort.current?.abort() : ask())}
              disabled={loading}
            >
              {working ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}{' '}
              {working ? '取消请求' : '生成标题和摘要'}
            </button>
            <p>点击生成会将标题和正文文字发送到 {status.model}。候选需人工核实，点选后才填入左侧。</p>
          </div>
        )}
      </div>
    </Modal>
  )
}
