import { assetUrl } from '../lib/assets'
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { EditorContent } from '@tiptap/react'
import {
  ArrowDown,
  ArrowUp,
  CloudUpload,
  BookmarkPlus,
  CheckCheck,
  SpellCheck2,
  ChevronDown,
  CircleHelp,
  ClipboardCopy,
  CloudCheck,
  CloudOff,
  Copy,
  Download,
  Eye,
  FileCode,
  FileDown,
  FileImage,
  FileJson,
  FilePlus2,
  Files,
  FileText,
  FolderOpen,
  GripVertical,
  History,
  Maximize,
  Minimize,
  Plus,
  Printer,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Archive,
} from 'lucide-react'
import { useStudio } from '../studio'
import { measure, nodeText } from '../content/article'
import { fonts } from '../content/themes'
import { afterTitle, blockSummary, transitionMarkup } from '../lib/decoration'
import { opensWithPhoto } from '../lib/arrangement'
import { headlineSize, mainPaint, masthead } from '../lib/direction'
import {
  backup,
  copyText,
  filename,
  longImage,
  markdownOf,
  printDoc,
  saveBundle,
  saveHtml,
  saveText,
} from '../lib/export'
import { browserOnly, type SaveState } from '../lib/store'
import { hasSwipe } from '../lib/photos'
import { blockAction, goTo, updateMeta } from '../lib/editor'
import { MenuItem, Pop, IconButton, Select } from './ui'
import { Toolbar } from './Toolbar'

export function Header({ saving }: { saving: SaveState }) {
  const { open, perform, article: a, editor, create, session, copy, notify } = useStudio()
  const file = filename(a.title)
  const exports = [
    { label: '发稿包', hint: 'ZIP', icon: Archive, act: () => saveBundle(a) },
    { label: '网页', hint: 'HTML', icon: FileCode, act: () => saveHtml(a) },
    {
      label: '高清长图',
      hint: 'PNG',
      icon: FileImage,
      act: async () => {
        notify('正在生成长图…')
        await longImage(a)
      },
    },
    { label: '打印 / 保存 PDF', icon: Printer, act: () => printDoc(a) },
    {
      label: 'Markdown',
      hint: 'MD',
      icon: FileText,
      act: async () => saveText(file + '.md', await markdownOf(a, editor.getHTML())),
    },
    {
      label: '纯文本',
      hint: 'TXT',
      icon: FileDown,
      act: () =>
        saveText(file + '.txt', [a.title, a.author, a.date, nodeText(a.body)].filter(Boolean).join('\n\n')),
    },
    {
      label: '可编辑备份',
      hint: 'JSON',
      icon: FileJson,
      act: () => saveText(file + '.papercrane.json', backup(a), 'application/json'),
    },
  ]
  return (
    <header className="app-head">
      <div className="brand">
        <img src={assetUrl('/crane.svg')} alt="" />
        <h1>纸鹤排版</h1>
      </div>
      <i className="head-sep" />
      <Pop
        width={182}
        trigger={(toggle) => (
          <button className="head-btn draft-btn" onClick={toggle} aria-label="我的文章">
            <FolderOpen size={18} />
            <span>我的文章</span>
            <ChevronDown size={14} />
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuItem
              icon={FilePlus2}
              label="新建文章"
              onClick={() => {
                close()
                perform(() => create())
              }}
            />
            <MenuItem
              icon={FolderOpen}
              label="草稿箱"
              onClick={() => {
                close()
                open('drafts')
              }}
            />
            <MenuItem
              icon={Files}
              label="批量排版"
              onClick={() => {
                close()
                open('batch')
              }}
            />
            <MenuItem
              icon={Copy}
              label="创建副本"
              onClick={() => {
                close()
                perform(() => create({ ...a, title: (a.title || '未命名') + ' - 副本' }))
              }}
            />
            <hr />
            <MenuItem
              icon={History}
              label="版本历史"
              onClick={() => {
                close()
                open('history')
              }}
            />
            <MenuItem
              icon={Save}
              label="保存版本"
              hint="⌘ S"
              onClick={() => {
                close()
                perform(() => session.flush('手动保存'), '已保存一个新版本')
              }}
            />
            <hr />
            <MenuItem
              label="设置与帮助"
              icon={CircleHelp}
              onClick={() => {
                close()
                open('help')
              }}
            />
          </>
        )}
      </Pop>
      <button
        className={'save-status ' + saving}
        onClick={() => perform(() => session.flush('手动保存'), '已保存一个新版本')}
        title={saving === 'error' ? '保存失败，点击重试' : '点击保存版本'}
      >
        {saving === 'clean' ? (
          <CloudCheck size={16} />
        ) : saving === 'error' ? (
          <CloudOff size={16} />
        ) : (
          <RotateCw size={14} className={saving === 'saving' ? 'spin' : ''} />
        )}
        {saving === 'clean'
          ? browserOnly
            ? '已存到浏览器'
            : '已自动保存'
          : saving === 'dirty'
            ? '待保存'
            : saving === 'error'
              ? '保存失败'
              : '保存中'}
      </button>
      <div className="push" />
      <div className="head-actions">
        <button aria-label="新建文章" className="head-btn quick-new" onClick={() => perform(() => create())}>
          <Plus size={17} />
          <span>新建</span>
        </button>
        <button aria-label="导入" className="head-btn import-btn" onClick={() => open('import')}>
          <Upload size={16} />
          <span>导入</span>
        </button>
        <Pop
          width={222}
          align="right"
          trigger={(toggle) => (
            <button className="head-btn export-btn" aria-label="导出" onClick={toggle}>
              <Download size={16} />
              <span>导出</span>
              <ChevronDown size={13} />
            </button>
          )}
        >
          {(close) => (
            <>
              {exports.map((item) => (
                <MenuItem
                  key={item.label}
                  label={item.label}
                  hint={item.hint}
                  icon={item.icon}
                  onClick={() => {
                    close()
                    perform(item.act)
                  }}
                />
              ))}
            </>
          )}
        </Pop>
        <i className="head-sep" />
        <button className="ai-btn" onClick={() => open('ai')}>
          <Sparkles size={17} fill="currentColor" />
          AI 排版
        </button>
        <button className="outline-btn preview-btn" aria-label="预览" onClick={() => open('preview')}>
          <Eye size={17} />
          <span>预览</span>
        </button>
        <div className="copy-split">
          <button className="primary" onClick={() => copy()}>
            <Copy size={16} />
            <span>
              复制<span className="copy-long">到公众号</span>
            </span>
          </button>
          <Pop
            width={215}
            align="right"
            trigger={(toggle) => (
              <button aria-label="更多复制选项" onClick={toggle}>
                <ChevronDown size={15} />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  label="复制正文"
                  icon={ClipboardCopy}
                  onClick={() => {
                    close()
                    copy()
                  }}
                />
                {hasSwipe(a.body) && (
                  <MenuItem
                    label="复制静态版"
                    hint="展开横滑图片"
                    icon={ClipboardCopy}
                    onClick={() => {
                      close()
                      copy(false, true)
                    }}
                  />
                )}
                <MenuItem
                  label="复制标题"
                  icon={Type}
                  disabled={!a.title}
                  onClick={() => {
                    close()
                    perform(() => copyText(a.title), '标题已复制')
                  }}
                />
                <MenuItem
                  label="带标题和署名复制"
                  icon={Copy}
                  onClick={() => {
                    close()
                    copy(true)
                  }}
                />
                <hr />
                <MenuItem
                  label="封面与摘要"
                  icon={FileImage}
                  onClick={() => {
                    close()
                    open('details')
                  }}
                />
                <MenuItem
                  label="发布前检查"
                  icon={CheckCheck}
                  onClick={() => {
                    close()
                    open('check')
                  }}
                />
                <MenuItem
                  label="同步到微信草稿箱"
                  icon={CloudUpload}
                  onClick={() => {
                    close()
                    open('publish')
                  }}
                />
                <MenuItem
                  label="下载发稿包"
                  icon={Archive}
                  onClick={() => {
                    close()
                    perform(() => saveBundle(a))
                  }}
                />
              </>
            )}
          </Pop>
        </div>
      </div>
    </header>
  )
}
export function Paper() {
  const { article: a, editor: e, saveLibrary, library, perform, notify, open } = useStudio()
  const s = a.settings
  const first = a.body.content?.[0]
  const above = !!a.title && opensWithPhoto(s, first, a.body.content?.[1])
  const next = above ? a.body.content?.[1] : first
  const transition = !!a.title && afterTitle(s, next && blockSummary(next))
  const opening = useRef<HTMLDivElement>(null)
  const emblem = masthead(s)
  const title = useRef<HTMLTextAreaElement>(null),
    page = useRef<HTMLElement>(null)
  const [handle, setHandle] = useState<{ index: number; y: number } | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const dragging = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = title.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
    fit()
    let frame = 0
    let width = el.getBoundingClientRect().width
    // The title changes the paper's height. Only reflow for width changes,
    // outside the observer callback, to avoid a resize loop in WebKit.
    const obs = new ResizeObserver(([entry]) => {
      if (!entry || width === entry.contentRect.width) return
      width = entry.contentRect.width
      cancelAnimationFrame(frame)
      if (width) frame = requestAnimationFrame(fit)
    })
    obs.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      obs.disconnect()
    }
  }, [a.title, s.titleFont, s.titleCard, s.inset, s.theme, s.ornaments])
  // The editable image stays at its real ProseMirror position. Measure the
  // byline and photo, then swap only their visual order in photo-led layouts.
  useLayoutEffect(() => {
    const head = opening.current
    const holder = head?.parentElement
    if (!above || !head || !holder) return
    const sync = () => {
      // Gap cursors and selection bookmarks can precede the real first row.
      const photo = holder.querySelector<HTMLElement>('.tiptap > img[data-position="0"]')
      if (!photo) return
      const height =
        photo.getBoundingClientRect().height + (parseFloat(getComputedStyle(photo).marginBottom) || 0)
      holder.style.setProperty('--photo-height', height + 'px')
      holder.style.setProperty('--intro-height', head.getBoundingClientRect().height + 'px')
      observer.observe(photo)
    }
    const observer = new ResizeObserver(sync)
    observer.observe(head)
    const changes = new MutationObserver(sync)
    const body = holder.querySelector('.richtext')
    if (body) changes.observe(body, { childList: true, subtree: true })
    sync()
    return () => {
      changes.disconnect()
      observer.disconnect()
      holder.style.removeProperty('--intro-height')
      holder.style.removeProperty('--photo-height')
    }
  }, [above, e, first?.attrs?.src, s.imageGap, s.theme])
  const pos = (target: Element) => {
    const el = target.closest<HTMLElement>('[data-position]')
    if (!el || !page.current?.contains(el)) return
    return {
      index: Number(el.dataset.position),
      y: el.getBoundingClientRect().top - page.current.getBoundingClientRect().top,
    }
  }
  const move = (index: number, action: Parameters<typeof blockAction>[2]) => {
    blockAction(e, index, action)
    setHandle(null)
    setOver(null)
  }
  function editGroup(el: Element) {
    const root = el.closest<HTMLElement>('.photo-set-node[data-position]')
    if (!root) return
    goTo(e, Number(root.dataset.position))
    open('photos')
  }
  return (
    <article
      onClickCapture={(ev) => {
        const el = ev.target as Element
        // WebKit maps the lifted photo back to the gap above the document.
        // Select the actual node without changing drag or keyboard behavior.
        if (above && !ev.shiftKey && el.matches('.tiptap > img[data-position="0"]') && !e.isActive('image'))
          goTo(e, 0)
        if (el.closest('.photo-set-edit')) editGroup(el)
      }}
      onDoubleClick={(ev) => editGroup(ev.target as Element)}
      ref={page}
      className="paper"
      style={{ background: s.page }}
      onMouseMove={(ev) => {
        const found = pos(ev.target as Element)
        if (found && found.index !== handle?.index) setHandle(found)
      }}
      onMouseLeave={() => {
        if (!page.current?.querySelector('.handle.on')) setHandle(null)
      }}
      onDragOverCapture={(ev) => {
        if (dragging.current === null) return
        ev.preventDefault()
        ev.stopPropagation()
        const hit = pos(ev.target as Element)
        if (hit) setOver(hit.y)
      }}
      onDropCapture={(ev) => {
        if (dragging.current === null) return
        ev.preventDefault()
        ev.stopPropagation()
        const found = pos(ev.target as Element)
        if (found) move(dragging.current, found.index)
        dragging.current = null
        setOver(null)
      }}
    >
      <div className={'paper-inner' + (above ? ' photo-opener' : '')} style={{ paddingInline: s.inset }}>
        <div ref={opening} className="article-opening">
          <div className="title-card" style={mainPaint(s)}>
            {emblem && <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblem }} />}
            <textarea
              aria-label="文章标题"
              className="article-title"
              placeholder="在这里输入标题"
              rows={1}
              ref={title}
              style={{
                textAlign: s.titleAlign,
                fontFamily: fonts[s.titleFont],
                fontSize: 'clamp(22px,3.8cqw,' + headlineSize(s, 27) + 'px)',
              }}
              value={a.title}
              maxLength={300}
              onChange={(ev) => updateMeta(e, { title: ev.target.value.replace(/\n/g, '') })}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' && !ev.nativeEvent.isComposing) {
                  ev.preventDefault()
                  e.commands.focus('start')
                }
              }}
            />
          </div>
          <div className={'byline ' + s.titleAlign} style={transition ? { marginBottom: 12 } : undefined}>
            <input
              aria-label="作者"
              placeholder="添加作者"
              type="text"
              maxLength={80}
              value={a.author}
              style={{ width: Math.max(60, Math.min(228, (a.author.length || 4) * 14 + 5)) }}
              onChange={(ev) => updateMeta(e, { author: ev.target.value })}
            />
            <input
              aria-label="日期"
              placeholder="添加日期"
              type="text"
              value={a.date}
              maxLength={40}
              style={{ width: Math.max(70, Math.min(225, (a.date.length || 4) * 12 + 4)) }}
              onChange={(ev) => updateMeta(e, { date: ev.target.value })}
            />
          </div>
          {transition && (
            <div
              aria-hidden="true"
              className="title-transition"
              dangerouslySetInnerHTML={{ __html: transitionMarkup(s, 'title') }}
            />
          )}
        </div>
        <EditorContent
          editor={e}
          className="richtext"
          style={
            {
              fontFamily: fonts[s.font],
              color: s.color,
              fontSize: s.size,
              lineHeight: s.leading,
              letterSpacing: s.tracking,
              '--ink': s.accent,
            } as CSSProperties
          }
        />
      </div>
      {handle && handle.index < e.state.doc.childCount && (
        <div className="handle-anchor" style={{ top: handle.y, left: s.inset + 8 }}>
          <Pop
            width={172}
            trigger={(toggle, on) => (
              <button
                draggable
                aria-label="段落操作"
                title="拖动排序，点击显示更多"
                className={'handle' + (on ? ' on' : '')}
                onDragStart={(ev) => {
                  dragging.current = handle.index
                  ev.dataTransfer.setData('text/x-papercrane-block', String(handle.index))
                  ev.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => {
                  dragging.current = null
                  setOver(null)
                }}
                onMouseDown={(ev) => ev.stopPropagation()}
                onClick={toggle}
              >
                <GripVertical size={17} />
              </button>
            )}
          >
            {(close) => {
              const i = handle.index
              return (
                <>
                  <MenuItem
                    icon={Plus}
                    label="在上方插入"
                    onClick={() => {
                      close()
                      move(i, 'before')
                    }}
                  />
                  <MenuItem
                    icon={Plus}
                    label="在下方插入"
                    onClick={() => {
                      close()
                      move(i, 'after')
                    }}
                  />
                  <MenuItem
                    icon={ArrowUp}
                    label="上移"
                    disabled={!i}
                    onClick={() => {
                      close()
                      move(i, 'up')
                    }}
                  />
                  <MenuItem
                    icon={ArrowDown}
                    label="下移"
                    disabled={i === e.state.doc.childCount - 1}
                    onClick={() => {
                      close()
                      move(i, 'down')
                    }}
                  />
                  <MenuItem
                    icon={Copy}
                    label="复制此块"
                    onClick={() => {
                      close()
                      move(i, 'duplicate')
                    }}
                  />
                  <MenuItem
                    icon={BookmarkPlus}
                    label="收藏片段"
                    onClick={() => {
                      close()
                      const node = e.state.doc.child(i)
                      perform(
                        () =>
                          saveLibrary({
                            snippets: [
                              { name: node.textContent.slice(0, 12) || '图文片段', content: [node.toJSON()] },
                              ...library.snippets,
                            ],
                          }),
                        '已添加到收藏',
                      )
                    }}
                  />
                  <hr />
                  <MenuItem
                    icon={Trash2}
                    danger
                    label="删除此块"
                    onClick={() => {
                      close()
                      move(i, 'delete')
                      notify('段落已删除', '撤销', () => e.commands.undo())
                    }}
                  />
                </>
              )
            }}
          </Pop>
        </div>
      )}
      {over !== null && <div className="drop-indicator" style={{ top: over }} />}
    </article>
  )
}
export function Canvas({ openInspector, inspector }: { openInspector: () => void; inspector: boolean }) {
  const { article, focus, toggleFocus, open, editor } = useStudio()
  const stats = useMemo(() => measure(article.body), [article.body])
  const [width, setWidth] = useState('auto')
  const selected = editor.state.selection
  const count = selected.empty ? 0 : editor.state.doc.textBetween(selected.from, selected.to, '').length
  return (
    <main className="canvas">
      <Toolbar />
      <div className="scroll-paper">
        <div
          className={'sizer ' + (width !== 'auto' ? 'phone' : '')}
          style={{ maxWidth: width === 'auto' ? 670 : Number(width) }}
        >
          <Paper />
        </div>
      </div>
      <footer className="statusbar">
        <button onClick={() => open('check')} title="发布前检查">
          {count ? '选中 ' + count + ' 字' : '共 ' + stats.words + ' 字'}
          <span className="bar-dot" />约 {stats.minutes} 分钟
          <span className="meta-extra">
            <span className="bar-dot" />
            {stats.images} 张图片
          </span>
        </button>
        <button className="proof-launch" onClick={() => open('proof')} title="文字校对" aria-label="文字校对">
          <SpellCheck2 size={16} />
          <span>校对</span>
        </button>
        <div className="push" />
        <Select
          className="width-select"
          label="编辑宽度"
          options={{ auto: '自适应宽度', '375': '375 px', '414': '414 px', '540': '540 px' }}
          value={width}
          onChange={setWidth}
        />
        <IconButton
          icon={focus ? Minimize : Maximize}
          label={focus ? '退出专注模式' : '专注模式'}
          size={15}
          onClick={toggleFocus}
        />
        {!focus && (
          <IconButton
            icon={SlidersHorizontal}
            label="排版设置"
            size={16}
            onClick={openInspector}
            active={inspector}
          />
        )}
      </footer>
    </main>
  )
}
