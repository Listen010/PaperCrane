import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileCheck2,
  FileDown,
  Link2,
  LocateFixed,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { useStudio } from '../studio'
import { browserOnly, errorText, resources, store } from '../lib/store'
import { locateNote, readFeedback, rowLabel, type Feedback, type ReviewInfo } from '../lib/review'
import { exportFeedback, saveReader } from '../lib/reviewer'
import { measure } from '../content/article'
import { copyText } from '../lib/export'
import { goTo } from '../lib/editor'
import { IconButton, Modal, Select } from './ui'
import './review.css'

type Batch = { entry: Feedback; done: number[] }
const date = (ms: number) =>
  new Date(ms).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
const local = ['127.0.0.1', 'localhost', '[::1]', '0.0.0.0'].includes(location.hostname)
const same = (a: Feedback, b: Feedback) =>
  a.title === b.title && a.name === b.name && JSON.stringify(a.notes) === JSON.stringify(b.notes)

export function ReviewDialog({ notes = false }: { notes?: boolean }) {
  const { article, editor, session, status, close, open, confirm, notify } = useStudio()
  const id = session.draft.id,
    key = 'reviews/' + id
  const online = !!status.reviews && !browserOnly
  const [links, show] = useState<ReviewInfo[]>([])
  const [batches, keep] = useState<Batch[]>([])
  const [token, copy] = useState<{ id: string; url: string; qr?: string }>()
  const [tab, view] = useState<'delivery' | 'notes'>(notes ? 'notes' : 'delivery')
  const [duration, period] = useState('12')
  const [busy, block] = useState(false)
  const [message, tell] = useState('')
  const [error, warn] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const stats = useMemo(() => measure(article.body), [article])
  const labels = useMemo(() => (article.body.content ?? []).map(rowLabel), [article])
  const stored = links
    .flatMap((item) => item.replies)
    .filter((item) => !batches.some((b) => same(b.entry, item)))
  const incoming = stored.filter((e, i) => stored.findIndex((x) => same(x, e)) === i)
  const todo = batches.reduce((n, v) => n + v.entry.notes.length - v.done.length, 0)
  const active = links.find((v) => v.id === token?.id)
  async function run(fn: () => Promise<void>) {
    if (busy) return
    block(true)
    tell('')
    warn('')
    try {
      await fn()
    } catch (err) {
      warn(errorText(err))
    } finally {
      block(false)
    }
  }
  async function load() {
    const local = await resources.get<Batch[]>(key)
    keep(local ?? [])
    if (online) show(await store.reviews(id))
  }
  useEffect(() => {
    void run(load)
  }, [id])
  const external = stats.external > 0
  const save = async (next: Batch[]) => {
    if (next.length > 60) throw Error('本稿在此浏览器已存 60 份批注，请先导出并清理旧批注')
    if (next.length) await resources.put(key, next)
    else await resources.del(key)
    keep(next)
  }
  async function accept(entry: Feedback) {
    if (
      entry.title !== (article.title.trim() || '未命名文章') &&
      !(await confirm(
        '标题与当前稿件不同',
        '批注来自「' + entry.title + '」。仅在确认是同一篇文章时导入，不会改写正文。',
        '仍然导入',
      ))
    )
      return
    if (batches.some((b) => same(b.entry, entry))) {
      tell('这份批注已存入本机。')
      view('notes')
      return
    }
    await save([{ entry, done: [] }, ...batches])
    view('notes')
    tell('已将 ' + entry.notes.length + ' 条意见存到本浏览器。')
  }
  async function importFile(file: File) {
    if (file.size > 128 * 1024) throw Error('批注文件过大，请选择阅稿页下载的 JSON')
    let raw
    try {
      raw = JSON.parse(await file.text())
    } catch {
      throw Error('请使用阅稿页下载的 JSON 文件')
    }
    await accept(readFeedback(raw))
  }
  async function create() {
    await session.flush()
    if (id !== session.draft.id) throw Error('当前稿件已切换到冲突副本，请重新打开送审面板。')
    const next = await store.createReview(id, session.draft.rev, Number(duration))
    const url = location.origin + '/read.html#' + next.token
    show((prev) => [next.info, ...prev])
    copy({ id: next.info.id, url })
    if (!local) {
      try {
        const qr = await import('qrcode')
        const picture = await qr.default.toDataURL(url, { width: 420, margin: 4, errorCorrectionLevel: 'M' })
        copy({ id: next.info.id, url, qr: picture })
      } catch {
        tell('二维码生成失败，仍可复制链接。')
      }
    }
  }
  async function revoke(item: ReviewInfo) {
    if (
      !(await confirm(
        '撤销此阅稿链接',
        '已有收件人将无法继续用此链接查看或提交。服务器上该链接的反馈也会被删除，请先收下需要保留的意见。已打开或下载的副本仍可能可读。',
        '确认撤销',
      ))
    )
      return
    await store.revokeReview(id, item.id)
    show(links.filter((v) => v.id !== item.id))
    if (token?.id === item.id) copy(undefined)
    tell('链接已撤销。')
  }
  function jump(row: number, comment: string) {
    close()
    requestAnimationFrame(() => {
      goTo(editor, row)
      notify(comment.slice(0, 64), '回到批注', () => open('review-notes'))
    })
  }
  const upload = (
    <button className="outline-btn" disabled={busy} onClick={() => input.current?.click()}>
      <Upload size={15} />
      导入批注
    </button>
  )
  return (
    <Modal
      title="送审与批注"
      width={786}
      icon={FileCheck2}
      close={() => {
        if (!busy) close()
      }}
      className="review-dialog"
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')} role={error ? 'alert' : 'status'}>
            {error || message || (busy ? '处理中…' : '批注与原文独立保存，不会出现在复制或发稿包中。')}
          </span>
          <div className="push" />
          <button className="outline-btn" disabled={busy} onClick={() => open('preview')}>
            回到预览
          </button>
          {upload}
        </>
      }
    >
      <input
        hidden
        type="file"
        accept=".json"
        aria-label="选择批注文件"
        ref={input}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void run(() => importFile(f))
        }}
      />
      <nav className="card-toggle">
        <button aria-pressed={tab === 'delivery'} onClick={() => view('delivery')}>
          发起审阅
        </button>
        <button aria-pressed={tab === 'notes'} onClick={() => view('notes')}>
          收到的批注
          {incoming.length ? ' · ' + incoming.length + ' 份新反馈' : todo ? ' · ' + todo + ' 条待处理' : ''}
        </button>
        {online && (
          <IconButton
            label="刷新反馈"
            icon={RefreshCw}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await load()
                tell('已刷新链接与批注。')
              })
            }
          />
        )}
      </nav>
      <div className="review-scroll">
        {tab === 'delivery' ? (
          <>
            <div className="review-summary">
              <strong>{article.title || '未命名文章'}</strong>
              <span>
                {stats.words} 字 · {stats.images} 张图
              </span>
            </div>
            {!!external && (
              <p className="review-warning">稿件含外链图片，请先替换为本地图片，再生成审阅副本。</p>
            )}
            {!!incoming.length && (
              <button className="review-inbox" onClick={() => view('notes')}>
                有 {incoming.length} 份新反馈，请在链接到期前收下 →
              </button>
            )}
            <div className="review-split">
              <article>
                <h3>
                  <FileDown size={18} />
                  离线审稿文件
                </h3>
                <p>图片与正文保存在同一份 HTML 里。用浏览器打开，点段落写意见，再下载批注文件交回编辑。</p>
                <small>文件含正文和图片，交出后无法撤回。打开文件不用登录。</small>
                <button
                  className="primary"
                  disabled={busy || external}
                  onClick={() =>
                    void run(async () => {
                      await saveReader(article)
                      tell('已生成离线审稿文件，请在浏览器打开。')
                    })
                  }
                >
                  <Download size={15} />
                  下载离线审稿
                </button>
              </article>
              <article>
                <h3>
                  <Link2 size={18} />
                  {online ? '限时阅稿链接' : '在线阅稿'}
                </h3>
                {online ? (
                  <>
                    <p>
                      持链接者可阅读本次定稿并提交批注，后续修改仍保密。过期或撤销会删除链接及服务器上的反馈。
                    </p>
                    <small>
                      {local
                        ? '当前地址仅本机可达。给手机看，请用离线文件或部署到手机能访问的站点。'
                        : location.protocol !== 'https:'
                          ? '当前地址使用 HTTP，仅适合可信局域网，正式部署请配置 HTTPS。'
                          : '可用手机扫码打开，请只交给指定阅稿人。'}
                    </small>
                    <div className="review-create">
                      <Select
                        label="阅稿有效期"
                        value={duration}
                        onChange={period}
                        options={{ '1': '1 小时', '12': '12 小时', '48': '48 小时' }}
                      />
                      <button
                        className="primary"
                        disabled={busy || external || links.length >= 5}
                        onClick={() => void run(create)}
                      >
                        创建阅稿链接
                      </button>
                    </div>
                  </>
                ) : (
                  <p>
                    {browserOnly
                      ? '静态版支持离线审阅和导入批注。带服务端的自托管版还支持限时链接和在线回传。'
                      : '工作区未启用阅稿链接，仍可用离线文件交换批注。'}
                  </p>
                )}
              </article>
            </div>
            {token && active && (
              <section className="review-link">
                {token.qr && <img alt="手机阅稿二维码" src={token.qr} />}
                <div>
                  <b>
                    {local ? '仅本机打开' : '扫码阅稿或复制链接'} · {date(active.expires)} 到期
                  </b>
                  <input
                    aria-label="本次阅稿链接"
                    readOnly
                    value={token.url}
                    onFocus={(e) => e.target.select()}
                  />
                  <div>
                    <button
                      className="mini-link"
                      onClick={() =>
                        void run(async () => {
                          await copyText(token.url)
                          tell('已复制阅稿链接。')
                        })
                      }
                    >
                      <ClipboardCopy size={14} />
                      复制链接
                    </button>
                    <a href={token.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink size={14} />
                      打开阅稿页
                    </a>
                  </div>
                  <small>链接只显示一次。关闭后可撤销或重新创建。</small>
                </div>
              </section>
            )}
            {!!links.length && (
              <div className="review-links">
                <h3>当前稿件的链接 · {links.length} / 5</h3>
                {links.map((item) => (
                  <div key={item.id}>
                    <div>
                      <b>
                        版本 {item.rev} · {date(item.created)} 创建
                      </b>
                      <small>
                        {date(item.expires)} 到期 · 收到 {item.replies.length} 份反馈
                      </small>
                    </div>
                    <button
                      className="mini-link"
                      disabled={busy}
                      onClick={() => void run(() => revoke(item))}
                    >
                      撤销链接
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <p className="review-info">
              收下的批注只保存在本浏览器中。定位使用原段摘录，已改写或多处重复时请人工核对。
            </p>
            {incoming.map((entry, i) => (
              <section className="review-reply" key={i}>
                <div className="between">
                  <b>
                    {entry.name} · {entry.notes.length} 条新意见
                  </b>
                  <button className="soft-btn" disabled={busy} onClick={() => void run(() => accept(entry))}>
                    收下批注
                  </button>
                </div>
                <p>
                  {entry.title} · {date(entry.created)}
                </p>
                <p>{entry.notes[0].comment}</p>
              </section>
            ))}
            {batches.map(({ entry, done }, i) => (
              <article className="review-batch" key={i}>
                <header>
                  <b>
                    {entry.name} · {done.length}/{entry.notes.length} 已处理
                  </b>
                  <span>{date(entry.created)}</span>
                  <div className="push" />
                  <IconButton label="下载这份批注" icon={Download} onClick={() => exportFeedback(entry)} />
                  <IconButton
                    label="移除本机批注"
                    icon={Trash2}
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        if (
                          await confirm(
                            '移除本机批注',
                            '仅移除此浏览器保存的反馈。没有到期的链接仍会提供原反馈。',
                            '移除',
                          )
                        )
                          await save(batches.filter((_, k) => k !== i))
                      })
                    }
                  />
                </header>
                {entry.notes.map((n, j) => {
                  const row = locateNote(labels, n)
                  const handled = done.includes(j)
                  return (
                    <div className={'review-note' + (handled ? ' done' : '')} key={j}>
                      <small>
                        {n.row >= 0 ? '原第 ' + (n.row + 1) + ' 段　' : ''}
                        {n.label}
                      </small>
                      <p>{n.comment}</p>
                      <div>
                        {row == null ? (
                          <span>摘录变化或不唯一，请核对</span>
                        ) : row >= 0 ? (
                          <button className="mini-link" onClick={() => jump(row, n.comment)}>
                            <LocateFixed size={14} />
                            定位原段
                          </button>
                        ) : (
                          <span>总评</span>
                        )}
                        <button
                          className="mini-link"
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              save(
                                batches.map((v, k) =>
                                  k !== i
                                    ? v
                                    : { entry, done: handled ? done.filter((x) => x !== j) : [...done, j] },
                                ),
                              ),
                            )
                          }
                        >
                          <Check size={14} />
                          {handled ? '重新打开' : '标为已处理'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </article>
            ))}
            {!incoming.length && !batches.length && (
              <div className="review-empty">
                <FileCheck2 size={33} />
                <b>还没有批注</b>
                <p>可导入对方下载的批注文件。{online ? '在线反馈请点上方刷新按钮。' : ''}</p>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
