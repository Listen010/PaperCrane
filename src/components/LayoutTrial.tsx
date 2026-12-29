import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ScanEye, Sparkles, MousePointer2, X, Columns3 } from 'lucide-react'
import { useStudio } from '../studio'
import { useTrialPhotos } from './useTrialPhotos'
import {
  themes,
  byTheme,
  arrangements,
  bodyCards,
  bodyModes,
  frames,
  transitions,
  rules,
  titleCards,
  type Layout,
} from '../content/themes'
import { bodyOf, imageNode, nodeText, para, titleNode } from '../content/article'
import { applySuite } from '../lib/editor'
import { trialRows } from '../lib/decoration'
import { blockSummary, designOf, layoutHints } from '../lib/arrangement'
import { recommend } from '../lib/auto'
import { render } from '../lib/render'
import { Modal, IconButton, Select, Switch } from './ui'
import { TitleSelect } from './TitleSelect'
import { LayoutCompare } from './LayoutCompare'
import './layoutTrial.css'

const names = Object.fromEntries(themes.map((t) => [t.id, t.name]))
const openers = { beside: '短文配侧图', panorama: '全幅开篇', photo: '先图后题', inset: '留白构图' }
type Target = 'title' | 'chapter' | 'photo' | 'body' | 'start' | number
const controls: Record<string, { label: string; options: Record<string, string> }> = {
  paragraph: { label: '本段卡片', options: bodyCards },
  heading: { label: '本节标题', options: titleCards },
  image: { label: '本图相框', options: frames },
  photoSet: { label: '本组相框', options: frames },
  horizontalRule: { label: '此处分隔', options: rules },
}

export function LayoutTrial({ preserve }: { preserve: boolean }) {
  const { article: draft, close, editor, notify, show, apply: save, perform } = useStudio()
  const sample = (draft.body.content ?? []).every(
    (n) => n.type === 'paragraph' && !n.attrs?.pcBand && !nodeText(n).trim(),
  )
  // The example is view-only. An empty draft can adopt a layout before the
  // first keystroke, without saving sample text, pictures or metadata.
  const article = useMemo(
    () =>
      sample
        ? {
            ...draft,
            title: draft.title || '在山野里，读一本喜欢的书',
            body: bodyOf([
              imageNode('/art/hill.jpg', '春天的山坡'),
              para('这个周末，带一本书去山里。我们将在湖边的树荫下，留一个下午读书。'),
              titleNode('出发前的约定'),
              para('集合时间：周六上午九点'),
              para('集合地点：图书馆南门'),
              para('穿一双适合走路的鞋，带上水和一份简单的午餐。'),
            ]),
          }
        : draft,
    [draft, sample],
  )
  const photos = useTrialPhotos(draft)
  const { ids } = photos.source
  const illustrated = sample ? article.body : photos.source.body
  const rated = useMemo(() => recommend(article), [article])
  const [s, set] = useState<Layout>(() => (sample ? draft.settings : byTheme(rated[0]).settings))
  const [original, compare] = useState(false)
  const [together, showCompare] = useState(false)
  const [keep, retain] = useState(preserve)
  const [selected, focus] = useState(-1)
  const [choices, choose] = useState(new Map<number, string>())
  const view = useRef<HTMLDivElement>(null)
  const jump = useRef<Target | null>(null)
  const theme = byTheme(s.theme)
  const design = designOf(s)
  const located = useMemo(() => {
    const map = new Map<number, string>()
    ids.forEach((key, i) => {
      const value = choices.get(key)
      if (value) map.set(i, value)
    })
    return map
  }, [ids, choices])
  const body = useMemo(
    () => bodyOf(trialRows(illustrated.content ?? [], keep, located)),
    [keep, illustrated, located],
  )
  const rows = useMemo(() => (body.content ?? []).map(blockSummary), [body])
  const control = controls[rows[selected]?.type ?? '']
  const hints = useMemo(() => layoutHints(rows, s, !!article.title.trim()), [rows, s, article.title])
  const photo = rows.findIndex((r) => r.type === 'image' || r.type === 'photoSet')
  const chapter = rows.findIndex((r) => r.type === 'heading')
  const feature = hints.find((h) => h.kind === 'feature')
  const first = rows.findIndex((b) => b.type === 'paragraph' && !b.empty)
  const html = useMemo(
    () => render(original ? article : { ...article, settings: s, body }, { header: true, review: true }),
    [article, body, original, s],
  )
  const locate = (target: Target) => {
    const el = view.current
    if (!el) return
    if (target === 'start' || target === 'title') {
      el.scrollTop = 0
      return
    }
    const index =
      target === 'body'
        ? (feature?.index ?? first)
        : target === 'chapter'
          ? chapter
          : target === 'photo'
            ? photo
            : target
    const part = el.querySelector<HTMLElement>('[data-annotation="' + index + '"]')
    if (!part) return
    const y = part.getBoundingClientRect().top - el.getBoundingClientRect().top
    el.scrollTop += y - Math.min(96, el.clientHeight * 0.24)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      part.animate(
        [
          { outline: '2px solid #8870ef', outlineOffset: '3px' },
          { outline: '2px solid transparent', outlineOffset: '3px' },
        ],
        850,
      )
  }
  useLayoutEffect(() => {
    if (jump.current != null) locate(jump.current)
    jump.current = null
  })
  useLayoutEffect(() => {
    if (!view.current || original || !control) return
    const el = view.current.querySelector<HTMLElement>('[data-annotation="' + selected + '"]')
    if (!el) return
    el.classList.add('trial-selected')
    return () => el.classList.remove('trial-selected')
  }, [selected, original, control, html])
  const patch = (change: Partial<Layout>, target: Target) => {
    jump.current = target
    set({ ...s, ...change })
    compare(false)
  }
  const select = (id: string) => {
    focus(-1)
    patch(byTheme(id).settings, 'start')
  }
  const step = (n: number) => select(themes[(themes.indexOf(theme) + n + themes.length) % themes.length].id)
  const tryPhotos = async () => {
    focus(-1)
    compare(false)
    const at = await photos.prepare()
    if (at != null) jump.current = at < 2 ? 'start' : at + 1
  }
  const removePhoto = (after?: number) => {
    focus(-1)
    compare(false)
    choose(new Map([...choices].filter(([id]) => id >= 0 || (after != null && id !== -after - 1))))
    photos.remove(after)
  }
  const apply = () => {
    if (photos.picks.length) {
      perform(async () => {
        await save(
          { ...article, body, settings: s },
          '套用「' + theme.name + '」并配图 ' + photos.picks.length + ' 张',
        )
        if (window.innerWidth < 940) show(null)
      })
      return
    }
    applySuite(editor, s, sample || keep, located)
    close()
    if (window.innerWidth < 940) show(null)
    notify('已应用「' + theme.name + '」' + (keep ? '，保留局部装饰' : '整套样式'), '撤销', () =>
      editor.commands.undo(),
    )
  }
  const trial = (
    <Modal
      title="用本文试排"
      icon={ScanEye}
      headAction={
        <button className="trial-compare-entry" disabled={photos.loading} onClick={() => showCompare(true)}>
          <Columns3 size={15} />
          并排对比
        </button>
      }
      width={842}
      className="trial-dialog"
      close={close}
      footer={
        <>
          {!sample && (
            <label>
              <input
                type="checkbox"
                checked={keep}
                onChange={(e) => {
                  retain(e.target.checked)
                  compare(false)
                }}
              />
              保留局部装饰
            </label>
          )}
          <div className="push" />
          <button className="outline-btn" onClick={close}>
            取消
          </button>
          <button className="primary" disabled={original || photos.loading} onClick={apply}>
            <Check size={16} />
            {sample ? '仅应用样式' : '应用到全文'}
          </button>
        </>
      }
    >
      <section className="trial-reader">
        {sample ? (
          <div className="trial-example">示例预览 · 不写入示例文字与图片</div>
        ) : (
          <div className="trial-toggle">
            <button aria-pressed={original} onClick={() => compare(true)}>
              原稿
            </button>
            <button aria-pressed={!original} onClick={() => compare(false)}>
              试排效果
            </button>
          </div>
        )}
        <div className="trial-scroll" ref={view} tabIndex={0} aria-label="本文预览">
          <div
            className={'trial-paper' + (original || sample ? '' : ' can-adjust')}
            style={{ background: (original ? article.settings : s).page }}
            onClick={(e) => {
              const target = e.target as Element
              if (target.closest('a')) e.preventDefault()
              if (original || sample) return
              if (target.closest('h1:not([data-annotation])')) {
                focus(-1)
                const select = view.current
                  ?.closest('dialog')
                  ?.querySelector<HTMLSelectElement>('[aria-label="试排主标题卡片"]')
                select?.scrollIntoView({ block: 'nearest' })
                select?.focus({ preventScroll: true })
                return
              }
              const id = target.closest<HTMLElement>('[data-annotation]')?.dataset.annotation
              const i = Number(id)
              if (
                id &&
                controls[rows[i]?.type ?? ''] &&
                !rows[i].attrs?.pcBand &&
                rows[i].attrs?.variant !== 'caption'
              ) {
                focus(i)
              } else focus(-1)
            }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
        {!original && !sample && (
          <div className="trial-local">
            {control ? (
              <>
                <span>
                  第 {selected + 1} 段 · {control.label}
                </span>
                <Select
                  label={'试排' + control.label}
                  options={{ '': '按试排方案', ...control.options }}
                  value={choices.get(ids[selected]) ?? ''}
                  onChange={(choice) => {
                    const next = new Map(choices)
                    if (choice) next.set(ids[selected], choice)
                    else next.delete(ids[selected])
                    choose(next)
                    jump.current = selected
                  }}
                />
                <IconButton label="收起局部调整" icon={X} onClick={() => focus(-1)} />
              </>
            ) : (
              <>
                <MousePointer2 size={14} />
                点预览中的正文、标题或图片，单独调整
              </>
            )}
          </div>
        )}
      </section>
      <section className="trial-side">
        <div className="trial-matches">
          <b>
            <Sparkles size={14} />
            {sample ? '示例搭配' : '按文推荐'}
          </b>
          {rated.slice(0, 3).map((id) => (
            <button key={id} aria-pressed={s.theme === id} onClick={() => select(id)}>
              {byTheme(id).name}
            </button>
          ))}
        </div>
        <div className="trial-nav">
          <IconButton icon={ArrowLeft} label="上一套模板" onClick={() => step(-1)} />
          <Select label="试排模板" options={names} value={s.theme} onChange={select} />
          <IconButton icon={ArrowRight} label="下一套模板" onClick={() => step(1)} />
        </div>
        <div className="trial-note">
          <strong style={{ color: theme.settings.accent }}>{design.label}</strong>
          <span>
            {' '}
            · {openers[design.opening]} · {themes.indexOf(theme) + 1} / {themes.length}
          </span>
          {hints.length > 0 ? (
            <div className="layout-hints">
              {hints.slice(0, 8).map(({ index, label }) => (
                <button
                  key={index}
                  onClick={() => {
                    if (original) {
                      jump.current = index
                      compare(false)
                    } else locate(index)
                  }}
                >
                  {label}
                  <small>第 {index + 1} 段</small>
                </button>
              ))}
            </div>
          ) : (
            <p>
              {s.bodyMode === 'all' ? '连续正文合并为一张卡片。' : '普通段落通栏阅读。'}
              {photo < 0 ? '插入图片后可查看相框和图文组合。' : ''}
            </p>
          )}
        </div>
        {!!choices.size && (
          <div className="trial-undo">
            <span>已单独调整 {choices.size} 处</span>
            <button
              className="mini-link"
              onClick={() => {
                choose(new Map())
                focus(-1)
                compare(false)
              }}
            >
              撤回局部调整
            </button>
          </div>
        )}
        {photos.count > 0 && (
          <div className="trial-photos">
            <div>
              <span>本地图库 · CC0 免署名</span>
              {!photos.picks.length ? (
                <button className="mini-link" disabled={photos.loading} onClick={tryPhotos}>
                  {photos.loading ? '正在准备图片…' : '试配 ' + photos.count + ' 张图'}
                </button>
              ) : (
                <button className="mini-link" disabled={photos.loading} onClick={() => removePhoto()}>
                  取消试配
                </button>
              )}
            </div>
            {photos.picks.map((item, i) => {
              const index = ids.indexOf(-item.after - 1)
              return (
                <div key={item.after}>
                  <button
                    aria-label={'查看试配图 ' + (i + 1)}
                    className="trial-picture"
                    onClick={() => {
                      if (original) jump.current = index
                      else locate(index)
                      compare(false)
                      focus(index)
                    }}
                  >
                    <img src={item.src} alt="" />
                    <span>{item.card.label}</span>
                  </button>
                  {photos.next(item) && (
                    <button
                      aria-label={'更换试配图 ' + (i + 1)}
                      disabled={photos.loading}
                      className="mini-link"
                      onClick={() => {
                        compare(false)
                        focus(index)
                        locate(index)
                        void photos.change(item)
                      }}
                    >
                      换图
                    </button>
                  )}
                  <button
                    aria-label={'移除试配图 ' + (i + 1)}
                    className="mini-link"
                    disabled={photos.loading}
                    onClick={() => removePhoto(item.after)}
                  >
                    移除
                  </button>
                </div>
              )
            })}
            {photos.warning && <p role="status">{photos.warning}</p>}
          </div>
        )}
        <div className="trial-options">
          <div>
            <span>正文处理</span>
            <Select
              label="试排正文处理"
              options={bodyModes}
              value={s.bodyMode}
              onChange={(bodyMode) => patch({ bodyMode }, 'body')}
            />
          </div>
          {s.bodyMode !== 'plain' && (
            <div>
              <span>{s.bodyMode === 'smart' ? '重点卡片' : '正文卡片'}</span>
              <Select
                label="试排正文卡片"
                options={bodyCards}
                value={s.bodyCard}
                onChange={(bodyCard) => patch({ bodyCard }, 'body')}
              />
            </div>
          )}
          {s.bodyMode === 'smart' && !feature && (
            <p>暂未识别到需要突出的段落。点预览中的正文，可为这一段单独加框。</p>
          )}
          <div>
            <span>主标题卡片</span>
            <TitleSelect label="试排主标题卡片" s={s} apply={(p) => patch(p, 'title')} />
          </div>
          {!article.title && <p>填入文章标题后即可看到标题卡片。</p>}
          <div>
            <span>章节卡片</span>
            <TitleSelect label="试排章节卡片" s={s} apply={(p) => patch(p, 'chapter')} chapter />
          </div>
          <div>
            <span>图片相框</span>
            <Select
              label="试排图片相框"
              options={frames}
              value={s.imageFrame}
              onChange={(imageFrame) => patch({ imageFrame }, 'photo')}
            />
          </div>
          <div>
            <span>图文布局</span>
            <Select
              label="试排图文布局"
              options={arrangements}
              value={s.arrangement}
              onChange={(arrangement) => patch({ arrangement }, 'photo')}
            />
          </div>
          {photo < 0 && !!hints.length && <p>本稿尚无配图，插图后会自动使用所选相框。</p>}
          <div>
            <span>自动分隔</span>
            <Select
              label="试排自动分隔"
              options={transitions}
              value={s.transition}
              onChange={(transition) => patch({ transition }, transition === 'titles' ? 'title' : 'chapter')}
            />
          </div>
          {s.transition !== 'none' && (
            <div>
              <span>分隔样式</span>
              <Select
                label="试排分隔样式"
                options={rules}
                value={s.rule}
                onChange={(rule) => patch({ rule }, 'chapter')}
              />
            </div>
          )}
          {chapter < 0 && <p>本稿尚无章节。把段落设为小标题即可看到章节分隔。</p>}
          <div>
            <span>主题装饰</span>
            <Switch
              label="试排主题装饰"
              checked={s.ornaments}
              onChange={(ornaments) => patch({ ornaments }, 'start')}
            />
          </div>
        </div>
      </section>
    </Modal>
  )
  return (
    <>
      {trial}
      {together && (
        <LayoutCompare
          article={{ ...article, settings: s, body }}
          rated={rated}
          sample={sample}
          onClose={() => showCompare(false)}
          onChoose={(layout, index) => {
            focus(-1)
            patch(layout, index < 0 ? 'start' : index)
            showCompare(false)
          }}
        />
      )}
    </>
  )
}
