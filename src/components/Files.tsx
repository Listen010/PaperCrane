import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Download,
  FileCode,
  FolderOpen,
  History,
  ImagePlus,
  Link2,
  LoaderCircle,
  Plus,
  QrCode,
  Save,
  Search,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react'
import { Changes } from './Changes'
import { exportCollection } from '../lib/collection'
import { useStudio } from '../studio'
import { store, errorText, browserOnly } from '../lib/store'
import { Empty, IconButton, Modal, Switch } from './ui'
import { SearchBox } from './Library'
import { safeImage, safeLink, imageNode, type Article, type Card, type Version } from '../content/article'
import { findText, replaceText } from '../lib/editor'
import { render } from '../lib/render'
import { articleFromBody, fromText } from '../lib/import'
import { creditMap } from '../inspiration/credits'
import { markdownOf, saveText, backup, filename, download } from '../lib/export'
const stamp = (n: number) =>
  new Date(n).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
export function Drafts() {
  const { session, close, open, create, pick, confirm } = useStudio()
  const [exporting, running] = useState(false),
    [progress, msg] = useState('')
  const [cards, set] = useState<Card[] | null>(null),
    [query, setQuery] = useState(''),
    [error, setError] = useState('')
  const load = async () => {
    try {
      await session.flush()
      set(await store.list())
    } catch (e) {
      setError(errorText(e))
    }
  }
  useEffect(() => {
    void load()
  }, [])
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
    } catch (e) {
      setError(errorText(e))
    }
  }
  const filtered = cards?.filter((c) =>
    (c.title + c.author + c.summary).toLowerCase().includes(query.toLowerCase()),
  )
  const exportAll = async () => {
    if (!filtered?.length || exporting) return
    running(true)
    setError('')
    try {
      await exportCollection(filtered, msg)
      msg('已导出 ' + filtered.length + ' 篇的最新版本')
    } catch (e) {
      setError(errorText(e))
    } finally {
      running(false)
    }
  }
  return (
    <Modal
      title="草稿箱"
      icon={FolderOpen}
      width={690}
      className="drafts-dialog"
      close={close}
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')}>
            {error || progress || (browserOnly ? '保存在当前浏览器，请定期导出备份' : '已保存到自托管服务器')}
          </span>
          <div className="push" />
          <button className="outline-btn" disabled={exporting || !filtered?.length} onClick={exportAll}>
            <Download size={16} />
            {query ? '导出筛选稿件' : '批量备份'}
          </button>
          <button className="outline-btn" onClick={() => open('import')}>
            <Upload size={16} />
            导入
          </button>
          <button className="primary" onClick={() => act(() => create())}>
            <Plus size={17} />
            新建文章
          </button>
        </>
      }
    >
      <SearchBox value={query} onChange={setQuery} placeholder="搜索文章标题、作者和摘要" />
      <div className="drafts-list">
        {!filtered ? (
          <LoaderCircle className="spin" />
        ) : filtered.length === 0 ? (
          <Empty icon={Search} title="未找到匹配的文章" />
        ) : (
          filtered.map((c) => (
            <div className={'draft-row' + (c.id === session.draft.id ? ' here' : '')} key={c.id}>
              <button className="draft-open" onClick={() => act(() => pick(c))}>
                <span style={{ backgroundColor: c.accent }} />
                <div>
                  <b>
                    {c.title || '未命名文章'}
                    {c.id === session.draft.id && <small>编辑中</small>}
                  </b>
                  <p>{c.summary || '暂无正文'}</p>
                  <small>
                    {stamp(c.updated)} · {c.words} 字{c.author ? ' · ' + c.author : ''}
                  </small>
                </div>
              </button>
              <div className="draft-tools">
                <IconButton
                  icon={Copy}
                  label="创建文章副本"
                  onClick={() =>
                    act(async () =>
                      create({ ...(await store.get(c.id)), title: (c.title || '未命名文章') + ' - 副本' }),
                    )
                  }
                />
                <IconButton
                  icon={Download}
                  label="下载备份"
                  onClick={() =>
                    act(async () =>
                      saveText(
                        filename(c.title) + '.papercrane.json',
                        backup(await store.get(c.id)),
                        'application/json',
                      ),
                    )
                  }
                />
                <IconButton
                  icon={Trash2}
                  label="删除文章"
                  title={c.id === session.draft.id ? '请先切换到其他文章' : '删除文章'}
                  disabled={c.id === session.draft.id}
                  onClick={() =>
                    act(async () => {
                      if (
                        await confirm(
                          '删除文章',
                          '将删除「' + (c.title || '未命名文章') + '」及其历史版本，无法撤销。',
                          '删除',
                        )
                      ) {
                        await store.remove(c.id, c.rev)
                        await load()
                      }
                    })
                  }
                />
              </div>
            </div>
          ))
        )}
      </div>
    </Modal>
  )
}
export function Versions() {
  const { session, close, create, apply } = useStudio()
  const [compare, comparing] = useState(false)
  const [list, set] = useState<Version[]>([]),
    [selected, select] = useState<number>()
  const [preview, show] = useState<Article>(),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false)
  async function load(save = false) {
    setLoading(true)
    try {
      await session.flush(save ? '手动保存' : '')
      const next = await store.versions(session.draft.id)
      set(next)
      select(next[0]?.id)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  useEffect(() => {
    let current = true
    if (selected) {
      show(undefined)
      store
        .version(session.draft.id, selected)
        .then((a) => {
          if (current) show(a)
        })
        .catch((e) => setError(errorText(e)))
    }
    return () => {
      current = false
    }
  }, [selected])
  if (compare && preview) {
    const v = list.find((x) => x.id === selected)
    return (
      <Changes
        earlier={preview}
        caption={v ? v.label + ' · ' + stamp(v.created) : '历史版本'}
        back={() => comparing(false)}
      />
    )
  }
  return (
    <Modal
      title="版本历史"
      icon={History}
      width={800}
      className="versions-dialog"
      close={close}
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')}>
            {error || '恢复时将保留当前版本'}
          </span>
          <div className="push" />
          <button className="soft-btn" disabled={!preview || loading} onClick={() => comparing(true)}>
            对比当前稿
          </button>
          <button
            className="outline-btn"
            disabled={!preview}
            onClick={() => preview && create(preview).catch((e) => setError(errorText(e)))}
          >
            另存为新稿
          </button>
          <button
            className="primary"
            disabled={!preview}
            onClick={() => preview && apply(preview, '恢复版本').catch((e) => setError(errorText(e)))}
          >
            恢复此版本
          </button>
        </>
      }
    >
      <div className="version-list">
        <button className="soft-btn wide" onClick={() => load(true)} disabled={loading}>
          <Save size={15} />
          保存当前版本
        </button>
        {list.map((v) => (
          <button key={v.id} aria-pressed={selected === v.id} onClick={() => select(v.id)}>
            <b>{v.label}</b>
            <span>{stamp(v.created)}</span>
            <small>{v.title || '未命名文章'}</small>
          </button>
        ))}
      </div>
      <div className="version-preview">
        {preview ? (
          <div
            className="rendered"
            style={{ background: preview.settings.page }}
            dangerouslySetInnerHTML={{ __html: render(preview, { header: true }) }}
          />
        ) : (
          <Empty icon={Clock3} title={loading ? '正在载入…' : '暂无备份版本'} />
        )}
      </div>
    </Modal>
  )
}
export function Markdown() {
  const { article, editor, apply, create, close } = useStudio()
  const attachments = useRef(new Map<string, string>())
  const [raw, set] = useState(''),
    [before, initial] = useState(''),
    [error, fail] = useState(''),
    [pending, setPending] = useState(true)
  useEffect(() => {
    markdownOf(article, editor.getHTML(), attachments.current)
      .then((v) => {
        set(v)
        initial(v)
      })
      .catch((e) => fail(errorText(e)))
      .finally(() => setPending(false))
  }, [])
  const result = useMemo(() => {
    try {
      const body = fromText(editor.schema, raw, 'markdown', attachments.current)
      const credits = creditMap(article)
      function restore(n: import('../content/article').Node) {
        if (n.type === 'image' && n.attrs && credits.has(n.attrs.src))
          n.attrs.credits = credits.get(n.attrs.src)
        n.content?.forEach(restore)
      }
      restore(body)
      const a = articleFromBody(
        body,
        article.settings,
        body.content?.[0]?.type === 'heading' && body.content[0]?.attrs?.level === 1,
      )
      return {
        value: {
          ...a,
          author: article.author,
          date: article.date,
          cover: article.cover,
          coverCredits: article.coverCredits,
          digest: article.digest,
        },
        error: '',
      }
    } catch (e) {
      return { value: null, error: errorText(e) }
    }
  }, [raw])
  return (
    <Modal
      title="Markdown 编辑"
      icon={FileCode}
      width={924}
      close={close}
      className="markdown-dialog"
      footer={
        <>
          <span className={'foot-status' + (error || result.error ? ' error-text' : '')}>
            {error || result.error || '本地图使用临时引用，勿修改地址。复杂布局可能简化，已启用自动备份。'}
          </span>
          <div className="push" />
          <button
            className="outline-btn"
            disabled={!result.value || pending}
            onClick={() => result.value && create(result.value).catch((e) => fail(errorText(e)))}
          >
            另存为新稿
          </button>
          <button
            className="primary"
            disabled={!result.value || pending || raw === before}
            onClick={() =>
              result.value && apply(result.value, '更新 Markdown').catch((e) => fail(errorText(e)))
            }
          >
            更新文章
          </button>
        </>
      }
    >
      <textarea
        className="textarea"
        aria-label="Markdown 源码"
        value={raw}
        disabled={pending}
        onChange={(e) => set(e.target.value)}
      />
      <div className="version-preview">
        {result.value && (
          <div
            className="rendered"
            dangerouslySetInnerHTML={{ __html: render(result.value, { header: true }) }}
          />
        )}
      </div>
    </Modal>
  )
}
export function Find() {
  const { editor, article, close } = useStudio()
  const { from, to } = editor.state.selection
  const [query, set] = useState(editor.state.doc.textBetween(from, to).slice(0, 100)),
    [replacement, setReplacement] = useState(''),
    [index, move] = useState(0),
    [hint, say] = useState('')
  const matches = useMemo(() => findText(editor, query), [article.body, query])
  const n = Math.min(index, Math.max(matches.length - 1, 0))
  const block = matches[n] ? editor.state.doc.resolve(matches[n].from).parent.textContent : ''
  const at = matches[n] ? editor.state.doc.resolve(matches[n].from).parentOffset : 0
  const jump = () => {
    if (!matches[n]) return
    close()
    editor.chain().focus().setTextSelection(matches[n]).scrollIntoView().run()
  }
  const replace = (all: boolean) => {
    replaceText(editor, query, replacement, all ? undefined : n)
    say('已替换 ' + (all ? matches.length : 1) + ' 处')
    if (all) move(0)
  }
  return (
    <Modal
      title="查找与替换"
      icon={Search}
      close={close}
      footer={
        <>
          <button className="link" disabled={!matches.length} onClick={jump}>
            定位到正文
          </button>
          <div className="push" />
          <button className="outline-btn" disabled={!matches.length} onClick={() => replace(false)}>
            替换
          </button>
          <button className="primary" disabled={!matches.length} onClick={() => replace(true)}>
            全部替换
          </button>
        </>
      }
    >
      <div className="stack">
        <label className="field">
          查找正文
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              move(0)
              set(e.target.value)
              say('')
            }}
          />
        </label>
        <label className="field">
          替换为
          <input
            value={replacement}
            placeholder="留空将删除匹配内容"
            onChange={(e) => setReplacement(e.target.value)}
          />
        </label>
        <div className="between">
          <span>
            {hint ||
              (!query
                ? '输入要查找的内容'
                : matches.length
                  ? n + 1 + ' / ' + matches.length + ' 处'
                  : '没有匹配内容')}
          </span>
          <div>
            <IconButton
              label="上一处"
              icon={ChevronUp}
              disabled={!matches.length}
              onClick={() => move((n + matches.length - 1) % matches.length)}
            />
            <IconButton
              label="下一处"
              icon={ChevronDown}
              disabled={!matches.length}
              onClick={() => move((n + 1) % matches.length)}
            />
          </div>
        </div>
        {matches[n] && (
          <p className="context">
            {block.slice(Math.max(0, at - 46), at)}
            <mark>{query}</mark>
            {block.slice(at + query.length, at + query.length + 46)}
          </p>
        )}
      </div>
    </Modal>
  )
}
export function LinkDialog({ image = false }: { image?: boolean }) {
  const { editor, close, insert } = useStudio()
  const selected = editor.state.selection
  const [url, setUrl] = useState<string>(image ? '' : editor.getAttributes('link').href || '')
  const [label, setLabel] = useState(image ? '' : editor.state.doc.textBetween(selected.from, selected.to))
  const [error, fail] = useState('')
  const ok = image ? safeImage(url.trim()) && url.startsWith('https://') : safeLink(url.trim())
  const commit = () => {
    const href = url.trim()
    if (!ok) return
    if (image) {
      const pic = new Image()
      pic.onload = () => {
        close()
        if (editor.isActive('image'))
          editor.chain().focus().updateAttributes('image', { src: href, alt: label, credits: null }).run()
        else insert([imageNode(href, label)])
      }
      pic.onerror = () => fail('图片加载失败，请检查链接或上传本地文件。')
      pic.referrerPolicy = 'no-referrer'
      pic.src = href
      return
    }
    close()
    if (selected.empty && !editor.isActive('link'))
      editor
        .chain()
        .focus()
        .insertContent({ type: 'text', text: label || href, marks: [{ type: 'link', attrs: { href } }] })
        .run()
    else editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }
  return (
    <Modal
      title={image ? '使用图片链接' : '编辑链接'}
      icon={image ? ImagePlus : Link2}
      width={450}
      close={close}
      footer={
        <>
          {!image && editor.isActive('link') && (
            <button
              className="link"
              onClick={() => {
                close()
                editor.chain().focus().extendMarkRange('link').unsetLink().run()
              }}
            >
              <Unlink size={15} />
              取消链接
            </button>
          )}
          <div className="push" />
          <button className="outline-btn" onClick={close}>
            取消
          </button>
          <button className="primary" disabled={!ok} onClick={commit}>
            确定
          </button>
        </>
      }
    >
      <div className="stack">
        <label className="field">
          链接地址
          <input
            placeholder="https://"
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
            }}
          />
        </label>
        {(image || (selected.empty && !editor.isActive('link'))) && (
          <label className="field">
            {image ? '图片说明' : '显示文字'}
            <input value={label} onChange={(e) => setLabel(e.target.value)} />
          </label>
        )}
        <p className={error ? 'error-text' : 'subtle'}>
          {error ||
            (image
              ? '仅支持公开的 HTTPS 图片。加载时浏览器会访问图片所在网站。'
              : '支持 http、https、mailto 和 tel。请在微信后台检查链接权限。')}
        </p>
      </div>
    </Modal>
  )
}
export function QR() {
  const { insert, close, article } = useStudio()
  const [value, set] = useState(''),
    [src, show] = useState(''),
    [theme, toggle] = useState(false),
    [error, fail] = useState('')
  useEffect(() => {
    let active = true
    fail('')
    show('')
    if (value.trim())
      import('qrcode')
        .then((qr) =>
          qr.default.toDataURL(value.trim(), {
            margin: 4,
            width: 512,
            errorCorrectionLevel: 'M',
            color: { dark: theme ? article.settings.accent : '#111111', light: '#ffffff' },
          }),
        )
        .then((data) => {
          if (active) show(data)
        })
        .catch(() => {
          if (active) fail('内容过长，无法生成二维码')
        })
    return () => {
      active = false
    }
  }, [theme, value])
  return (
    <Modal
      title="生成二维码"
      icon={QrCode}
      width={415}
      close={close}
      footer={
        <>
          <button
            className="outline-btn"
            disabled={!src}
            onClick={async () => download(await (await fetch(src)).blob(), '二维码.png')}
          >
            下载 PNG
          </button>
          <button
            className="primary"
            disabled={!src}
            onClick={() => {
              close()
              insert([imageNode(src, '二维码', 42)])
            }}
          >
            插入正文
          </button>
        </>
      }
    >
      <div className="stack">
        <label className="field">
          网址或文字
          <input
            autoFocus
            value={value}
            placeholder="输入网址或文字"
            onChange={(e) => set(e.target.value)}
            maxLength={1000}
          />
        </label>
        <div className="between">
          跟随主题色
          <Switch label="跟随主题色" checked={theme} onChange={toggle} />
        </div>
        {src ? (
          <img className="qr-preview" src={src} alt="二维码预览" />
        ) : (
          <Empty icon={QrCode} title={error || '在浏览器本地生成'} />
        )}
        <p className="subtle">保存前请测试扫码，尽量选择深色前景。</p>
      </div>
    </Modal>
  )
}
