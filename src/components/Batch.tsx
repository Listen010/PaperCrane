import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Files, FolderOpen, LoaderCircle, Upload } from 'lucide-react'
import { useStudio } from '../studio'
import { asDraft, measure, type Article } from '../content/article'
import { allEditions, isOriginal } from '../content/editions'
import { applyEdition } from '../lib/editions'
import { themes } from '../content/themes'
import { readBatch, isCollection, type InputRecord } from '../lib/collection'
import { applyPlan, localPlan, standard } from '../lib/auto'
import { prepareBrief, pickDigest } from '../lib/brief'
import { useBrief, BriefCard } from './Autofill'
import { render } from '../lib/render'
import { useToday } from '../inspiration/Today'
import { AutoCollect } from '../inspiration/FindPhotos'
import { type PhotoCard, matchArticle, placeImages } from '../inspiration/match'
import { preparePhotos } from '../inspiration/stockClient'
import { importTypes } from '../lib/import'
import { store, errorText } from '../lib/store'
import { Modal, Select } from './ui'

async function illustrate(doc: Article, cc0: boolean, noCredit: boolean, cards: PhotoCard[]) {
  const selected = matchArticle(doc, cards, { cc0, noCredit }).map((s) => ({
    after: s.after,
    card: s.choices[0].card,
  }))
  return placeImages(doc, await preparePhotos(selected))
}
type Entry = InputRecord & { saved?: boolean; failed?: string }
export function Batch({ files }: { files?: File[] }) {
  const { editor, article, session, library, open, close, notify } = useStudio()
  const { savedCards: cards } = useToday()
  const [items, setItems] = useState<Entry[]>([])
  const [selected, select] = useState(0)
  const [checked, choose] = useState<number[]>([])
  const [mode, change] = useState<'auto' | 'fixed' | 'keep'>('auto')
  const [addPhotos, withPhotos] = useState(false)
  const [cc0, onlyFree] = useState(false)
  const [prepare, complete] = useState(false)
  const fillMeta = prepare && mode !== 'keep'
  const usingPhotos = addPhotos && mode !== 'keep'
  const [fixed, set] = useState(library.defaultId ?? '@current')
  const [busy, loading] = useState(false),
    [error, fail] = useState(''),
    [progress, msg] = useState('')
  const [mobile, screen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const models = useMemo<
    Pick<import('../lib/packs').PersonalTemplate, 'id' | 'name' | 'settings' | 'edition'>[]
  >(
    () => [
      { id: '@current', name: '沿用当前文章版式', settings: article.settings },
      ...allEditions(library),
      ...themes,
    ],
    [article, library],
  )
  const pending = items.map((it, i) => (it.value && !it.saved ? i : -1)).filter((i) => i >= 0)
  const count = checked.filter((i) => pending.includes(i)).length
  async function pick(chosen: File[]) {
    if (!chosen.length) return
    fail('')
    loading(true)
    setItems([])
    choose([])
    select(0)
    try {
      const records = await readBatch(editor.schema, chosen, article.settings, msg)
      const ok = records.map((r, i) => (r.value ? i : -1)).filter((i) => i >= 0)
      choose(ok)
      select(ok[0] ?? 0)
      change(
        chosen.some((f) => isCollection(f) || /\.json$/i.test(f.name))
          ? 'keep'
          : library.defaultId
            ? 'fixed'
            : 'auto',
      )
      setItems(records)
      if (!ok.length) fail('没有可用的文稿，请检查文件格式')
      else msg('已读取 ' + ok.length + ' 篇，原有文章保持不变')
    } catch (e) {
      fail(errorText(e))
    } finally {
      loading(false)
    }
  }
  useEffect(() => {
    if (files?.length) void pick(files)
  }, [])
  function plan(a: Article) {
    if (mode === 'keep') return a
    const p = localPlan(a)
    const model = mode === 'fixed' ? (models.find((t) => t.id === fixed) ?? models[0]) : undefined
    const next = applyPlan(a, p, standard, model?.settings).article
    if (model && 'edition' in model && model.edition) {
      const enabled = !isOriginal(model.id)
      const values = fillMeta ? new Map([['摘要', pickDigest(next).digest ?? '']]) : undefined
      return applyEdition(next, next.settings, model.edition, { header: enabled, footer: enabled, values })
        .article
    }
    return next
  }
  const current = items[selected]
  const draft = useMemo(
    () => (current?.value ? (current.saved ? current.value : plan(current.value)) : undefined),
    [current, mode, fixed, models, fillMeta],
  )
  const brief = useBrief(draft ?? article, !!(draft && fillMeta && !current?.saved), cc0)
  const [ready, done] = useState<{
    draft: Article
    cards: PhotoCard[]
    cc0: boolean
    fillMeta: boolean
    doc: Article
    error?: string
  }>()
  const needsPictures = draft && usingPhotos && !current.saved
  const illustration =
    needsPictures &&
    ready?.draft === draft &&
    ready.cards === cards &&
    ready.cc0 === cc0 &&
    ready.fillMeta === fillMeta
      ? ready
      : undefined
  useEffect(() => {
    if (!needsPictures || !draft) return
    let active = true
    illustrate(draft, cc0, fillMeta, cards).then(
      (doc) => {
        if (active) done({ draft, cc0, fillMeta, cards, doc })
      },
      (e) => {
        if (active) done({ draft, cc0, fillMeta, cards, doc: draft, error: errorText(e) })
      },
    )
    return () => {
      active = false
    }
  }, [draft, cc0, needsPictures, fillMeta, cards])
  const preview = useMemo(() => {
    if (!draft) return
    const a = illustration?.doc ?? draft
    return {
      html: render(a, { header: true }),
      added: measure(a.body).images - measure(draft.body).images,
      color: a.settings.page,
    }
  }, [draft, illustration])
  async function submit() {
    if (busy || !count) return
    fail('')
    loading(true)
    const next = items.slice()
    try {
      await session.flush()
      let n = 0
      for (const i of pending.filter((i) => checked.includes(i))) {
        const item = next[i]
        msg('正在新建 ' + ++n + ' / ' + count + ' 篇')
        try {
          const original = plan(item.value!)
          const meta = fillMeta ? await prepareBrief(original, { cc0, cards }) : undefined
          const body = usingPhotos ? (await illustrate(original, cc0, fillMeta, cards)).body : original.body
          const a = { ...(meta?.article ?? original), body }
          await store.save(asDraft(a), '批量导入')
          next[i] = { ...item, saved: true, value: a, failed: undefined }
        } catch (e) {
          next[i] = { ...item, failed: errorText(e) }
        }
        setItems([...next])
      }
      const done = next.filter((it) => it.saved).length
      const remaining = next.filter((it) => it.failed || it.error).length
      if (remaining) {
        fail('已新建 ' + done + ' 篇，' + remaining + ' 篇未完成，请查看文件旁的说明')
        choose(checked.filter((i) => !next[i].saved))
        return
      }
      notify('已批量新建 ' + done + ' 篇文章')
      open('drafts')
    } catch (e) {
      fail(errorText(e))
    } finally {
      loading(false)
    }
  }
  return (
    <Modal
      title="批量排版"
      width={930}
      icon={Files}
      close={() => {
        if (!busy) close()
      }}
      className={'batch-dialog' + (mobile ? ' show-preview' : '')}
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')}>
            {error || progress || '每篇单独存为新稿，不覆盖旧文章'}
          </span>
          <div className="push" />
          {preview && (
            <button className="outline-btn mobile-switch" onClick={() => screen(!mobile)}>
              {mobile ? '返回列表' : '看效果'}
            </button>
          )}
          <button className="outline-btn" disabled={busy} onClick={() => open('drafts')}>
            <FolderOpen size={15} />
            草稿箱
          </button>
          <button className="primary" disabled={!count || busy} onClick={submit}>
            {busy ? <LoaderCircle className="spin" size={15} /> : null}新建 {count} 篇
          </button>
        </>
      }
    >
      <div className="batch-form stack">
        <button className="soft-btn wide" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={16} />
          {items.length ? '重新选择文件' : '选择一个或多个文件'}
        </button>
        <input
          type="file"
          multiple
          ref={input}
          aria-label="批量导入文件"
          hidden
          accept={importTypes + ',.pcdrafts'}
          onChange={(e) => {
            if (e.target.files?.length) void pick(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        <p className="subtle">
          支持 DOCX、TXT、Markdown、HTML、纸鹤 JSON 和整批备份。最多 100 篇、合计 64
          MB。批处理只使用浏览器内置排版。
        </p>
        <div className="segmented">
          {(
            [
              ['auto', '逐篇推荐'],
              ['fixed', '统一版式'],
              ['keep', '仅导入'],
            ] as const
          ).map(([key, label]) => (
            <button disabled={busy} key={key} aria-pressed={key === mode} onClick={() => change(key)}>
              {label}
            </button>
          ))}
        </div>
        {mode === 'fixed' && (
          <Select
            label="批量选择版式"
            value={fixed}
            options={Object.fromEntries(models.map((m) => [m.id, m.name]))}
            onChange={set}
          />
        )}
        {mode !== 'keep' && (
          <div className="batch-photos">
            <label>
              <input
                type="checkbox"
                checked={addPhotos}
                onChange={(e) => withPhotos(e.target.checked)}
                disabled={busy}
              />
              逐篇配图
            </label>
            <label>
              <input
                type="checkbox"
                checked={prepare}
                onChange={(e) => complete(e.target.checked)}
                disabled={busy}
              />
              补封面与摘要
            </label>
            {needsPictures && draft && !busy && <AutoCollect article={draft} />}
            {(addPhotos || fillMeta) && (
              <label>
                <input
                  type="checkbox"
                  checked={cc0}
                  onChange={(e) => onlyFree(e.target.checked)}
                  disabled={busy}
                />
                仅免署名 CC0
              </label>
            )}
            {fillMeta && (
              <p className={brief.error ? 'error-text' : 'subtle'} role="status">
                {brief.error || (brief.loading ? '正在准备封面与摘要…' : '保留原有封面和摘要。')}
                自动选免署名图，批量封面保存为成图。
              </p>
            )}
            {addPhotos && (
              <p className={illustration?.error ? 'error-text' : 'subtle'} role="status">
                {illustration?.error ??
                  (needsPictures
                    ? illustration
                      ? '本篇新增 ' + preview?.added + ' 张配图。'
                      : '正在匹配本篇…'
                    : '')}
                使用内置图库，每篇最多 4 张，跳过已有图的小节。
              </p>
            )}
          </div>
        )}
        {mode === 'keep' && <p className="subtle">保留备份中的原版式，其他文件按导入后的原始结构新建。</p>}
        {!!items.length && (
          <div className="between">
            <b>
              已选 {count} / {pending.length}
            </b>
            <button
              disabled={busy}
              className="mini-link"
              onClick={() => choose(count === pending.length ? [] : pending)}
            >
              {count === pending.length ? '取消全选' : '全部选择'}
            </button>
          </div>
        )}
        <div className="batch-list">
          {items.map((item, i) => (
            <div key={i} className={'batch-item' + (selected === i ? ' on' : '')}>
              {item.saved ? (
                <CheckCircle2 size={16} />
              ) : (
                <input
                  type="checkbox"
                  disabled={busy || !item.value}
                  aria-label={'选择第' + (i + 1) + '篇'}
                  checked={checked.includes(i)}
                  onChange={() =>
                    choose(checked.includes(i) ? checked.filter((k) => k !== i) : [...checked, i])
                  }
                />
              )}
              <button onClick={() => select(i)}>
                <b>{item.value?.title || item.name}</b>
                <small className={item.error || item.failed ? 'error-text' : ''}>
                  {item.error || item.failed || (item.saved ? '已存入草稿箱' : item.name)}
                </small>
              </button>
            </div>
          ))}
        </div>
      </div>
      <div
        className="version-preview"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) e.preventDefault()
        }}
      >
        {brief.info && <BriefCard value={brief.info} />}
        {preview ? (
          <div
            className="rendered"
            style={{ background: preview.color }}
            dangerouslySetInnerHTML={{ __html: preview.html }}
          />
        ) : (
          <div className="preview-empty">
            <Files size={28} />
            <b>{current ? '文档未能读取' : '在这里预览每一篇'}</b>
            <p>{current?.error || '点击文件名检查版式，取消勾选可跳过该稿。'}</p>
          </div>
        )}
      </div>
    </Modal>
  )
}
