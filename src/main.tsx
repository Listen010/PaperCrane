import { assetUrl } from './lib/assets'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { useEditor } from '@tiptap/react'
import { CircleAlert, CheckCircle2, LoaderCircle, LockKeyhole, X } from 'lucide-react'
import {
  asDraft,
  uid,
  blank,
  fromDocument,
  measure,
  nodeText,
  toDocument,
  type Article,
  type Draft,
  type Node,
} from './content/article'
import { creditMap } from './inspiration/credits'
import { DraftSession, store, errorText, type Status, type SaveState } from './lib/store'
import { applyEdition } from './lib/editions'
import { loadLibrary, emptyLibrary, persist, type Library } from './lib/packs'
import { extensions, putBlocks, setArticle, updateMeta } from './lib/editor'
import { cleanPaste, imageFile, fromText, hasMarkdown, importArticle } from './lib/import'
import { copyRich, copyText, saveBundle, backup, saveText, filename } from './lib/export'
import { StudioContext, type Studio, type ModalName, type Panel, type Notice } from './studio'
import { IconButton, Modal } from './components/ui'
import { LibraryPanel, Rail } from './components/Library'
import { Canvas, Header } from './components/Canvas'
import { Inspector } from './components/Inspector'
const Dialogs = lazy(() => import('./components/Dialogs').then((m) => ({ default: m.Dialogs })))
import { AutoCollect } from './inspiration/FindPhotos'
import { TodayProvider } from './inspiration/Today'
import './ui.css'
import './editor.css'
import './dialogs.css'

function Start() {
  const [edition, newEdition] = useState(0)
  const [state, setState] = useState<Status | null>(null),
    [draft, setDraft] = useState<Draft | null>(null)
  const [password, setPassword] = useState(''),
    [message, setMessage] = useState(''),
    [loading, setLoading] = useState(true)
  async function boot(login = false) {
    setMessage('')
    setLoading(true)
    try {
      if (login) {
        await store.login(password)
        setPassword('')
      }
      const status = await store.status()
      setState(status)
      if (!status.locked) setDraft(await store.initial())
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void boot()
  }, [])
  if (state && draft)
    return (
      <TodayProvider
        kylin={!!state.kylin}
        editorial={!!state.editorial}
        enabled={!!state.inspiration}
        savedPhotos={!!state.photos}
        webPhotos={!!state.webPhotos}
        chinaOnly={!!state.chinaOnly}
      >
        <Workspace
          key={edition}
          initial={draft}
          status={state}
          navigate={(value) => {
            setDraft(value)
            newEdition((i) => i + 1)
          }}
        />
      </TodayProvider>
    )
  return (
    <div className="boot">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void boot(!!state?.locked)
        }}
      >
        <img src={assetUrl('/crane.svg')} alt="" />
        <h1>纸鹤排版</h1>
        {loading ? (
          <LoaderCircle className="spin" />
        ) : (
          state?.locked && (
            <label className="field">
              工作区密码
              <input
                autoFocus
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )
        )}
        {message && <p className="error-text">{message}</p>}
        {!loading && (
          <button className="primary wide">
            {state?.locked ? (
              <>
                <LockKeyhole size={16} />
                进入编辑器
              </>
            ) : (
              '重新连接'
            )}
          </button>
        )}
      </form>
    </div>
  )
}
type ConfirmData = { title: string; message: ReactNode; label: string; answer: (v: boolean) => void }
function Workspace({
  initial,
  status,
  navigate,
}: {
  initial: Draft
  status: Status
  navigate: (draft: Draft) => void
}) {
  const [session] = useState(() => new DraftSession(initial))
  const [article, setValue] = useState<Article>(() => fromDocument(toDocument(initial)))
  const [saving, setSaving] = useState<SaveState>('clean')
  const [panel, setPanel] = useState<Panel>(() => (innerWidth < 940 ? null : 'themes'))
  const [inspector, setInspector] = useState(() => innerWidth >= 1150)
  const [part, setPart] = useState(false),
    [focus, setFocus] = useState(false)
  const [modal, open] = useState<ModalName>(null)
  const [library, setLibrary] = useState<Library>(emptyLibrary)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirming, ask] = useState<ConfirmData | null>(null)
  const [busy, setBusy] = useState(0)
  const [switching, setSwitching] = useState(false),
    [expired, setExpired] = useState(false)
  const inTransition = useRef(false)
  const [, refresh] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null),
    replaceImage = useRef(false)
  const libraryRef = useRef(library)
  const fileHandler = useRef<(files: File[], replace?: boolean) => void>(() => {})
  const notify = useCallback(
    (text: string, action?: string, run?: () => void) => setNotice({ text, action, run }),
    [],
  )
  const error = useCallback((e: unknown) => {
    setNotice({ text: errorText(e), error: true })
  }, [])
  const confirm: Studio['confirm'] = (title, message, label = '确定') =>
    new Promise((answer) => ask({ title, message, label, answer }))
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.error ? 7000 : notice.action ? 5400 : 2500)
    return () => clearTimeout(timer)
  }, [notice])
  const perform = useCallback<Studio['perform']>(
    (op, success) => {
      setBusy((v) => v + 1)
      void Promise.resolve()
        .then(op)
        .then(() => {
          if (success) notify(success)
        })
        .catch(error)
        .finally(() => setBusy((v) => v - 1))
    },
    [notify, error],
  )
  const saveLibrary = useCallback(async (patch: Partial<Library>) => {
    const next = { ...libraryRef.current, ...patch }
    await persist(next)
    libraryRef.current = next
    setLibrary(next)
  }, [])
  useEffect(() => {
    localStorage.setItem('pc:last', initial.id)
    loadLibrary()
      .then((l) => {
        libraryRef.current = l
        setLibrary(l)
      })
      .catch(error)
    session.onState = (state, msg) => {
      setSaving(state)
      if (msg) error(Error(msg))
    }
    session.onConflict = () => notify('检测到其他窗口的改动，当前内容已另存为副本')
    const unload = (ev: BeforeUnloadEvent) => {
      if (session.pending) {
        ev.preventDefault()
        ev.returnValue = ''
      }
    }
    const hide = () => {
      if (document.visibilityState === 'hidden' && session.pending) void session.flush().catch(() => {})
    }
    const retry = () => {
      if (session.pending) void session.flush().catch(() => {})
    }
    const expire = () => setExpired(true)
    window.addEventListener('papercrane:expired', expire)
    window.addEventListener('online', retry)
    window.addEventListener('beforeunload', unload)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('papercrane:expired', expire)
      window.removeEventListener('online', retry)
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('visibilitychange', hide)
      session.stop()
    }
  }, [session, initial.id, error, notify])
  const exts = useMemo(() => extensions(), [])
  const editor = useEditor({
    extensions: exts,
    content: toDocument(initial),
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        'aria-label': '文章正文',
        role: 'textbox',
        'aria-multiline': 'true',
        spellcheck: 'false',
        lang: 'zh-CN',
      },
      transformPastedHTML: (html) => cleanPaste(html),
      handlePaste(view, event) {
        const data = event.clipboardData
        if (!data) return false
        const files = Array.from(data.files).filter((f) => f.type.startsWith('image/'))
        if (files.length && !data.getData('text/plain')) {
          fileHandler.current(files)
          return true
        }
        const plain = data.getData('text/plain')
        if (
          !data.getData('text/html') &&
          plain.includes('\n') &&
          hasMarkdown(plain) &&
          !view.state.selection.$from.parent.type.spec.code
        ) {
          const body = fromText(view.state.schema, plain, 'markdown')
          const fragment = view.state.schema.nodeFromJSON(body)
          const { from, to } = view.state.selection
          view.dispatch(view.state.tr.replaceWith(from, to, fragment.content).scrollIntoView())
          return true
        }
        return false
      },
      handleDrop(_view, event) {
        if (event.dataTransfer?.files.length) {
          fileHandler.current(Array.from(event.dataTransfer.files))
          return true
        }
        return false
      },
    },
    onCreate: ({ editor }) => {
      if (editor.state.doc.firstChild?.attrs.pcBand) {
        let first = -1
        editor.state.doc.forEach((node, pos) => {
          if (first === -1 && !node.attrs.pcBand && node.isTextblock) first = pos + 1
        })
        if (first > 0) editor.commands.setTextSelection(first)
        return
      }
      if (
        editor.state.doc.firstChild?.isAtom &&
        editor.state.doc.childCount > 1 &&
        editor.state.doc.child(1).isTextblock
      ) {
        editor.commands.setTextSelection(editor.state.doc.firstChild.nodeSize + 1)
      }
    },
    onUpdate: ({ editor }) => {
      const next = fromDocument(editor.getJSON())
      setValue(next)
      session.edit(next)
    },
    onSelectionUpdate: ({ editor }) => {
      refresh((i) => i + 1)
      if (editor.isActive('image') || editor.isActive('photoSet')) setPart(true)
    },
    onTransaction: ({ transaction }) => {
      if (transaction.storedMarksSet) refresh((n) => n + 1)
    },
  })
  const show = (p: Panel) => {
    setPanel(p)
    setFocus(false)
    if (innerWidth < 1150) setInspector(false)
  }
  const close = () => open(null)
  const toggleFocus = () => {
    setFocus((v) => !v)
  }
  useEffect(() => {
    const shortcut = (ev: KeyboardEvent) => {
      if (inTransition.current) return
      const k = ev.key.toLowerCase()
      const mod = ev.metaKey || ev.ctrlKey
      if (mod && k === 's') {
        ev.preventDefault()
        perform(() => session.flush('手动保存'), '当前版本已保存')
        return
      }
      if (mod && k === 'f' && !modal) {
        ev.preventDefault()
        open('find')
      }
      if (mod && k === 'k' && !modal) {
        ev.preventDefault()
        open('link')
      }
      if (mod && k === 'o' && !modal) {
        ev.preventDefault()
        open('import')
      }
      if (mod && k === 'z' && (ev.target as HTMLElement).closest?.('.article-title,.byline')) {
        ev.preventDefault()
        if (ev.shiftKey) editor?.commands.redo()
        else editor?.commands.undo()
      }
      if (k === 'escape' && !modal) {
        if (focus) setFocus(false)
        if (innerWidth < 940) setPanel(null)
        if (innerWidth < 1150) setInspector(false)
      }
    }
    const query = matchMedia('(min-width:1150px)'),
      rail = matchMedia('(min-width:940px)')
    const resize = () => {
      setInspector(query.matches)
      if (!rail.matches) setPanel(null)
    }
    query.addEventListener('change', resize)
    rail.addEventListener('change', resize)
    window.addEventListener('keydown', shortcut)
    return () => {
      query.removeEventListener('change', resize)
      rail.removeEventListener('change', resize)
      window.removeEventListener('keydown', shortcut)
    }
  }, [editor, session, focus, modal, perform])
  if (!editor) return null
  // Freeze the outgoing draft while a slow save or switch is in flight.
  const switchDraft = async (load: () => Promise<Draft | undefined>) => {
    if (inTransition.current) return
    inTransition.current = true
    setSwitching(true)
    try {
      await session.flush()
      const next = await load()
      if (next) navigate(next)
    } finally {
      inTransition.current = false
      setSwitching(false)
    }
  }
  async function rememberCover(draft: string, title: string, design: import('./lib/cover').CoverRecipe) {
    const previous = libraryRef.current.designs ?? []
    const item = { id: uid(), draft, name: (title || '自动封面').slice(0, 55), design }
    try {
      if (previous.length >= 60) throw Error('设计库已满')
      await saveLibrary({
        designs: [item, ...previous.map((x) => (x.draft === draft ? { ...x, draft: undefined } : x))],
      })
    } catch {
      notify('已生成封面图片，本机空间不足或设计库已满，未保存图层')
    }
  }
  const create: Studio['create'] = (value, design) =>
    switchDraft(async () => {
      const preferred = library.saved.find((t) => t.id === library.defaultId)
      const fresh = asDraft(
        value ?? applyEdition(blank(), preferred?.settings ?? article.settings, preferred?.edition).article,
      )
      const meta = await store.save(fresh, '初稿')
      if (design) await rememberCover(fresh.id, fresh.title, design)
      return { ...fresh, ...meta }
    })
  const pick: Studio['pick'] = (card) =>
    switchDraft(async () => {
      if (card.id === session.draft.id) {
        close()
        return
      }
      return store.get(card.id)
    })
  const apply: Studio['apply'] = async (value, label, design) => {
    await session.flush(label + '前')
    setArticle(editor, value)
    close()
    document.querySelector('.scroll-paper')?.scrollTo(0, 0)
    notify('已' + label, '撤销', () => editor.commands.undo())
    if (design) await rememberCover(session.draft.id, value.title, design)
  }
  const update: Studio['update'] = (props, isolate) =>
    updateMeta(editor, { settings: { ...editor.state.doc.attrs.settings, ...props } }, isolate)
  const insert = (nodes: Node[]) => {
    putBlocks(editor, nodes)
    if (innerWidth < 940) setPanel(null)
    notify('已插入，可在正文中编辑', '撤销', () => editor.commands.undo())
  }
  const upload = (replace = false) => {
    replaceImage.current = replace
    fileInput.current?.click()
  }
  fileHandler.current = (files, replace = false) =>
    perform(async () => {
      if (!files.length) return
      if (!files[0].type.startsWith('image/')) {
        await create(await importArticle(editor.schema, files[0], article.settings))
        return
      }
      const nodes = []
      for (const file of files) nodes.push(await imageFile(file))
      if (replace && editor.isActive('image')) {
        editor
          .chain()
          .focus()
          .updateAttributes('image', { src: nodes[0].attrs?.src, credits: null, alt: nodes[0].attrs?.alt })
          .run()
        notify('已替换图片')
      } else if (editor.isActive('tableCell') || editor.isActive('tableHeader'))
        editor.chain().focus().insertContent(nodes).run()
      else insert(nodes)
      const uploads = nodes.map((n) => ({
        name: String(n.attrs?.alt || '图片'),
        src: n.attrs?.src as string,
      }))
      await saveLibrary({
        uploads: [...uploads, ...library.uploads.filter((p) => !uploads.some((u) => u.src === p.src))].slice(
          0,
          60,
        ),
      })
    })
  const copy = (header = false, expandSwipe = false) => {
    if (!nodeText(article.body).trim() && !measure(article.body).images) {
      notify('请先输入正文')
      return
    }
    const action = copyRich(article, header, undefined, expandSwipe)
    perform(async () => {
      await action
      const count = measure(article.body).images
      const needsCredit = Array.from(creditMap(article).values()).some((items) =>
        items.some((v) => v.license.startsWith('CC-BY-')),
      )
      notify(
        expandSwipe
          ? '已复制静态版，横滑组图已全部展开，请核对图片与署名'
          : needsCredit
            ? '正文已复制，粘贴后请核对图片、署名和许可链接'
            : count
              ? '正文已复制，粘贴后请核对 ' + count + ' 张图片'
              : '已复制，可粘贴到公众号正文',
        count ? '下载发稿包' : '复制标题',
        () =>
          count
            ? perform(() => saveBundle(article))
            : perform(async () => {
                await copyText(article.title)
              }, '标题已复制'),
      )
    })
  }
  const studio: Studio = {
    editor,
    article,
    session,
    status,
    panel,
    show,
    open,
    close,
    notify,
    error,
    perform,
    update,
    apply,
    create,
    pick,
    insert,
    upload,
    library,
    saveLibrary,
    focus,
    toggleFocus,
    copy,
    confirm,
  }
  const toast = notice && (
    <div role="status" className={'toast' + (notice.error ? ' fail' : '')}>
      {notice.error ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />}
      <span>{notice.text}</span>
      {notice.action && (
        <button
          onClick={() => {
            setNotice(null)
            notice.run?.()
          }}
        >
          {notice.action}
        </button>
      )}
      <IconButton icon={X} size={15} label="关闭通知" onClick={() => setNotice(null)} />
    </div>
  )
  return (
    <StudioContext.Provider value={studio}>
      {!modal && !switching && <AutoCollect article={article} typing />}
      <div
        inert={switching}
        aria-busy={switching}
        className={
          'app' +
          (focus ? ' focused' : '') +
          (panel ? ' panel-open' : '') +
          (!focus && inspector ? ' inspector-open' : '')
        }
      >
        <Header saving={saving} />
        {(busy > 0 || switching) && <div className="progress" />}
        <div className="desk">
          {!focus && (
            <>
              <Rail />
              {panel && <div className="library-overlay" onClick={() => show(null)} />}
              <LibraryPanel />
            </>
          )}
          <Canvas
            inspector={inspector}
            openInspector={() => {
              setInspector((v) => !v)
              if (innerWidth < 940) setPanel(null)
            }}
          />
          {!focus && (
            <>
              {inspector && <div className="right-overlay" onClick={() => setInspector(false)} />}
              <Inspector
                hidden={!inspector}
                close={() => setInspector(false)}
                part={part}
                setPart={setPart}
              />
            </>
          )}
        </div>
        <input
          type="file"
          ref={fileInput}
          multiple
          hidden
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          onChange={(ev) => {
            fileHandler.current(Array.from(ev.target.files ?? []), replaceImage.current)
            ev.target.value = ''
          }}
        />
        {modal && (
          <Suspense
            fallback={
              <div className="modal-wait" role="status">
                <LoaderCircle className="spin" size={21} />
                正在打开工具…
              </div>
            }
          >
            <Dialogs modal={modal} />
          </Suspense>
        )}
        {confirming && <Confirm data={confirming} done={() => ask(null)} />}
        {expired && <ResumeSession session={session} close={() => setExpired(false)} />}
        {toast}
      </div>
    </StudioContext.Provider>
  )
}
function ResumeSession({ session, close }: { session: DraftSession; close: () => void }) {
  const [password, set] = useState(''),
    [problem, fail] = useState(''),
    [waiting, wait] = useState(false)
  async function unlock() {
    if (!password || waiting) return
    wait(true)
    fail('')
    try {
      await store.login(password)
      set('')
      close()
      await session.flush()
    } catch (e) {
      fail(errorText(e))
    } finally {
      wait(false)
    }
  }
  const a = session.draft
  return (
    <Modal
      title="登录已过期"
      icon={LockKeyhole}
      width={425}
      close={() => {
        if (!waiting) close()
      }}
      footer={
        <>
          <button
            className="outline-btn"
            onClick={() => saveText(filename(a.title) + '.papercrane.json', backup(a), 'application/json')}
          >
            先下载本篇备份
          </button>
          <button className="primary" disabled={!password || waiting} onClick={unlock}>
            重新登录
          </button>
        </>
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void unlock()
        }}
      >
        <p className="subtle">
          编辑内容仍在当前窗口。重新登录后将重试尚未完成的稿件保存。其他操作请重新确认。
        </p>
        <label className="field">
          工作区密码
          <input
            autoFocus
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {problem && <p className="error-text">{problem}</p>}
      </form>
    </Modal>
  )
}
function Confirm({ data, done }: { data: ConfirmData; done: () => void }) {
  const answer = (v: boolean) => {
    done()
    data.answer(v)
  }
  return (
    <Modal
      title={data.title}
      width={400}
      close={() => answer(false)}
      footer={
        <>
          <button className="outline-btn" onClick={() => answer(false)}>
            取消
          </button>
          <button className="primary" onClick={() => answer(true)}>
            {data.label}
          </button>
        </>
      }
    >
      <div className="confirm">{data.message}</div>
    </Modal>
  )
}
createRoot(document.getElementById('root')!).render(<Start />)
