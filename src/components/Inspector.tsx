import { imageUrl } from '../lib/assets'
import { useState, type ReactNode } from 'react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronRight,
  RefreshCcw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { copyImage, saveImage } from '../lib/export'
import { cleanCredits, pageOf, sourceNames } from '../inspiration/sources'
import { useStudio } from '../studio'
import {
  bodyCards,
  byTheme,
  fontLabels,
  frames,
  headings,
  palette,
  quotes,
  rules,
  titleCards,
  transitions,
  type Alignment,
} from '../content/themes'
import { applySuite, currentBlock, patchBlock } from '../lib/editor'
import { IconButton, Select, Slider, Stepper, Switch, ColorField, Swatches } from './ui'
export function Alignments({
  value,
  change,
  image = false,
}: {
  value: string
  change: (v: Alignment) => void
  image?: boolean
}) {
  const items = [
    ['left', '左对齐', AlignLeft],
    ['center', '居中对齐', AlignCenter],
    ['right', '右对齐', AlignRight],
    ['justify', '两端对齐', AlignJustify],
  ] as const
  return (
    <div className="alignments">
      {items.slice(0, image ? 3 : 4).map(([id, label, icon]) => (
        <IconButton
          key={label}
          size={16}
          label={label}
          icon={icon}
          active={value === id}
          onClick={() => change(id)}
        />
      ))}
    </div>
  )
}
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="option-row">
      <span>{label}</span>
      {children}
    </div>
  )
}
function Group({
  label,
  children,
  initial = true,
}: {
  label: string
  children: ReactNode
  initial?: boolean
}) {
  const [expanded, set] = useState(initial)
  return (
    <section className="option-group">
      <button className="group-title" onClick={() => set(!expanded)} aria-expanded={expanded}>
        {label}
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>
      {expanded && <div className="group-options">{children}</div>}
    </section>
  )
}
function AllOptions() {
  const {
    article: { settings: s },
    update,
    notify,
    editor,
    open,
  } = useStudio()
  const reset = () => {
    applySuite(editor, byTheme(s.theme).settings)
    notify('已恢复模板默认值', '撤销', () => editor.commands.undo())
  }
  return (
    <>
      <section className="option-group accent">
        <div className="group-title">
          主题色
          <button className="mini-link" onClick={reset} title="重置全文样式">
            <RotateCcw size={13} />
            重置
          </button>
        </div>
        <Swatches value={s.accent} colors={palette} onChange={(accent) => update({ accent })} />
      </section>
      <Group label="卡片与装饰">
        <Row label="主标题">
          <Select
            label="主标题卡片"
            value={s.titleCard}
            options={titleCards}
            onChange={(titleCard) => update({ titleCard })}
          />
        </Row>
        <Row label="章节卡片">
          <Select
            label="章节标题卡片"
            value={s.chapterCard}
            options={titleCards}
            onChange={(chapterCard) => update({ chapterCard })}
          />
        </Row>
        <Row label="标题条">
          <Select
            label="小标题样式"
            value={s.heading}
            options={headings}
            onChange={(heading) =>
              update({
                heading,
                ...(s.numbering === 'none' &&
                  ['number', 'badge', 'circle'].includes(heading) && { numbering: 'decimal' as const }),
              })
            }
          />
        </Row>
        <Row label="正文卡片">
          <Select
            label="正文卡片"
            value={s.bodyCard}
            options={bodyCards}
            onChange={(bodyCard) => update({ bodyCard })}
          />
        </Row>
        <Row label="图片相框">
          <Select
            label="图片相框"
            value={s.imageFrame}
            options={frames}
            onChange={(imageFrame) => update({ imageFrame })}
          />
        </Row>
        <Row label="自动分隔">
          <Select
            label="自动分隔"
            value={s.transition}
            options={transitions}
            onChange={(transition) => update({ transition })}
          />
        </Row>
        <Row label="分隔样式">
          <Select label="分割线样式" value={s.rule} options={rules} onChange={(rule) => update({ rule })} />
        </Row>
      </Group>
      <Group label="正文排版">
        <Row label="字体">
          <Select
            label="正文字体"
            value={s.font}
            options={fontLabels}
            onChange={(font) => update({ font })}
          />
        </Row>
        <Row label="字号">
          <Stepper label="正文字号" min={12} max={26} value={s.size} onChange={(size) => update({ size })} />
        </Row>
        <Row label="字色">
          <ColorField label="正文字色" value={s.color} onChange={(color) => update({ color })} />
        </Row>
        <Row label="对齐">
          <Alignments value={s.align} change={(align) => update({ align })} />
        </Row>
        <Row label="首行缩进">
          <Switch label="首行缩进" checked={s.indent} onChange={(indent) => update({ indent })} />
        </Row>
      </Group>
      <Group label="间距设置">
        <Slider
          label="行高"
          min={1.1}
          max={3}
          step={0.05}
          value={s.leading}
          onChange={(leading) => update({ leading })}
        />
        <Slider
          label="字间距"
          min={0}
          max={5}
          step={0.1}
          value={s.tracking}
          onChange={(tracking) => update({ tracking })}
        />
        <Slider
          label="段间距"
          min={0}
          max={50}
          value={s.spacing}
          onChange={(spacing) => update({ spacing })}
        />
        <Slider label="两侧边距" min={0} max={36} value={s.inset} onChange={(inset) => update({ inset })} />
      </Group>
      <Group label="图片样式">
        <Slider
          label="图片圆角"
          min={0}
          max={40}
          value={s.radius}
          onChange={(radius) => update({ radius })}
        />
        <Slider
          label="图片间距"
          min={0}
          max={48}
          value={s.imageGap}
          onChange={(imageGap) => update({ imageGap })}
        />
      </Group>
      <Group label="标题与装饰" initial={false}>
        <Row label="主标题">
          <Select
            label="标题字体"
            value={s.titleFont}
            options={fontLabels}
            onChange={(titleFont) => update({ titleFont })}
          />
        </Row>
        <Row label="标题位置">
          <Select
            label="标题位置"
            value={s.titleAlign}
            options={{ left: '居左', center: '居中' }}
            onChange={(titleAlign) => update({ titleAlign })}
          />
        </Row>
        <Row label="标题字号">
          <Stepper
            label="小标题字号"
            min={15}
            max={34}
            value={s.headingSize}
            onChange={(headingSize) => update({ headingSize })}
          />
        </Row>
        <Row label="章节编号">
          <Select
            label="章节编号"
            value={s.numbering}
            options={{ decimal: '01, 02, 03', chinese: '一、二、三', letter: 'A, B, C', none: '关闭序号' }}
            onChange={(numbering) => update({ numbering })}
          />
        </Row>
        <Row label="引用">
          <Select label="引用样式" value={s.quote} options={quotes} onChange={(quote) => update({ quote })} />
        </Row>
        <Row label="背景色">
          <ColorField label="文章背景色" value={s.page} onChange={(page) => update({ page })} />
        </Row>
      </Group>
      <button className="soft-btn wide" onClick={() => open('newTemplate')}>
        保存当前样式
      </button>
    </>
  )
}
function PartOptions() {
  const {
    editor,
    article: { settings: s },
    upload,
    open,
    show,
    perform,
  } = useStudio()
  const { node, index } = currentBlock(editor)
  const attrs = node.attrs
  const patch = (a: Record<string, unknown>) => patchBlock(editor, a)
  const frameOptions = { '': '跟随模板', ...frames }
  if (node.type.name === 'photoSet')
    return (
      <Group label={'组图 · ' + node.childCount + ' 张'}>
        <Row label="相框">
          <Select
            label="组图相框"
            options={frameOptions}
            value={attrs.frame ?? ''}
            onChange={(frame) => patch({ frame: frame || null })}
          />
        </Row>
        <button className="soft-btn wide" onClick={() => open('photos')}>
          编辑组图
        </button>
        <Slider
          label="间隙"
          min={0}
          max={24}
          value={attrs.gutter ?? 6}
          onChange={(gutter) => patch({ gutter })}
        />
        <Slider
          label="圆角"
          min={0}
          max={40}
          value={attrs.radius ?? 6}
          onChange={(radius) => patch({ radius })}
        />
      </Group>
    )
  if (editor.isActive('image')) {
    const a = editor.getAttributes('image')
    const image = (attrs: Record<string, unknown>) => editor.commands.updateAttributes('image', attrs)
    return (
      <Group label="所选图片">
        <img className="image-preview" src={imageUrl(a.src)} alt={a.alt ?? ''} />
        <div className="picture-actions">
          <button onClick={() => upload(true)}>
            <RefreshCcw size={15} />
            替换
          </button>
          <button onClick={() => editor.chain().focus().deleteSelection().run()}>
            <Trash2 size={15} />
            删除
          </button>
        </div>
        {!/^https:/i.test(a.src) && (
          <div className="picture-actions">
            <button onClick={() => perform(() => copyImage(a.src), '图片已复制，可单独粘贴到公众号')}>
              复制图片
            </button>
            <button onClick={() => perform(() => saveImage(a.src, a.alt || '配图'), '已下载')}>
              下载图片
            </button>
          </div>
        )}
        <Row label="对齐">
          <Alignments image value={a.textAlign || 'center'} change={(textAlign) => image({ textAlign })} />
        </Row>
        <Row label="相框">
          <Select
            label="局部相框"
            options={frameOptions}
            value={a.frame ?? ''}
            onChange={(frame) => image({ frame: frame || null })}
          />
        </Row>
        <Slider
          label="宽度 (%)"
          min={5}
          max={100}
          value={a.percent ?? 100}
          onChange={(percent) => image({ percent })}
        />
        <Slider
          label="圆角"
          min={0}
          max={60}
          value={a.corner ?? s.radius}
          onChange={(corner) => image({ corner })}
        />
        <Slider
          label="下间距"
          min={0}
          max={48}
          value={a.gap ?? s.imageGap}
          onChange={(gap) => image({ gap })}
        />
        <label className="field">
          图片描述
          <input value={a.alt ?? ''} maxLength={240} onChange={(e) => image({ alt: e.target.value })} />
        </label>
        <button className="soft-btn" onClick={() => show('pictures')}>
          从素材库替换
        </button>
        {cleanCredits(a.credits).map((asset) => (
          <a
            className="open-credit"
            target="_blank"
            rel="noreferrer"
            key={asset.provider + '-' + asset.id + ('tint' in asset ? '-' + asset.tint + asset.look : '')}
            href={pageOf(asset)}
          >
            {asset.license} · {sourceNames[asset.provider]} · 查看来源
          </a>
        ))}
      </Group>
    )
  }
  if (node.type.name === 'horizontalRule')
    return (
      <Group label="所选分割线">
        <Row label="样式">
          <Select
            label="选择分割线"
            options={{ '': '跟随模板', ...rules }}
            value={attrs.variant ?? ''}
            onChange={(variant) => patch({ variant: variant || null })}
          />
        </Row>
      </Group>
    )
  if (node.type.name === 'table')
    return (
      <Group label="组合布局">
        <Row label="显示边框">
          <Switch
            label="显示边框"
            checked={attrs.variant !== 'grid'}
            onChange={(v) => patch({ variant: v ? null : 'grid' })}
          />
        </Row>
        <button className="soft-btn" onClick={() => show('layouts')}>
          编辑行列
        </button>
      </Group>
    )
  if (!['paragraph', 'heading', 'blockquote'].includes(node.type.name))
    return <div className="empty">此组件可通过顶部工具栏编辑。</div>
  return (
    <>
      <Group
        label={
          '第 ' +
          (index + 1) +
          ' 块 · ' +
          ({ paragraph: '正文', heading: '标题', blockquote: '引用' } as Record<string, string>)[
            node.type.name
          ]
        }
      >
        {node.type.name === 'paragraph' && (
          <Row label="正文卡片">
            <Select
              options={{ '': '跟随模板', ...bodyCards }}
              label="局部正文卡片"
              value={attrs.card ?? ''}
              onChange={(card) => patchBlock(editor, { card: card || null }, 'paragraph')}
            />
          </Row>
        )}
        {node.type.name === 'heading' && (
          <Row label="标题卡片">
            <Select
              options={{ '': '跟随模板', ...titleCards }}
              label="局部标题卡片"
              value={attrs.card ?? ''}
              onChange={(card) => patchBlock(editor, { card: card || null }, 'heading')}
            />
          </Row>
        )}
        {node.type.name === 'heading' && (
          <Row label="标题样式">
            <Select
              options={headings}
              label="局部标题"
              value={attrs.variant ?? s.heading}
              onChange={(variant) => patch({ variant })}
            />
          </Row>
        )}
        {node.type.name === 'blockquote' && (
          <Row label="引用样式">
            <Select
              options={quotes}
              label="局部引用"
              value={attrs.variant ?? s.quote}
              onChange={(variant) => patch({ variant })}
            />
          </Row>
        )}
        <Row label="字号">
          <Stepper
            label="段落字号"
            min={10}
            max={48}
            value={attrs.fontPx ?? (node.type.name === 'heading' ? s.headingSize : s.size)}
            onChange={(fontPx) => patch({ fontPx })}
          />
        </Row>
        <Row label="文字色">
          <ColorField
            label="段落文字色"
            value={attrs.ink ?? (node.type.name === 'heading' ? s.accent : s.color)}
            onChange={(ink) => patch({ ink })}
          />
        </Row>
        <Row label="背景色">
          <ColorField
            label="段落背景色"
            value={attrs.paper ?? s.page}
            onChange={(paper) => patch({ paper })}
          />
        </Row>
        {node.type.name !== 'blockquote' && (
          <Row label="对齐">
            <Alignments
              value={attrs.textAlign ?? (node.type.name === 'heading' ? 'left' : s.align)}
              change={(textAlign) => patch({ textAlign })}
            />
          </Row>
        )}
        {node.type.name === 'paragraph' && (
          <Row label="首行缩进">
            <Switch
              label="段落缩进"
              checked={attrs.indent ?? s.indent}
              onChange={(indent) => patch({ indent })}
            />
          </Row>
        )}
      </Group>
      <Group label="段落间距">
        <Slider
          label="行高"
          min={1.1}
          max={3}
          step={0.05}
          value={attrs.line ?? s.leading}
          onChange={(line) => patch({ line })}
        />
        <Slider
          label="字间距"
          min={0}
          max={5}
          step={0.1}
          value={attrs.space ?? s.tracking}
          onChange={(space) => patch({ space })}
        />
        <Slider
          label="段后距"
          min={0}
          max={64}
          value={attrs.gap ?? s.spacing}
          onChange={(gap) => patch({ gap })}
        />
        <Slider label="内边距" min={0} max={48} value={attrs.pad ?? 0} onChange={(pad) => patch({ pad })} />
      </Group>
      <button
        className="soft-btn wide"
        onClick={() =>
          patch({
            card: null,
            variant: null,
            textAlign: null,
            fontPx: null,
            ink: null,
            paper: null,
            pad: null,
            line: null,
            space: null,
            indent: null,
            gap: null,
          })
        }
      >
        <RotateCcw size={14} />
        恢复全文样式
      </button>
    </>
  )
}
export function Inspector({
  hidden,
  close,
  part,
  setPart,
}: {
  hidden: boolean
  close: () => void
  part: boolean
  setPart: (v: boolean) => void
}) {
  return (
    <aside className={'inspector' + (hidden ? ' hidden' : '')}>
      <div className="side-tabs">
        <button aria-pressed={!part} onClick={() => setPart(false)}>
          全文样式
        </button>
        <button aria-pressed={part} onClick={() => setPart(true)}>
          局部样式
        </button>
        <IconButton icon={X} label="收起样式面板" size={16} onClick={close} />
      </div>
      <div className="panel-scroll" key={String(part)}>
        {part ? <PartOptions /> : <AllOptions />}
      </div>
    </aside>
  )
}
