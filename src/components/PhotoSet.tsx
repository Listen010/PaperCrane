import { imageUrl } from '../lib/assets'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  GripVertical,
  Images,
  LoaderCircle,
  Plus,
  Search,
  UploadCloud,
  X,
} from 'lucide-react'
import { useStudio } from '../studio'
import { useToday } from '../inspiration/Today'
import { assetKey, cleanCredits, pageOf, sourceNames } from '../inspiration/sources'
import { matchArticle, searchCards, type PhotoCard } from '../inspiration/match'
import { cardUrl, loadCard } from '../inspiration/stockClient'
import { imageNode, type Node } from '../content/article'
import { currentBlock, goTo } from '../lib/editor'
import { imageFile, readBlob } from '../lib/import'
import { saveArtwork } from '../lib/export'
import { errorText } from '../lib/store'
import { renderPhotos } from '../lib/render'
import { frames } from '../content/themes'
import {
  focusAt,
  makePhotos,
  photoOptions,
  photoLayouts,
  splitPhotos,
  maxPhotos,
  ratios,
  withPhotos,
  type PhotoOptions,
} from '../lib/photos'
import { IconButton, Modal, Select, Slider } from './ui'
import './photoSet.css'

const sample = ['hill', 'sea', 'dusk'].map((name) => imageNode('/art/' + name + '.jpg'))
function nearbyImages(blocks: Node[], index: number) {
  if (blocks[index]?.type !== 'image') return []
  let stop = index
  while (blocks[stop]?.type === 'image' && stop - index < maxPhotos) stop++
  return blocks.slice(index, stop)
}
const thumbnail = (p: Node) => p.attrs?.src as string
const keyOf = (p: Node) => cleanCredits(p.attrs?.credits).map(assetKey)
const keyIndex = (items: Node[], card: PhotoCard) => items.findIndex((i) => keyOf(i).includes(card.key))

export function PhotoSetDialog() {
  const { editor, article, apply, library, close, confirm, notify } = useStudio()
  const { cards } = useToday()
  const [{ index }] = useState(() => currentBlock(editor))
  const blocks = article.body.content ?? []
  const here = blocks[index]
  const editing = here?.type === 'photoSet'
  const nearby = nearbyImages(blocks, index)
  const [merge, mergeAt] = useState(false)
  const [items, set] = useState<Node[]>(() => (editing ? [...(here.content ?? [])] : []))
  const [active, select] = useState(0)
  const [opts, options] = useState(() => photoOptions(editing ? here.attrs : undefined))
  const [filter, change] = useState<'any' | 'photo' | 'art' | 'mine'>('any')
  const [query, search] = useState('')
  const [noCredit, onlyFree] = useState(false)
  const [limit, more] = useState(24)
  const [expanded, expand] = useState(false)
  const [busy, loading] = useState(false)
  const [error, report] = useState('')
  const [adjust, toggle] = useState(false)
  const [mobile, view] = useState(false)
  const [drag, dragging] = useState<number>()
  const input = useRef<HTMLInputElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const collection = useRef<HTMLDivElement>(null)
  const current = items[active]
  const currentSource = cleanCredits(current?.attrs?.credits)[0]
  const content = useMemo(() => {
    const matched = matchArticle(article, cards, { noCredit, limit: 4 })
    const suggestions = new Map(matched.flatMap((s) => s.choices.map((c) => [c.card.key, c.card] as const)))
    // Show a spread of relevant choices before repeating one motif.
    const all = [
      ...new Map(
        [...matched.map((s) => s.choices[0].card), ...suggestions.values(), ...cards].map((c) => [c.key, c]),
      ).values(),
    ]
    return { all, suggestions }
  }, [article, cards, noCredit])
  const list = useMemo(
    () =>
      searchCards(content.all, query, {
        noCredit,
        medium: filter === 'photo' || filter === 'art' ? filter : undefined,
      }),
    [content, query, noCredit, filter],
  )
  const own = useMemo(() => {
    const found: Node[] = []
    function walk(n: Node) {
      if (n.type === 'image') found.push(n)
      else n.content?.forEach(walk)
    }
    walk(article.body)
    const all = found.concat(
      [...library.uploads, ...library.packs.flatMap((p) => p.current.images)].map((p) =>
        imageNode(p.src, p.name, 100, p.credits),
      ),
    )
    return [...new Map(all.reverse().map((p) => [thumbnail(p), p])).values()].reverse()
  }, [article, library])
  const rendered = useMemo(
    () =>
      renderPhotos(
        { type: 'photoSet', attrs: opts, content: items.length ? items : sample },
        { expandSwipe: expanded },
        article.settings.color,
        article.settings,
      ),
    [opts, items, expanded, article.settings],
  )
  function patch(a: Partial<PhotoOptions>) {
    options((old) => ({ ...old, ...a }))
    expand(false)
  }
  function update(i: number, attrs: Record<string, unknown>) {
    set((old) => old.map((n, k) => (i === k ? { ...n, attrs: { ...n.attrs, ...attrs } } : n)))
  }
  function showItem(i: number) {
    select(i)
    const deck = frame.current?.querySelector<HTMLElement>('[tabindex]')
    if (deck) deck.scrollTo({ left: deck.clientWidth * 0.91 * i, behavior: 'smooth' })
  }
  function move(i: number, to: number) {
    if (to < 0 || to >= items.length || i === to) return
    const next = items.slice()
    next.splice(to, 0, ...next.splice(i, 1))
    set(next)
    showItem(to)
  }
  function remove(i: number) {
    set((old) => old.filter((_, j) => i !== j))
    select(Math.max(0, active >= i ? active - 1 : active))
    report('')
  }
  async function run(action: () => Promise<void>) {
    if (busy) return
    report('')
    loading(true)
    try {
      await action()
    } catch (e) {
      report(errorText(e))
    } finally {
      loading(false)
    }
  }
  function add(count: number, action: () => Promise<Node[]>) {
    if (!count || busy) return
    if (count + items.length > maxPhotos) {
      report('每组最多 12 张，请先移除部分图片')
      return
    }
    void run(async () => {
      const loaded = await action()
      set((old) => [...old, ...loaded])
      select(items.length)
      requestAnimationFrame(() => {
        collection.current?.lastElementChild?.scrollIntoView({ block: 'nearest' })
        showItem(items.length)
      })
    })
  }
  function files(list: FileList | null) {
    const all = Array.from(list ?? [])
    add(all.length, async () => {
      const result: Node[] = []
      for (const f of all) result.push(await imageFile(f))
      return result
    })
  }
  function choose(card: PhotoCard) {
    const i = keyIndex(items, card)
    if (i >= 0) {
      showItem(i)
      return
    }
    add(1, async () => [imageNode(await loadCard(card), card.label, 100, [card.source])])
  }
  const empty = here?.type === 'paragraph' && !here.content?.length
  const replace = editing || empty ? 1 : merge ? nearby.length : 0
  const at = replace ? index : index + 1
  function commit(split = false) {
    void run(async () => {
      const group = makePhotos(items, opts)
      const next = withPhotos(article, at, replace, split ? splitPhotos(group) : [group])
      await apply(next, split ? '拆为单图' : editing ? '更新组图' : merge ? '合并组图' : '插入组图')
      goTo(editor, at)
    })
  }
  function raster(insert = false) {
    void run(async () => {
      const group = makePhotos(items, opts)
      const title = (article.title || '图集').slice(0, 48) + '-拼图'
      if (
        insert &&
        !(await confirm(
          '合成静态图片',
          '图注会画进 JPG，横滑图集会纵向展开，动图只保留静态画面。插入后可撤销，但这张图不能再拆分。希望以后换图，请用可编辑组图。',
          '合成并插入',
        ))
      )
        return
      const { rasterGroup } = await import('../lib/mosaic')
      const { blob, assets, width, height } = await rasterGroup(group, article.settings)
      if (insert) {
        const alt = items
          .map((n) => n.attrs?.caption || n.attrs?.alt)
          .filter(Boolean)
          .join(' / ')
          .slice(0, 450)
        const picture = imageNode(await readBlob(blob), alt || title, 100, assets)
        picture.attrs = { ...picture.attrs, frame: 'none', corner: 0 }
        await apply(withPhotos(article, at, replace, [picture]), '合成为静态图片')
        goTo(editor, at)
      } else {
        const archive = await saveArtwork(blob, title, assets)
        notify('已下载 ' + width + ' × ' + height + ' 拼图' + (archive ? '与来源记录 ZIP' : ' JPG'))
      }
    })
  }
  function refresh() {
    more(24)
    frame.current?.scrollTo(0, 0)
  }
  const deck = opts.layout === 'swipe' && !expanded
  return (
    <Modal
      title={editing ? '编辑组图' : '拼图与横滑图集'}
      icon={Images}
      width={1056}
      close={() => {
        if (!busy) close()
      }}
      className={'photos-dialog' + (mobile ? ' show-device' : '')}
      footer={
        <>
          <button className="outline-btn device-switch" onClick={() => view(!mobile)}>
            {mobile ? '继续编辑' : '看预览'}
          </button>
          <span className={'photos-msg' + (error ? ' bad' : '')} role={error ? 'alert' : 'status'}>
            {error ||
              (busy
                ? '正在处理图片…'
                : items.length < 2
                  ? '至少选择 2 张图片'
                  : replace && merge
                    ? '将替换当前位置的 ' + nearby.length + ' 张单图'
                    : editing
                      ? '原图与署名随组图保存'
                      : '将作为一个可编辑的组图插入')}
          </span>
          {editing && (
            <button className="outline-btn" onClick={() => commit(true)} disabled={busy || items.length < 2}>
              拆为单图
            </button>
          )}
          <button className="primary" onClick={() => commit()} disabled={busy || items.length < 2}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}
            {editing ? '保存组图' : merge ? '合并组图' : '插入组图'}
          </button>
        </>
      }
    >
      <div
        className="photos-editor"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault()
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault()
            files(e.dataTransfer.files)
          }
        }}
      >
        <div className="photos-tools">
          <div className="photos-title">
            <b>选图 · {items.length} / 12</b>
            <div className="push" />
            {!!nearby.length && !items.length && (
              <button
                className="mini-link"
                disabled={busy}
                onClick={() => {
                  mergeAt(true)
                  set(nearby)
                }}
              >
                使用当前位置的 {nearby.length} 张图
              </button>
            )}
            {merge && (
              <button
                className="mini-link"
                disabled={busy}
                onClick={() => {
                  mergeAt(false)
                  set([])
                  select(0)
                }}
              >
                取消合并
              </button>
            )}
            <input
              type="file"
              hidden
              ref={input}
              multiple
              accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
              onChange={(e) => {
                files(e.target.files)
                e.target.value = ''
              }}
            />
            <button className="soft-btn" onClick={() => input.current?.click()} disabled={busy}>
              <UploadCloud size={16} />
              批量上传
            </button>
          </div>
          <div className="photos-filter">
            <div className="photos-search">
              <Search size={15} />
              <input
                value={query}
                placeholder="搜山水、亲子、旅行…"
                aria-label="搜索组图素材"
                onChange={(e) => {
                  search(e.target.value)
                  refresh()
                }}
              />
            </div>
            <Select
              label="组图来源"
              value={filter}
              onChange={(v) => {
                change(v)
                refresh()
              }}
              options={{ any: '全部配图', photo: '摄影', art: '插画', mine: '本文与上传' }}
            />
            {filter !== 'mine' && (
              <label>
                <input
                  type="checkbox"
                  checked={noCredit}
                  onChange={(e) => {
                    onlyFree(e.target.checked)
                    refresh()
                  }}
                />
                免署名
              </label>
            )}
          </div>
          <div className="photos-catalog" key={query + filter + noCredit}>
            {filter === 'mine'
              ? own
                  .filter((p) => String(p.attrs?.alt ?? '').includes(query))
                  .map((p, k) => {
                    const i = items.findIndex((t) => thumbnail(t) === thumbnail(p))
                    return (
                      <button
                        key={k}
                        disabled={busy}
                        aria-label={'加入组图 ' + (p.attrs?.alt || k + 1)}
                        aria-pressed={i >= 0}
                        onClick={() => (i >= 0 ? showItem(i) : add(1, async () => [p]))}
                      >
                        <img src={imageUrl(thumbnail(p))} alt={p.attrs?.alt ?? ''} loading="lazy" />
                        {i >= 0 && <b>{i + 1}</b>}
                      </button>
                    )
                  })
              : list.slice(0, limit).map((c) => {
                  const i = keyIndex(items, c)
                  return (
                    <button
                      key={c.key}
                      aria-pressed={i >= 0}
                      disabled={busy}
                      aria-label={'加入组图 ' + c.label}
                      title={c.label + ' · ' + c.source.license}
                      onClick={() => choose(c)}
                    >
                      <img src={cardUrl(c.source, true)} alt={c.label} loading="lazy" />
                      {i >= 0 ? (
                        <b>{i + 1}</b>
                      ) : content.suggestions.has(c.key) && !query ? (
                        <small>按文推荐</small>
                      ) : null}
                      {c.source.license.startsWith('CC-BY-') && <i>需署名</i>}
                    </button>
                  )
                })}
            {filter !== 'mine' && limit < list.length && (
              <button className="photos-more" onClick={() => more(limit + 36)}>
                <Plus size={15} />
                更多配图
              </button>
            )}
            <p>没有匹配的图片，可更换关键词或上传本机文件</p>
          </div>
          <div className="photos-title">
            <b>顺序与图注</b>
            <small>{items.length ? '拖动左侧手柄或点箭头调整' : '点击图片或将文件拖入此处'}</small>
          </div>
          <div className="photos-queue" ref={collection}>
            {!items.length && (
              <button className="photos-empty" onClick={() => input.current?.click()} disabled={busy}>
                <Images size={18} />
                可同时选择多个文件，保留原图比例或统一裁切
              </button>
            )}
            {items.map((p, i) => (
              <div
                className={'photo-row' + (i === active ? ' chosen' : '')}
                key={i}
                onDragOver={(e) => {
                  if (drag !== undefined) e.preventDefault()
                }}
                onDrop={(e) => {
                  if (drag !== undefined) {
                    e.preventDefault()
                    move(drag, i)
                    dragging(undefined)
                  }
                }}
              >
                <span
                  className="photo-grip"
                  draggable={!busy}
                  onDragStart={(e) => {
                    dragging(i)
                    e.dataTransfer.setData('text/plain', String(i + 1))
                  }}
                  onDragEnd={() => dragging(undefined)}
                >
                  <GripVertical size={15} />
                  {i + 1}
                </span>
                <button aria-label={'选择第 ' + (i + 1) + ' 张'} onClick={() => showItem(i)}>
                  <img src={imageUrl(thumbnail(p))} alt={p.attrs?.alt || ''} />
                </button>
                <input
                  placeholder={p.attrs?.alt || '添加图注（选填）'}
                  aria-label={'第 ' + (i + 1) + ' 张图注'}
                  maxLength={160}
                  value={p.attrs?.caption ?? ''}
                  onFocus={() => showItem(i)}
                  onChange={(e) => update(i, { caption: e.target.value })}
                />
                <IconButton
                  icon={Crop}
                  label={'调整第 ' + (i + 1) + ' 张取景'}
                  disabled={opts.ratio === '原图'}
                  active={adjust && active === i}
                  onClick={() => {
                    showItem(i)
                    toggle(!adjust || i !== active)
                  }}
                />
                <IconButton
                  icon={ArrowUp}
                  label={'上移第 ' + (i + 1) + ' 张'}
                  disabled={!i || busy}
                  onClick={() => move(i, i - 1)}
                />
                <IconButton
                  icon={ArrowDown}
                  label={'下移第 ' + (i + 1) + ' 张'}
                  disabled={i === items.length - 1 || busy}
                  onClick={() => move(i, i + 1)}
                />
                <IconButton
                  icon={X}
                  label={'移除第 ' + (i + 1) + ' 张'}
                  disabled={busy}
                  onClick={() => remove(i)}
                />
              </div>
            ))}
          </div>
          {current && adjust && opts.ratio !== '原图' && (
            <div className="photos-ranges">
              <Slider
                min={0}
                max={100}
                label="水平取景"
                value={focusAt(current.attrs?.focusX)}
                onChange={(focusX) => update(active, { focusX })}
              />
              <Slider
                min={0}
                max={100}
                label="垂直取景"
                value={focusAt(current.attrs?.focusY)}
                onChange={(focusY) => update(active, { focusY })}
              />
            </div>
          )}
          {currentSource && (
            <div className="photo-credit">
              第 {active + 1} 张 ·{' '}
              <a target="_blank" rel="noreferrer" href={pageOf(currentSource)}>
                {sourceNames[currentSource.provider]}
              </a>{' '}
              · {currentSource.maker || '作者未署名'} · {currentSource.license}
              {currentSource.license.startsWith('CC-BY-') ? '，图下自动署名，请保留' : '，免署名'}
            </div>
          )}
          <div className="photos-title">
            <b>版式</b>
            <div className="push" />
            <Select
              label="组图相框"
              options={{ '': '跟随模板', ...frames }}
              value={opts.frame ?? ''}
              onChange={(frame) => patch({ frame: frame || undefined })}
            />
            <Select<PhotoOptions['ratio']>
              label="组图裁切比例"
              value={opts.ratio}
              options={Object.fromEntries(ratios.map((r) => [r, r])) as Record<PhotoOptions['ratio'], string>}
              onChange={(ratio) => patch({ ratio })}
            />
          </div>
          <div className="photos-formats">
            {photoLayouts.map(([key, label]) => (
              <button key={key} aria-pressed={key === opts.layout} onClick={() => patch({ layout: key })}>
                <span className={'photos-icon ' + key}>
                  {Array.from({ length: key === 'grid' ? 6 : key === 'pair' ? 4 : 3 }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                {label}
              </button>
            ))}
          </div>
          <div className="photos-ranges">
            <Slider
              label="间隙"
              min={0}
              max={24}
              value={opts.gutter}
              onChange={(gutter) => patch({ gutter })}
            />
            <Slider
              label="圆角"
              min={0}
              max={40}
              value={opts.radius}
              onChange={(radius) => patch({ radius })}
            />
          </div>
        </div>
        <aside className="photos-device">
          <div className="photos-title">
            <b>{items.length ? '组图预览' : '示意图 · 不会插入正文'}</b>
            <div className="push" />
            {deck && (
              <>
                <IconButton
                  label="上张"
                  icon={ChevronLeft}
                  onClick={() =>
                    frame.current?.querySelector('[tabindex]')?.scrollBy({ left: -270, behavior: 'smooth' })
                  }
                />
                <IconButton
                  label="下张"
                  icon={ChevronRight}
                  onClick={() =>
                    frame.current?.querySelector('[tabindex]')?.scrollBy({ left: 270, behavior: 'smooth' })
                  }
                />
              </>
            )}
          </div>
          <div className="photos-view" style={{ background: article.settings.page }} ref={frame}>
            <div dangerouslySetInnerHTML={{ __html: rendered }} />
          </div>
          {items.length >= 2 && (
            <div className="photo-export">
              <button
                className="soft-btn"
                disabled={busy}
                onClick={() => raster()}
                title="下载本地合成的静态 JPG，带来源时附在 ZIP 内"
              >
                <Download size={14} />
                下载拼图
              </button>
              <button className="mini-link" disabled={busy} onClick={() => raster(true)}>
                合成为单图
              </button>
            </div>
          )}
          {opts.layout === 'swipe' ? (
            <>
              <label>
                <input type="checkbox" checked={expanded} onChange={(e) => expand(e.target.checked)} />{' '}
                查看静态兼容版
              </label>
              <p>平台可能过滤滑动样式，可从复制菜单改用静态版。长图、打印和微信草稿会展开全部原图。</p>
            </>
          ) : (
            <p>
              插入组图后仍能调整。合成 JPG 会固定图注与取景，动图仅保留静态画面。带来源的下载会附授权记录。
            </p>
          )}
        </aside>
      </div>
    </Modal>
  )
}
