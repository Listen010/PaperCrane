import { imageUrl } from '../lib/assets'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react'
import {
  Check,
  ChevronDown,
  CloudUpload,
  FileInput,
  FileText,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { applyEdition } from '../lib/editions'
import { allEditions, isOriginal } from '../content/editions'
import { OnlineMatch } from '../inspiration/FindPhotos'
import { useAutoPhotos } from '../inspiration/autoPhotos'
import { AutoPhotoTray } from './AutoPhotoTray'
import { useToday } from '../inspiration/Today'
import { matchIdea, layoutFor, idOf } from '../inspiration/compose'
import { graphicFor } from '../inspiration/illustrate'
import { isGraphic } from '../inspiration/graphic'
import { GraphicImage } from '../inspiration/GraphicImage'
import { related, prepare } from '../inspiration/cover'
import { bundled, getSrc } from '../inspiration/client'
import { Batch } from './Batch'
import festival from '../../examples/城南端午.txt?raw'
import lab from '../../examples/实验室开放日.txt?raw'
import books from '../../examples/旧书交换会.txt?raw'
import { sceneUrl } from '../inspiration/scenes'
import { BriefCard, useBrief } from './Autofill'
import { isCollection } from '../lib/collection'
import { useStudio } from '../studio'
import { Modal, Select, Switch } from './ui'
import {
  standard,
  decorateArticle,
  suggestPictures,
  applyPlan,
  externalPlan,
  localPlan,
  recommend,
  type Picture,
  type Plan,
} from '../lib/auto'
import { nodeText, measure, blank, type Article, type Node } from '../content/article'
import { byTheme, themes, type Layout } from '../content/themes'
import { fromText, articleFromBody, importArticle, importTypes, hasMarkdown } from '../lib/import'
import { render } from '../lib/render'
import { store, errorText, browserOnly } from '../lib/store'
import type { Role } from '../lib/features'
const trials = [
  { title: '城南端午', tag: '节日随笔', art: 'boatRace', raw: festival.trim() },
  { title: '实验室开放日', tag: '科普图文', art: 'robot', raw: lab.trim() },
  { title: '旧书交换会', tag: '填空邀请', art: 'book', raw: books.trim() },
]
const roleNames: Record<Role, string> = {
  heading: '小标题',
  subheading: '次标题',
  body: '正文',
  note: '提示',
  quote: '引用',
}
const opts = {
  headings: '识别小标题',
  emphasis: '突出重点',
  quotes: '识别引用与提示',
  spacing: '优化间距',
  split: '长段智能分段',
}
const nums = { decimal: '01, 02, 03', chinese: '一、二、三', letter: 'A, B, C', none: '关闭' }
type Source = 'current' | 'paste' | 'file' | 'write'

export function AutoDialog({ importMode = false }: { importMode?: boolean }) {
  const { editor, article, close, apply, create, status, library } = useStudio()
  const [source, setSource] = useState<Source>(importMode ? 'paste' : 'current')
  const [files, batch] = useState<File[]>()
  const [rich, keepRich] = useState<Node | null>(null)
  const [quick, prepareAll] = useState(false)
  const [withLead, lead] = useState(false),
    [picture, choosePicture] = useState(''),
    [dividers, separate] = useState(false)
  const [raw, setRaw] = useState(''),
    [file, setFile] = useState<{ a: Article; name: string } | null>(null)
  const [promote, setPromote] = useState(true),
    [syntax, setSyntax] = useState<'auto' | 'plain' | 'md'>('auto')
  const [placeFile, setPlaceFile] = useState(false)
  const [chosen, setChosen] = useState(''),
    [numbers, setNumbers] = useState<Layout['numbering'] | ''>('')
  const [options, setOptions] = useState(standard)
  const [fixedBands, setFixedBands] = useState<boolean>()
  const [activeRow, selectRow] = useState<number>()
  const [manual, setManual] = useState<Record<number, Role>>({})
  const [remote, setRemote] = useState<Plan | null>(null)
  const [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [all, setAll] = useState(false)
  const [preview, setPreview] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    abort = useRef<AbortController | null>(null)
  const [writing, setWriting] = useState(''),
    [task, setTask] = useState('outline'),
    [outline, setOutline] = useState(''),
    [generated, setGenerated] = useState('')
  const previewRef = useRef<HTMLDivElement>(null)
  const [deferred, setDeferred] = useState(raw)
  useEffect(() => {
    const t = setTimeout(() => setDeferred(raw), 100)
    return () => clearTimeout(t)
  }, [raw])
  useEffect(() => () => abort.current?.abort(), [])
  const sourceArticle = useMemo(() => {
    if (source === 'current') return { value: article }
    if (source === 'file') return { value: file?.a ?? blank() }
    const text = source === 'write' ? generated : deferred
    try {
      if (rich && source === 'paste') return { value: articleFromBody(rich, article.settings, promote) }
      const md = source === 'write' || syntax === 'md' || (syntax === 'auto' && hasMarkdown(text))
      return {
        value: articleFromBody(
          fromText(editor.schema, text, md ? 'markdown' : 'text'),
          article.settings,
          source === 'write' || promote,
        ),
      }
    } catch (e) {
      return { value: blank(), parseError: errorText(e) }
    }
  }, [article, source, file, generated, deferred, promote, syntax, editor, rich])
  const a = sourceArticle.value
  const local = useMemo(() => localPlan(a), [a])
  const plan = remote ?? local
  const rated = useMemo(() => recommend(a), [a])
  const custom = useMemo(
    () =>
      allEditions(library).map((t) => ({
        edition: t.edition,
        id: t.id,
        art: t.cover,
        name: t.name,
        settings: t.settings,
      })),
    [library],
  )
  const { date, events, trends } = useToday()
  const matched = useMemo(() => matchIdea(a, events, trends, date), [a, events, trends, date])
  const suggestion = useMemo(() => {
    if (!matched) return undefined
    const pic = graphicFor(matched, date, 0) ?? related(matched, bundled, date)[0]
    return {
      id: '@daily-' + idOf(matched),
      art: pic && !isGraphic(pic) ? getSrc(pic) : byTheme(matched.theme).art,
      name: matched.name + ' · ' + matched.tag,
      settings: layoutFor(matched, date, 0, 0),
      pic,
    }
  }, [matched, date])
  const preferred = source === 'current' ? undefined : custom.find((t) => t.id === library.defaultId)
  const candidates = [
    ...new Set([
      preferred?.id ?? (remote ? plan.theme : suggestion?.id) ?? plan.theme,
      ...(suggestion ? [suggestion.id] : []),
      plan.theme,
      ...rated,
      ...custom.map((t) => t.id),
      ...themes.map((t) => t.id),
    ]),
  ].map((id) => (suggestion?.id === id ? suggestion : (custom.find((t) => t.id === id) ?? byTheme(id))))
  const selected =
    chosen === '@current'
      ? { id: '@current', settings: a.settings }
      : (candidates.find((t) => t.id === chosen) ?? candidates[0])
  const effective = useMemo(
    () => ({ ...selected.settings, numbering: numbers || selected.settings.numbering }),
    [numbers, selected.settings],
  )
  const planned = useMemo(
    () =>
      plan.blocks.map((d) => ({ ...d, role: manual[d.index] ?? d.role, manual: manual[d.index] != null })),
    [plan.blocks, manual],
  )
  const sourceStats = useMemo(() => measure(a.body), [a])
  const [timely, setTimely] = useState<Picture & { forId: string }>()
  const wantsDaily = withLead && !sourceStats.images && !!matched && selected.id === suggestion?.id
  useEffect(() => {
    if (!wantsDaily || !suggestion || !matched) return
    let live = true
    const take = (draft: Article) => {
      if (live && draft.cover)
        setTimely({
          forId: suggestion.id,
          name: suggestion.name,
          src: draft.cover,
          credits: draft.coverCredits,
        })
    }
    prepare(matched, date, 0, 0, suggestion.pic)
      .then(take)
      .catch(() => {
        if (live) setTimely({ forId: suggestion.id, name: suggestion.name, src: byTheme(matched.theme).art })
      })
    return () => {
      live = false
    }
  }, [wantsDaily, suggestion, matched, date])
  const waitingForCover = wantsDaily && timely?.forId !== selected.id
  const basePictures = useMemo(
    () =>
      sourceStats.images
        ? []
        : suggestPictures(
            a,
            [...library.uploads, ...library.packs.flatMap((p) => p.current.images)],
            selected.settings.theme,
            rated,
          ),
    [a, sourceStats, library, selected.settings.theme, rated],
  )
  const pictures =
    wantsDaily && timely?.forId === selected.id
      ? [timely, ...basePictures.filter((p) => p.src !== timely.src)].slice(0, 4)
      : basePictures
  const photo = withLead ? (pictures.find((x) => x.src === picture) ?? pictures[0]) : undefined
  const original = useMemo(
    () => applyPlan(a, { theme: selected.id, blocks: planned }, options, effective),
    [a, selected.id, planned, options, effective],
  )
  const multiple =
    original.article.body.content!.filter((n) => n.type === 'heading' && n.attrs?.level === 2).length >= 2
  const decorated = useMemo(
    () => decorateArticle(original.article, photo, dividers && multiple),
    [original.article, photo, dividers, multiple],
  )
  const inline = useAutoPhotos(decorated, quick, a)
  const brief = useBrief(decorated, quick && !!(sourceStats.words || sourceStats.images), inline.cc0)
  const edition = custom.find((t) => t.id === selected.id)?.edition
  const bands = fixedBands ?? !isOriginal(selected.id)
  // Feed the chosen summary to a fixed {{摘要}} band as well as the
  // message card. Existing images and preview row identities stay intact.
  const prepared = useMemo(
    () => (brief.info ? { ...brief.info.article, body: inline.article.body } : inline.article),
    [brief.info, inline.article],
  )
  const result = useMemo(
    () =>
      edition ? applyEdition(prepared, prepared.settings, edition, { header: bands, footer: bands }) : null,
    [prepared, edition, bands],
  )
  const proposal = { ...original, article: result?.article ?? prepared }
  const review = useMemo(() => {
    const article = proposal.article
    const links = new Map<Node, number>()
    const rows = new Set<number>()
    const content = article.body.content ?? []
    const before = result?.middle ?? content
    for (const [i, item] of before.entries()) {
      const idx = original.origins.get(item)
      const now = content[i + (result?.head ?? 0)]
      if (idx == null || !now || now.attrs?.pcBand || nodeText(item) !== nodeText(now)) continue
      links.set(now, idx)
      rows.add(idx)
    }
    return { html: render(article, { header: true, editable: links }), rows: [...rows] }
  }, [proposal.article, original, result])
  const current =
    activeRow == null
      ? undefined
      : planned.find((b) => b.index === activeRow && review.rows.includes(activeRow))
  const shownRole =
    current &&
    !current.manual &&
    ((!options.headings && ['heading', 'subheading'].includes(current.role)) ||
      (!options.quotes && ['quote', 'note'].includes(current.role)))
      ? 'body'
      : current?.role
  const navigate = (step: number) => {
    if (!review.rows.length) return
    const idx = current ? review.rows.indexOf(current.index) + step : 0
    selectRow(review.rows[(idx + review.rows.length) % review.rows.length])
  }
  const changeRole = (index: number, role?: Role) => {
    const next = { ...manual }
    if (role) next[index] = role
    else delete next[index]
    setManual(next)
  }
  useEffect(() => selectRow(undefined), [a])
  useLayoutEffect(() => {
    const pane = previewRef.current
    if (!pane || activeRow == null) return
    const selected = [...pane.querySelectorAll<HTMLElement>('[data-pc-row="' + activeRow + '"]')]
    selected.forEach((el) => el.classList.add('auto-selected'))
    const rect = pane.getBoundingClientRect()
    const visible = selected.some((el) => {
      const r = el.getBoundingClientRect()
      return r.bottom >= rect.top + 10 && r.top <= rect.bottom - 12
    })
    if (!visible && selected[0])
      pane.scrollTop += selected[0].getBoundingClientRect().top - rect.top - rect.height * 0.3
    return () => selected.forEach((el) => el.classList.remove('auto-selected'))
  }, [activeRow, review, preview])
  const stats = measure(proposal.article.body)
  const ready = !!sourceStats.words || !!sourceStats.images
  const hasLong = !!a.body.content?.some((n) => n.type === 'paragraph' && nodeText(n).length >= 185)
  const loading =
    (source === 'paste' && !rich && deferred !== raw) || waitingForCover || inline.loading || brief.loading
  const perform = async (name: string, fn: () => Promise<unknown>) => {
    setError('')
    setBusy(name)
    try {
      await fn()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(errorText(e))
    } finally {
      setBusy('')
    }
  }
  const reset = () => {
    setChosen('')
    setFixedBands(undefined)
    choosePicture('')
    setNumbers('')
    setRemote(null)
    setManual({})
    setError('')
    setPreview(false)
    previewRef.current?.scrollTo(0, 0)
  }
  const paste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const field = e.currentTarget
    if (syntax !== 'auto' || field.selectionStart !== 0 || field.selectionEnd !== raw.length) return
    const html = e.clipboardData.getData('text/html')
    if (!/<(?:strong|b|em|blockquote|img|h[1-6]|table|li|pre|hr|a)\b/i.test(html)) return
    const plain = e.clipboardData.getData('text/plain')
    try {
      if (new Blob([html]).size > 24 * 1024 * 1024) throw Error('粘贴内容超过 24 MB，请分篇导入')
      const parsed = fromText(editor.schema, html, 'html')
      const stats = measure(parsed)
      if (!stats.images && !stats.words) return
      e.preventDefault()
      reset()
      keepRich(parsed)
      setRaw(plain || nodeText(parsed))
    } catch (err) {
      e.preventDefault()
      if (plain) setRaw(plain)
      setError(errorText(err) + (plain ? '，已改用纯文字' : ''))
    }
  }
  const pick = (file: File) =>
    perform('正在读取文件', async () => {
      const a = await importArticle(editor.schema, file, article.settings)
      reset()
      setFile({ a, name: file.name })
      setSource('file')
    })
  const save = (styled: boolean) =>
    perform('正在保存', async () => {
      const value = styled ? proposal.article : a
      const design = styled ? brief.info?.design : undefined
      if (source === 'current') await apply(value, '智能排版', design)
      else await create(value, design)
    })
  const askAI = async (type: string, content: string) => {
    const ac = new AbortController()
    abort.current = ac
    return store.ai<string>(type, content, ac.signal)
  }
  const analyze = () =>
    perform('模型正在分析段落', async () => {
      const input = JSON.stringify({
        title: a.title,
        themes: themes.map((t) => ({ id: t.id, style: t.name + ' ' + t.tags })),
        paragraphs: local.blocks.map((b) => ({ index: b.index, text: nodeText(a.body.content![b.index]) })),
      })
      const output = await askAI('layout', input)
      reset()
      setRemote(externalPlan(a, output))
    })
  const generate = (kind: string) =>
    perform(kind === 'outline' ? '正在整理提纲' : '正在生成文稿', async () => {
      const output = await askAI(
        kind,
        kind === 'outline'
          ? writing
          : kind === 'compose'
            ? outline
            : article.title + '\n' + nodeText(article.body),
      )
      reset()
      if (kind === 'outline') setOutline(output)
      else setGenerated(output)
    })
  const showConfig = () => (
    <div className="config-hint">
      <h3>连接你自己的写作模型</h3>
      <p>
        {browserOnly
          ? '浏览器版可直接用内置排版。写作和润色需要在自托管版本配置模型。'
          : '内置排版无需密钥。若需要生成内容，可在项目的 .env 中填入兼容 Chat Completions 的模型地址和名称，再重启服务。'}
      </p>
      <pre>AI_BASE_URL=http://127.0.0.1:11434/v1{'\n'}AI_MODEL=qwen3:4b</pre>
      <p>示例使用本地 Ollama，需要先安装并运行对应模型。远程服务可设置 AI_API_KEY，费用由所选服务商决定。</p>
      <button
        className="soft-btn"
        onClick={() => {
          reset()
          setSource('paste')
        }}
      >
        使用已有文稿
      </button>
    </div>
  )
  const acceptFiles = (list: FileList) => {
    const input = Array.from(list)
    if (input.length > 1 || input.some(isCollection)) batch(input)
    else if (input.length) void pick(input[0])
  }
  if (files) return <Batch files={files} />
  const title = importMode ? '导入文章' : 'AI 排版'
  const err = sourceArticle.parseError || error || brief.error
  return (
    <Modal
      width={952}
      title={title}
      icon={importMode ? FileInput : Sparkles}
      className={'auto-dialog ' + (preview ? 'mobile-preview' : '')}
      close={close}
      footer={
        <>
          <span className={'foot-status' + (err ? ' error-text' : '')}>
            {err ||
              busy ||
              (ready ? (
                <>
                  <ShieldCheck size={16} />
                  {source === 'current' ? '保留原文，应用前自动备份' : '新建稿件，保留当前文章'}
                </>
              ) : (
                ''
              ))}
          </span>
          <div className="push" />
          {busy && abort.current && (
            <button className="outline-btn" onClick={() => abort.current?.abort()}>
              停止
            </button>
          )}
          <button
            className="outline-btn mobile-switch"
            disabled={!ready}
            onClick={() => setPreview(!preview)}
          >
            {preview ? '返回设置' : '看效果'}
          </button>
          {source !== 'current' && (
            <button
              className="outline-btn"
              disabled={!ready || !!busy || loading}
              onClick={() => save(false)}
            >
              仅导入
            </button>
          )}
          <button
            className="primary"
            disabled={!ready || !!busy || loading || !!brief.error}
            onClick={() => save(true)}
          >
            {busy ? <LoaderCircle size={16} className="spin" /> : <WandSparkles size={16} />}
            {source === 'current' ? '应用排版' : '排版并新建'}
          </button>
        </>
      }
    >
      <div className="auto-left">
        <div className="source-tabs">
          {(
            [
              ['current', '当前文章'],
              ['paste', '粘贴文稿'],
              ['file', '导入文件'],
              ['write', 'AI 写作'],
            ] as const
          ).map(([id, label]) => (
            <button
              disabled={!!busy}
              key={id}
              aria-pressed={source === id}
              onClick={() => {
                reset()
                setSource(id)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="auto-options">
          {source === 'current' && (
            <div className="source-summary">
              <FileText size={20} />
              <div>
                <b>{article.title || '未命名文章'}</b>
                <p>
                  {sourceStats.words} 字，保留文字和 {sourceStats.images} 张配图
                </p>
              </div>
            </div>
          )}
          {source === 'paste' && (
            <>
              {rich ? (
                <div className="rich-paste stack">
                  <b>已识别剪贴板图文</b>
                  <p className="subtle">
                    {sourceStats.words} 字 · {sourceStats.images} 张图片，保留标题、列表和表格等结构。
                    {sourceStats.external > 0 && '外链图片会访问原站。'}
                  </p>
                  <div className="between">
                    <button
                      className="mini-link"
                      onClick={() => {
                        keepRich(null)
                        setSyntax('plain')
                        reset()
                      }}
                    >
                      改用纯文字
                    </button>
                    <button
                      className="mini-link"
                      onClick={() => {
                        keepRich(null)
                        setRaw('')
                        reset()
                      }}
                    >
                      重新粘贴
                    </button>
                  </div>
                </div>
              ) : (
                <textarea
                  onPaste={paste}
                  className="textarea paste-area"
                  aria-label="粘贴文稿"
                  placeholder={'粘贴整篇文章，包括标题和正文…\n\n这里支持普通文字和 Markdown。'}
                  autoFocus
                  value={raw}
                  onChange={(e) => {
                    setRaw(e.target.value)
                    setManual({})
                    setRemote(null)
                    setError('')
                  }}
                />
              )}
              <div className="between">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={promote}
                    onChange={(e) => {
                      setPromote(e.target.checked)
                      setManual({})
                      setRemote(null)
                    }}
                  />
                  首行作为标题
                </label>
                {!rich && (
                  <Select
                    label="导入格式"
                    options={{ auto: '自动识别', plain: '纯文本', md: 'Markdown' }}
                    value={syntax}
                    onChange={(v) => {
                      setSyntax(v)
                      setRemote(null)
                      setManual({})
                    }}
                  />
                )}
              </div>
            </>
          )}
          {((source === 'paste' && !raw && !rich) || source === 'file') && (
            <>
              <div
                className={'file-zone' + (placeFile ? ' hover' : '')}
                onDragOver={(e) => {
                  e.preventDefault()
                  setPlaceFile(true)
                }}
                onDragLeave={() => setPlaceFile(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setPlaceFile(false)
                  acceptFiles(e.dataTransfer.files)
                }}
              >
                <button disabled={!!busy} onClick={() => input.current?.click()}>
                  <CloudUpload size={27} />
                  <b>{file && source === 'file' ? file.name : '选择文件或拖到这里，可多选'}</b>
                  <small>
                    {file && source === 'file'
                      ? '重新选择文件'
                      : 'Word (.docx)、Markdown、TXT、HTML、纸鹤 JSON'}
                  </small>
                </button>
                <input
                  hidden
                  ref={input}
                  type="file"
                  multiple
                  accept={importTypes + ',.pcdrafts'}
                  onChange={(e) => {
                    if (e.target.files) acceptFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </div>
            </>
          )}
          {source === 'paste' && !rich && !raw && (
            <div className="quick-trials">
              <h3>用样稿试排</h3>
              <p>点选后预览配图、封面与摘要，确认前不会新建文章。</p>
              <div>
                {trials.map((t) => (
                  <button
                    key={t.art}
                    aria-label={'试排' + t.title}
                    disabled={!!busy}
                    onClick={() => {
                      reset()
                      setRaw(t.raw)
                      setSyntax('auto')
                      setPromote(true)
                      lead(false)
                      prepareAll(true)
                      inline.reset()
                      brief.reset()
                    }}
                  >
                    <img alt="" src={sceneUrl(t.art)} />
                    <b>{t.title}</b>
                    <small>{t.tag}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
          {source === 'paste' && !rich && trials.some((t) => t.raw === raw) && (
            <button
              className="mini-link reset-trial"
              onClick={() => {
                setRaw('')
                setDeferred('')
                prepareAll(false)
                reset()
              }}
            >
              清空样稿，换成我的文章
            </button>
          )}
          {source === 'write' &&
            (!status.model ? (
              showConfig()
            ) : (
              <div className="writer">
                <label className="field">
                  创作方式
                  <Select
                    label="创作方式"
                    value={task}
                    options={{
                      outline: '从选题生成提纲与全文',
                      polish: '润色当前文章',
                      shorten: '精简当前文章',
                    }}
                    onChange={(v) => {
                      setTask(v)
                      setOutline('')
                      setGenerated('')
                      reset()
                    }}
                  />
                </label>
                {task === 'outline' && !outline && (
                  <textarea
                    className="textarea"
                    aria-label="写作要求"
                    placeholder="介绍选题、读者、要点和期望的长度…"
                    value={writing}
                    onChange={(e) => setWriting(e.target.value)}
                  />
                )}
                {outline && !generated && (
                  <label className="field">
                    确认并编辑提纲
                    <textarea
                      className="textarea"
                      value={outline}
                      onChange={(e) => setOutline(e.target.value)}
                    />
                  </label>
                )}
                {generated && (
                  <label className="field">
                    修改生成结果
                    <textarea
                      className="textarea"
                      value={generated}
                      onChange={(e) => {
                        setGenerated(e.target.value)
                        setRemote(null)
                        setManual({})
                      }}
                    />
                  </label>
                )}
                <p className="subtle">
                  生成时将{task === 'outline' ? '你的选题或提纲' : '当前标题和正文'}发送到 {status.model}
                  。请核实生成的事实与数字。
                </p>
                <div className="between">
                  {(outline || generated) && (
                    <button
                      className="link"
                      onClick={() => {
                        if (generated) setGenerated('')
                        else setOutline('')
                      }}
                    >
                      上一步
                    </button>
                  )}
                  <button
                    className="soft-btn"
                    disabled={!!busy || (task === 'outline' && !writing.trim())}
                    onClick={() => generate(task === 'outline' && outline ? 'compose' : task)}
                  >
                    <Sparkles size={15} />
                    {generated
                      ? '重新生成'
                      : task === 'outline'
                        ? outline
                          ? '生成全文'
                          : '生成提纲'
                        : '开始处理'}
                  </button>
                </div>
              </div>
            ))}
          {ready && (
            <>
              <div className="auto-brief">
                <label>
                  <WandSparkles size={15} />
                  <b>一键备稿</b>
                  <small>{quick && !inline.enabled ? '补齐封面与摘要' : '按段配图，补齐封面与摘要'}</small>
                  <div className="push" />
                  <Switch
                    label="一键备稿"
                    checked={quick}
                    onChange={(v) => {
                      prepareAll(v)
                      inline.reset()
                      brief.reset()
                    }}
                  />
                </label>
                {quick &&
                  (brief.info ? (
                    <BriefCard
                      value={brief.info}
                      swap={brief.swap}
                      choose={brief.choose}
                      layer={brief.layer}
                    />
                  ) : (
                    <p role="status">{brief.error || '正在准备发稿材料…'}</p>
                  ))}
                {quick && (
                  <p>
                    {inline.enabled
                      ? inline.loading
                        ? '正在匹配正文图。'
                        : '新增 ' + inline.picks.length + ' 张正文图。'
                      : ''}
                    {inline.picks.length > 0 ? '点预览图可换图。' : ''}只自动选
                    {inline.cc0 ? ' CC0' : '免署名'}图，保留已有封面和摘要。
                    {brief.info?.design ? '保存后可在「制作封面」里继续调整。' : ''}
                  </p>
                )}
              </div>
              <div className="between form-heading">
                <h3>匹配版式</h3>
                <div className="push" />
                <button
                  type="button"
                  style={{ marginRight: 13 }}
                  className="mini-link"
                  aria-pressed={chosen === '@current'}
                  onClick={() => {
                    setChosen(chosen === '@current' ? '' : '@current')
                    setNumbers('')
                  }}
                >
                  {chosen === '@current' && <Check size={13} />}
                  {source === 'file' ? '保留原版式' : '沿用当前版式'}
                </button>
                <button className="mini-link" onClick={() => setAll(!all)}>
                  {all ? '收起' : '全部模板'}
                  <ChevronDown size={14} />
                </button>
              </div>
              <div className="theme-picker">
                {candidates.slice(0, all ? undefined : 4).map((item, i) => (
                  <button
                    key={item.id}
                    aria-label={'选择' + item.name}
                    aria-pressed={selected.id === item.id}
                    onClick={() => {
                      setChosen(item.id)
                      setFixedBands(undefined)
                      setNumbers('')
                    }}
                  >
                    {item.id === suggestion?.id && isGraphic(suggestion.pic) ? (
                      <GraphicImage item={suggestion.pic} fallback={item.art} />
                    ) : (
                      <img src={imageUrl(item.art)} alt="" />
                    )}
                    <span>{item.name}</span>
                    {i !== 0 && 'edition' in item && !!item.edition && <small>样刊</small>}
                    {i === 0 && <small>{preferred ? '默认' : '推荐'}</small>}
                    {selected.id === item.id && (
                      <i>
                        <Check size={12} />
                      </i>
                    )}
                  </button>
                ))}
              </div>
              {edition && (
                <div className="option-note">
                  <div>
                    <b>按样刊套用 {result?.count ?? 0} 处样式</b>
                    <p>
                      {result?.alerts.join('，') ||
                        (edition.header?.length || edition.footer?.length
                          ? '可带入样刊的固定头尾。'
                          : '标题、正文等按选定样式排版。')}
                    </p>
                  </div>
                  {!!(edition.header?.length || edition.footer?.length) && (
                    <Switch label="带入样刊头尾" checked={bands} onChange={setFixedBands} />
                  )}
                </div>
              )}
              {selected.id === suggestion?.id && matched && (
                <div className="auto-daily-hint">
                  <Sparkles size={14} /> 已匹配「{matched.name}」{matched.tag}版式
                  {!sourceStats.images &&
                    (!withLead ? '，可开启匹配题图' : waitingForCover ? '，正在生成题图…' : '')}
                </div>
              )}
              <div className="between form-heading">
                <h3>排版选项</h3>
                <span className="engine">
                  <ShieldCheck size={14} />
                  {remote ? '大模型辅助' : '本地模型 · 不外发'}
                </span>
              </div>
              <div className="ai-options-grid">
                {(Object.keys(opts) as (keyof typeof opts)[])
                  .filter((key) => key !== 'split' || hasLong)
                  .map((key) => (
                    <label key={key}>
                      {opts[key]}
                      <Switch
                        label={opts[key]}
                        checked={options[key]}
                        onChange={(v) => setOptions({ ...options, [key]: v })}
                      />
                    </label>
                  ))}
                {!sourceStats.images && (
                  <label>
                    匹配题图
                    <Switch label="匹配题图" checked={withLead} onChange={lead} />
                  </label>
                )}
                <label>
                  按段配图
                  <Switch label="按段配图" checked={inline.enabled} onChange={inline.toggle} />
                </label>
                {multiple && (
                  <label>
                    章节分割线
                    <Switch label="章节分割线" checked={dividers} onChange={separate} />
                  </label>
                )}
              </div>
              {inline.enabled && (
                <div className="auto-photo-note">
                  <div>
                    <span role="status">
                      {inline.loading
                        ? '正在准备配图…'
                        : inline.picks.length
                          ? '已匹配 ' + inline.picks.length + ' 张正文图'
                          : inline.missed
                            ? '配图暂不可用'
                            : inline.count
                              ? '已跳过全部配图'
                              : '没有足够相关的空白段落'}
                    </span>
                    <label>
                      <input
                        type="checkbox"
                        checked={inline.cc0}
                        onChange={(e) => inline.simple(e.target.checked)}
                      />
                      仅 CC0
                    </label>
                  </div>
                  <OnlineMatch article={decorated} compact />
                  <AutoPhotoTray
                    inline={inline}
                    pane={previewRef}
                    preview={review.html}
                    reveal={() => setPreview(false)}
                  />
                  <p>
                    {inline.missed ? '部分图片未能载入，已跳过。' : ''}
                    {quick
                      ? '备稿时跳过已有图片的小节。本次调整不更改常用配图开关。'
                      : '跳过已有图片的小节，记住本次设置。'}
                    {inline.count ? '点预览里的图可更换或跳过。' : '可在「按文配图」中手动挑选。'}
                  </p>
                </div>
              )}
              {photo && (
                <div className="picture-recommendation">
                  <div className="cover-strip">
                    {pictures.map((item, i) => (
                      <button
                        aria-label={'使用题图' + item.name}
                        key={i}
                        title={item.name}
                        aria-pressed={photo.src === item.src}
                        onClick={() => choosePicture(item.src)}
                      >
                        <img src={imageUrl(item.src)} alt="" />
                        {photo.src === item.src && (
                          <i>
                            <Check size={12} />
                          </i>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="subtle">
                    插入「{photo.name}」为正文首图{a.cover ? '，保留原封面' : '和文章封面'}。
                  </div>
                </div>
              )}
              <div className="between seq">
                <span>章节序号</span>
                <Select<keyof typeof nums>
                  label="自动排版序号"
                  value={effective.numbering}
                  options={nums}
                  onChange={setNumbers}
                />
              </div>
              {!!planned.length && (
                <details className="role-list">
                  <summary>
                    逐段调整识别结果 <small>{planned.length}</small>
                  </summary>
                  {planned.map((b) => (
                    <div className="between" key={b.index}>
                      <span title={nodeText(a.body.content![b.index])}>
                        {nodeText(a.body.content![b.index])}
                      </span>
                      <Select
                        label={'第' + (b.index + 1) + '段角色'}
                        options={roleNames}
                        value={b.role}
                        onChange={(role) => {
                          changeRole(b.index, role)
                          selectRow(b.index)
                        }}
                      />
                    </div>
                  ))}
                </details>
              )}
              {!!status.model && !!local.blocks.length && (
                <div className="remote-option">
                  <p className="subtle">可选操作会将标题和待判定的文字发给管理员配置的 {status.model}。</p>
                  <button
                    className="link"
                    disabled={!!busy}
                    onClick={() => (remote ? setRemote(null) : void analyze())}
                  >
                    {remote ? '切回本地模型' : '请大模型辅助判断'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <div className="auto-right">
        <div className="between render-label">
          <b>实时预览</b>
          {ready && (
            <span>
              {stats.headings} 个标题 · {stats.words} 字
              {proposal.splits ? ' · 新增 ' + proposal.splits + ' 段' : ''}
            </span>
          )}
        </div>
        <div
          className="auto-preview"
          ref={previewRef}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) e.preventDefault()
            if (window.getSelection()?.toString().trim()) return
            const el = (e.target as HTMLElement).closest<HTMLElement>('[data-pc-row]')
            selectRow(el ? Number(el.dataset.pcRow) : undefined)
          }}
        >
          {ready ? (
            <div
              className="rendered"
              style={{ background: proposal.article.settings.page }}
              dangerouslySetInnerHTML={{ __html: review.html }}
            />
          ) : (
            <div className="preview-empty">
              <FileText size={36} />
              <b>排版效果将显示在这里</b>
              <p>添加文稿后，自动识别章节并匹配版式。</p>
            </div>
          )}
        </div>
        {ready && !!review.rows.length && (
          <div className="resolve-role">
            {current ? (
              <>
                <div>
                  <span className="row-label" aria-live="polite">
                    第 {current.index + 1} 段{current.manual ? ' · 已调整' : ''}
                  </span>
                  <div className="push" />
                  {current.manual && <button onClick={() => changeRole(current.index)}>恢复识别</button>}
                  <button onClick={() => navigate(-1)} aria-label="预览上一段">
                    上段
                  </button>
                  <button onClick={() => navigate(1)} aria-label="预览下一段">
                    下段
                  </button>
                  <button onClick={() => selectRow(undefined)}>完成</button>
                </div>
                <div role="group" aria-label="调整预览段落样式">
                  {(Object.keys(roleNames) as Role[]).map((role) => (
                    <button
                      key={role}
                      aria-pressed={shownRole === role}
                      onClick={() => changeRole(current.index, role)}
                    >
                      {roleNames[role]}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div>
                <span>点预览中的文字，直接改段落样式</span>
                <div className="push" />
                <button onClick={() => navigate(1)}>逐段查看</button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
