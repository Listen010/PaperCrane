import { imageUrl } from '../lib/assets'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Download,
  ImagePlus,
  Layers,
  Square,
  Trash2,
  Type,
  Upload,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  Files,
} from 'lucide-react'
import { strToU8, zipSync } from 'fflate'
import { updateMeta } from '../lib/editor'
import { useStudio } from '../studio'
import { fontLabels, themes, byTheme } from '../content/themes'
import { imageNode, uid } from '../content/article'
import { errorText } from '../lib/store'
import { sourceCredits, formatCredits } from '../inspiration/credits'
import { imageFile } from '../lib/import'
import { imagesOf } from '../lib/render'
import { download, filename, saveArtwork } from '../lib/export'
import {
  paintCover,
  prepareCover,
  heightOf,
  W,
  looks,
  styleCover,
  personalize,
  sizeOrder,
  coverCredits,
  designFile,
  readCover,
  createLayer,
  sizes,
  type Layer,
  type CoverRecipe,
  type CoverProject,
  type Box,
} from '../lib/cover'
import { ColorField, IconButton, Modal, Select, Slider, Switch } from './ui'
import './cover.css'

const alignOptions = { left: '左对齐', center: '居中', right: '右对齐' }
const fields = { fixed: '固定文字', title: '跟随文章标题', author: '跟随作者', date: '跟随日期' }
const nameFor = { '235': 'cover-235', '178': 'banner-169', '75': 'poster-34', '100': 'square-11' }
function jpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('封面生成失败'))), 'image/jpeg', 0.95),
  )
}
export function Cover({ fromArticle = false }: { fromArticle?: boolean } = {}) {
  const { article, close, library, saveLibrary, insert, editor, notify, session, confirm } = useStudio()
  const draft = session.draft.id
  const designs = library.designs ?? []
  const saved = fromArticle ? undefined : designs.find((x) => x.draft === draft)
  const [design, paint] = useState<CoverRecipe>(() => {
    if (saved) return personalize(saved.design, article)
    const bg =
      (fromArticle && article.cover ? article.cover : undefined) ??
      imagesOf(article.body).find((s) => !/^https:/i.test(s)) ??
      byTheme(article.settings.theme).art
    return {
      ...styleCover(article, 'center'),
      choice: '235',
      bg,
      credits: sourceCredits(article, library, bg),
      focusX: 50,
      focusY: 50,
    }
  })
  const { layers, choice, paper, bg, shade, focusX, focusY } = design
  const height = heightOf(choice)
  const titleLayer = (v: CoverRecipe) =>
    (v.selected != null ? v.layers[v.selected]?.id : undefined) ??
    v.layers.find((l) => l.bind === 'title')?.id ??
    v.layers.find((l) => l.type === 'text')?.id ??
    v.layers.at(-1)?.id ??
    ''
  const [id, select] = useState(() => titleLayer(design))
  const [currentId, loaded] = useState(saved?.id ?? '')
  const [name, rename] = useState(saved?.name ?? (article.title.slice(0, 24) || '我的封面'))
  const [saveWithCover, autosave] = useState(true)
  const [problem, report] = useState('')
  const [note, tell] = useState(saved ? '已恢复本篇的图层设计' : '')
  const [working, busy] = useState(true)
  const [packing, pack] = useState(false)
  const [overview, compare] = useState(false)
  const [guide, showGuide] = useState(false)
  const current = layers.find((l) => l.id === id)
  const ref = useRef<HTMLCanvasElement>(null)
  const minis = useRef(new Map<string, HTMLCanvasElement>())
  const upload = useRef<HTMLInputElement>(null)
  const projectFile = useRef<HTMLInputElement>(null)
  const mode = useRef<'bg' | 'photo'>('bg')
  const images = useRef(new Map<string, HTMLImageElement>())
  const rects = useRef<Box[]>([])
  const drag = useRef<{ x: number; y: number; id: string; ox: number; oy: number } | undefined>(undefined)
  const [selection, box] = useState<Box>()
  const back = useRef<CoverRecipe[]>([]),
    forward = useRef<CoverRecipe[]>([])
  const merge = useRef({ key: '', at: 0 })
  function edit(values: Partial<CoverRecipe>, key = '') {
    if (values.layers || values.bg !== undefined || values.credits) {
      try {
        coverCredits({ ...design, ...values })
      } catch (err) {
        report(errorText(err))
        return
      }
    }
    if (!key || merge.current.key !== key || Date.now() - merge.current.at > 550) {
      back.current = [...back.current.slice(-29), design]
    }
    merge.current = { key, at: Date.now() }
    forward.current = []
    tell('')
    report('')
    paint((prev) => ({ ...prev, ...values }))
  }
  function restore(d: CoverRecipe) {
    paint(d)
    select(titleLayer(d))
    merge.current = { key: '', at: 0 }
    tell('')
    report('')
  }
  function undo(redo = false) {
    const source = redo ? forward : back,
      target = redo ? back : forward
    const prev = source.current.pop()
    if (!prev) return
    target.current.push(design)
    restore(prev)
  }
  function load(d: CoverRecipe, projectName: string, sourceId = '') {
    edit(d)
    select(titleLayer(d))
    loaded(sourceId)
    rename(projectName || '我的封面')
    compare(false)
  }
  const changeBG = (src: string) =>
    edit({
      bg: src,
      credits: sourceCredits(article, library, src),
      focusX: 50,
      focusY: 50,
      ...(!src ? { shade: 0 } : {}),
    })
  const patch = (data: Partial<Layer>, target = id) =>
    edit(
      { layers: layers.map((item) => (item.id === target ? { ...item, ...data } : item)) },
      target + Object.keys(data).join(),
    )
  const add = (layer: Layer) => {
    if (layers.length >= 80) {
      report('单份设计最多 80 层')
      return
    }
    edit({ layers: [...layers, layer] })
    select(layer.id)
  }
  const move = (step: number) => {
    const list = [...layers],
      from = layers.findIndex((l) => l.id === id)
    if (from < 0 || from + step < 0 || from + step >= layers.length) return
    list.splice(from + step, 0, ...list.splice(from, 1))
    edit({ layers: list })
  }
  useEffect(() => {
    let stopped = false
    async function draw() {
      busy(true)
      await prepareCover(design, images.current)
      if (stopped) return
      if (ref.current) {
        const bounds = paintCover(ref.current, design, images.current)
        rects.current = bounds
        box(bounds.find((r) => r.id === id))
      }
      if (overview)
        for (const [key, canvas] of minis.current)
          paintCover(canvas, design, images.current, heightOf(key), 0.5)
      busy(false)
    }
    draw().catch((e) => {
      if (!stopped) {
        report(errorText(e))
        busy(false)
      }
    })
    return () => {
      stopped = true
    }
  }, [design, id, overview])
  const focused = () => ({ ...design, selected: layers.findIndex((l) => l.id === id) })
  async function storeDesign(forArticle = false) {
    if (!name.trim()) throw Error('请填写封面设计名称')
    const same = designs.find((x) => x.id === currentId)
    const replace =
      same && (!same.draft || same.draft === draft) && name.trim() === same.name ? same : undefined
    const item: CoverProject = {
      name: name.trim(),
      id: replace?.id ?? uid(),
      design: focused(),
      ...(forArticle || replace?.draft ? { draft } : {}),
    }
    if (!replace && designs.length >= 60) throw Error('本机已保存 60 份封面设计，请先清理不再需要的设计')
    await saveLibrary({
      designs: [
        item,
        ...designs
          .filter((x) => x.id !== item.id)
          .map((x) => (item.draft && x.draft === draft ? { ...x, draft: undefined } : x)),
      ],
    })
    loaded(item.id)
    tell('已保存为本机设计「' + item.name + '」')
  }
  async function removeDesign() {
    const item = designs.find((x) => x.id === currentId)
    if (
      !item ||
      !(await confirm('移除本机设计', '移除「' + item.name + '」后，已生成的封面会保留。', '移除'))
    )
      return
    await saveLibrary({ designs: designs.filter((x) => x.id !== item.id) })
    loaded('')
    tell('已移除设计，当前画布仍可编辑。')
  }
  async function execute(fn: () => Promise<void>) {
    if (packing) return
    pack(true)
    report('')
    tell('')
    try {
      await fn()
    } catch (e) {
      report(errorText(e))
    } finally {
      pack(false)
    }
  }
  async function importProject(f: File) {
    if (f.size > 24 * 1024 * 1024) throw Error('封面工程超过 24 MiB')
    const { name, design } = readCover(JSON.parse(await f.text()))
    await prepareCover(design, images.current)
    load(design, name)
    tell('已导入原始设计，可继续修改各图层。')
  }
  async function series() {
    const record = strToU8(JSON.stringify(designFile(name, focused())))
    if (record.byteLength > 24 * 1024 * 1024) throw Error('设计工程超过 24 MiB，请先压缩原图')
    const pack: Record<string, Uint8Array> = { 'design.pccover.json': record }
    const canvas = document.createElement('canvas')
    for (const key of sizeOrder) {
      paintCover(canvas, design, images.current, heightOf(key))
      pack[nameFor[key] + '.jpg'] = new Uint8Array(await (await jpeg(canvas)).arrayBuffer())
    }
    const credits = formatCredits([
      { files: Object.values(nameFor).map((v) => v + '.jpg'), assets: coverCredits(design) },
    ])
    pack['readme.txt'] = strToU8(
      '解压后，在「布局 → 自由设计封面 → 导入工程」打开 design.pccover.json。工程含原图和文字，转发前请核实授权及隐私。四张图片均由相同图层按画幅重新排版。' +
        (credits ? '\n\n' + credits : ''),
    )
    if (credits) pack['credits.txt'] = strToU8(credits)
    download(
      new Blob([zipSync(pack, { level: 1 }) as BlobPart], { type: 'application/zip' }),
      filename(name) + '-封面套图.zip',
    )
    tell('已导出 4 张封面与可编辑工程。')
  }
  const act = (kind: 'article' | 'download' | 'cover') =>
    execute(async () => {
      const canvas = document.createElement('canvas')
      paintCover(canvas, design, images.current)
      const src = canvas.toDataURL('image/jpeg', 0.95)
      const output = filename(article.title).slice(0, 74) + '-封面'
      const credits = coverCredits(design)
      if (kind === 'download') {
        const archived = await saveArtwork(await jpeg(canvas), output, credits)
        tell(archived ? '已下载封面与来源 ZIP，请按说明保留署名。' : '已下载当前尺寸的封面。')
        return
      }
      if (kind === 'cover') {
        if (saveWithCover) await storeDesign(true)
        updateMeta(editor, { cover: src, coverCredits: credits }, true)
        close()
        notify(saveWithCover ? '已设为封面，重新打开可继续改图层' : '已设为本篇封面', '撤销', () =>
          editor.commands.undo(),
        )
        return
      }
      await saveLibrary({ uploads: [{ src, name: output, credits }, ...library.uploads].slice(0, 60) })
      close()
      insert([imageNode(src, output, 100, credits)])
    })
  const file = async (f: File) =>
    execute(async () => {
      const src = (await imageFile(f)).attrs!.src
      if (mode.current === 'bg') changeBG(src)
      else add(createLayer('photo', src))
    })
  const blocked = working || packing
  const assets = [
    ...new Set([
      ...(article.cover ? [article.cover] : []),
      ...imagesOf(article.body),
      ...library.uploads.map((p) => p.src),
      ...library.packs.flatMap((p) => p.current.images.map((x) => x.src)),
      ...themes.map((t) => t.art),
    ]),
  ].filter((x) => !/^https:/i.test(x))
  return (
    <Modal
      title="自由设计封面"
      icon={Layers}
      width={1060}
      close={close}
      className="cover-dialog"
      footer={
        <>
          <span className={'foot-status' + (problem ? ' error-text' : '')}>
            {problem ||
              note ||
              (overview
                ? '套图含原图工程和来源，分享前请核对隐私与授权。'
                : W + ' × ' + height + ' px · 可拖动图层')}
          </span>
          <div className="push" />
          <button className="outline-btn cover-set" onClick={() => compare(!overview)}>
            {overview ? '回到画布' : '多尺寸预览'}
          </button>
          <button className="outline-btn" disabled={blocked} onClick={() => act('article')}>
            插入正文
          </button>
          <button className="outline-btn" disabled={blocked} onClick={() => act('cover')}>
            设为封面
          </button>
          <button
            className="primary"
            disabled={blocked}
            onClick={() => (overview ? execute(series) : act('download'))}
          >
            <Download size={16} />
            {overview ? '导出套图' : '下载封面'}
          </button>
        </>
      }
    >
      <div className="design-view">
        <div className="cover-actions">
          <Select label="封面尺寸" options={sizes} value={choice} onChange={(choice) => edit({ choice })} />
          <IconButton
            label="撤销封面操作"
            icon={Undo2}
            disabled={!back.current.length}
            onClick={() => undo()}
          />
          <IconButton
            label="恢复封面操作"
            icon={Redo2}
            disabled={!forward.current.length}
            onClick={() => undo(true)}
          />
          <div className="push" />
          <button onClick={() => add(createLayer('text', '添加文字'))}>
            <Type size={15} />
            文字
          </button>
          <button onClick={() => add(createLayer('box', '', article.settings.accent))}>
            <Square size={15} />
            色块
          </button>
          <button
            onClick={() => {
              mode.current = 'photo'
              upload.current?.click()
            }}
          >
            <ImagePlus size={15} />
            图片
          </button>
        </div>
        <div className="design-presets">
          {looks.map(([key, label]) => (
            <button
              key={key}
              title={'套用' + label}
              onClick={() => {
                const styled = styleCover(article, key)
                edit(styled)
                select(styled.layers.find((l) => l.bind === 'title')?.id ?? '')
              }}
            >
              {label}
            </button>
          ))}
          {!overview && choice === '235' && (
            <button
              aria-pressed={guide}
              title="查看分享方图和订阅标题的模拟位置，不写入成图"
              onClick={() => showGuide(!guide)}
            >
              裁切参考线
            </button>
          )}
        </div>
        {overview ? (
          <div className="size-grid">
            {sizeOrder.map((key) => (
              <button
                className={'preview-' + key}
                key={key}
                aria-label={'编辑' + sizes[key]}
                aria-pressed={choice === key}
                onClick={() => {
                  edit({ choice: key })
                  compare(false)
                }}
              >
                <canvas
                  ref={(el) => {
                    if (el) minis.current.set(key, el)
                    else minis.current.delete(key)
                  }}
                />
                <span>
                  {sizes[key]} · {W} × {heightOf(key)}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="cover-stage">
            <div
              className="cover-surface"
              style={{
                aspectRatio: W / height,
                width: 'min(100%, ' + (Math.min(390, innerHeight * 0.47) * W) / height + 'px)',
              }}
            >
              <canvas
                width={W}
                height={height}
                ref={ref}
                onPointerDown={(e) => {
                  const r = e.currentTarget.getBoundingClientRect()
                  const x = ((e.clientX - r.left) * W) / r.width,
                    y = ((e.clientY - r.top) * height) / r.height
                  const b = rects.current.findLast(
                    (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height,
                  )
                  if (!b) {
                    select('')
                    return
                  }
                  const layer = layers.find((item) => item.id === b.id)!
                  select(b.id)
                  drag.current = { x, y, id: b.id, ox: layer.x, oy: layer.y }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const d = drag.current
                  if (!d) return
                  const r = e.currentTarget.getBoundingClientRect()
                  const x = ((e.clientX - r.left) * W) / r.width,
                    y = ((e.clientY - r.top) * height) / r.height
                  const fix = (value: number) => Math.min(100, Math.max(0, Math.round(value * 10) / 10))
                  patch(
                    { x: fix(d.ox + ((x - d.x) * 100) / W), y: fix(d.oy + ((y - d.y) * 100) / height) },
                    d.id,
                  )
                }}
                onLostPointerCapture={() => {
                  drag.current = undefined
                }}
                onPointerUp={() => {
                  drag.current = undefined
                }}
              />
              {guide && choice === '235' && (
                <div className="cover-guide" aria-hidden="true">
                  <i>分享方图</i>
                  <span>订阅消息标题区域 · 仅供参考</span>
                </div>
              )}
              {selection && (
                <div
                  className="selection"
                  style={{
                    top: (selection.y * 100) / height + '%',
                    left: (selection.x * 100) / W + '%',
                    width: (selection.width * 100) / W + '%',
                    height: (selection.height * 100) / height + '%',
                  }}
                />
              )}
            </div>
          </div>
        )}
        <div className="bg-list">
          <button
            onClick={() => {
              mode.current = 'bg'
              upload.current?.click()
            }}
          >
            <Upload size={18} />
            背景图
          </button>
          <button
            aria-pressed={!bg}
            onClick={() => {
              changeBG('')
            }}
          >
            纯色
          </button>
          {assets.map((src, i) => (
            <button aria-pressed={bg === src} key={i} onClick={() => changeBG(src)}>
              <img src={imageUrl(src)} alt={'背景 ' + (i + 1)} />
            </button>
          ))}
          <input
            type="file"
            hidden
            ref={upload}
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              if (e.target.files?.[0]) void file(e.target.files[0])
              e.target.value = ''
            }}
          />
        </div>
      </div>
      <div className="layer-list">
        <div className="design-saves">
          <div className="between">
            <b>封面设计</b>
            <button className="mini-link" disabled={blocked} onClick={() => projectFile.current?.click()}>
              <FolderOpen size={14} />
              导入工程
            </button>
            <input
              hidden
              aria-label="导入封面工程"
              ref={projectFile}
              type="file"
              accept=".json"
              onChange={(ev) => {
                const f = ev.target.files?.[0]
                ev.target.value = ''
                if (f) void execute(() => importProject(f))
              }}
            />
          </div>
          {designs.length > 0 && (
            <div className="design-row">
              <select
                value={currentId}
                aria-label="我的封面设计"
                onChange={(e) => {
                  const item = designs.find((x) => x.id === e.target.value)
                  if (item) {
                    load(personalize(item.design, article), item.name, item.id)
                    tell('已套用设计，绑定的文字随本篇更新。')
                  } else loaded('')
                }}
              >
                <option value="">我的设计（{designs.length}）</option>
                {designs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <IconButton
                label="删除本机封面设计"
                icon={Trash2}
                disabled={!currentId || blocked}
                onClick={() => execute(removeDesign)}
              />
            </div>
          )}
          <div className="design-row">
            <input
              value={name}
              placeholder="设计名称"
              aria-label="封面设计名称"
              maxLength={48}
              onChange={(e) => rename(e.target.value)}
            />
            <button
              className="soft-btn"
              disabled={blocked || !name.trim()}
              onClick={() => execute(() => storeDesign())}
            >
              <Save size={14} />
              存设计
            </button>
          </div>
          <label>
            <input type="checkbox" checked={saveWithCover} onChange={(e) => autosave(e.target.checked)} />
            设为封面时保留可编辑设计（本机）
          </label>
          {coverCredits(design).some((c) => c.license.startsWith('CC-BY-')) && (
            <small>本图需要署名。设为封面或插入正文会附带来源，下载时会一并打包来源与许可。</small>
          )}
        </div>
        <h3>图层</h3>
        {layers.toReversed().map((l) => (
          <button key={l.id} aria-pressed={l.id === id} onClick={() => select(l.id)}>
            <span>{l.type === 'photo' ? '图片' : l.type === 'box' ? '色块' : l.value || '文字'}</span>
          </button>
        ))}
        <div className="layer-controls">
          {current && (
            <>
              <div className="between">
                <b>所选图层</b>
                <div>
                  <IconButton label="上移图层" icon={ArrowUp} onClick={() => move(1)} />
                  <IconButton label="下移图层" icon={ArrowDown} onClick={() => move(-1)} />
                  <IconButton
                    label="删除图层"
                    icon={Trash2}
                    onClick={() => {
                      edit({ layers: layers.filter((l) => l.id !== id) })
                      select('')
                    }}
                  />
                </div>
              </div>
              {current.type === 'text' && (
                <>
                  <textarea
                    className="textarea"
                    maxLength={250}
                    aria-label="封面文字"
                    value={current.value}
                    onChange={(e) => patch({ value: e.target.value, bind: undefined })}
                  />
                  <Select
                    label="图层文字来源"
                    value={current.bind ?? 'fixed'}
                    options={fields}
                    onChange={(v) =>
                      patch(v === 'fixed' ? { bind: undefined } : { bind: v, value: article[v] })
                    }
                  />
                  <div className="between">
                    <Select
                      label="封面字体"
                      options={fontLabels}
                      value={current.font}
                      onChange={(font) => patch({ font })}
                    />
                    <Select
                      label="封面对齐"
                      value={current.align}
                      options={alignOptions}
                      onChange={(align) => patch({ align })}
                    />
                  </div>
                  <div className="between">
                    加粗
                    <Switch label="封面加粗" checked={current.bold} onChange={(bold) => patch({ bold })} />
                  </div>
                </>
              )}
              {current.type !== 'photo' && (
                <ColorField label="图层颜色" value={current.ink} onChange={(ink) => patch({ ink })} />
              )}
              <Slider
                label={current.type === 'text' ? '字号' : '宽度'}
                min={5}
                max={current.type === 'text' ? 160 : 120}
                value={current.size}
                onChange={(size) => patch({ size })}
              />
              {current.type === 'box' && (
                <Slider
                  label="高度"
                  min={1}
                  max={120}
                  value={current.height}
                  onChange={(height) => patch({ height })}
                />
              )}
              <Slider
                label="不透明度"
                min={5}
                max={100}
                value={current.opacity}
                onChange={(opacity) => patch({ opacity })}
              />
            </>
          )}
          <h3>背景</h3>
          {!bg && <ColorField label="背景色" value={paper} onChange={(paper) => edit({ paper }, 'paper')} />}
          <Slider
            label="遮罩浓度"
            min={0}
            max={85}
            value={shade}
            onChange={(shade) => edit({ shade }, 'shade')}
          />
          {!!bg && (
            <>
              <Slider
                label="水平取景"
                min={0}
                max={100}
                value={focusX}
                onChange={(focusX) => edit({ focusX }, 'x')}
              />
              <Slider
                label="垂直取景"
                min={0}
                max={100}
                value={focusY}
                onChange={(focusY) => edit({ focusY }, 'y')}
              />
            </>
          )}
          <button className="soft-btn wide" disabled={blocked} onClick={() => execute(series)}>
            <Files size={14} />
            导出四种尺寸和工程
          </button>
          <p className="design-hint">工程文件含所选原图、文字与图层。导出后可导入继续编辑。</p>
        </div>
      </div>
    </Modal>
  )
}
