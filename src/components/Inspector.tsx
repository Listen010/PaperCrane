import { TitleSelect } from './TitleSelect'
import { closeHistory } from '@tiptap/pm/history'
import { NodeSelection } from '@tiptap/pm/state'
import { divider } from '../content/article'
import { imageUrl } from '../lib/assets'
import { useMemo, useState, type ReactNode } from 'react'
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
  bodyModes,
  arrangements,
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
import { applySuite, currentBlock, patchBlock, goTo } from '../lib/editor'
import { blockSummary, featureName, layoutHints } from '../lib/arrangement'
import { bodyStyle, flowFor } from '../lib/decoration'
import { IconButton, Select, Slider, Stepper, Switch, ColorField, Swatches } from './ui'
import './localStyle.css'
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
    article: { settings: s, body, title },
    update,
    notify,
    editor,
    open,
  } = useStudio()
  const hints = useMemo(
    () => layoutHints((body.content ?? []).map(blockSummary), s, !!title.trim()),
    [body, s, title],
  )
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
      <Group label="智能编排">
        <Row label="正文处理">
          <Select
            label="正文处理"
            value={s.bodyMode}
            options={bodyModes}
            onChange={(bodyMode) => update({ bodyMode })}
          />
        </Row>
        {s.bodyMode !== 'plain' && (
          <Row label={s.bodyMode === 'smart' ? '重点卡片' : '正文卡片'}>
            <Select
              label="正文卡片"
              value={s.bodyCard}
              options={bodyCards}
              onChange={(bodyCard) => update({ bodyCard })}
            />
          </Row>
        )}
        <Row label="图文布局">
          <Select
            label="图文布局"
            value={s.arrangement}
            options={arrangements}
            onChange={(arrangement) => update({ arrangement })}
          />
        </Row>
        <Row label="主题装饰">
          <Switch label="主题装饰" checked={s.ornaments} onChange={(ornaments) => update({ ornaments })} />
        </Row>
        <div className="layout-notes">
          {s.bodyMode === 'smart'
            ? '仅突出时间、数据、结论等重点。'
            : s.bodyMode === 'plain'
              ? '普通段落不自动加框。'
              : '连续正文合并为一张卡片。'}
          单段加框可选「局部样式」。
          {hints.length > 0 && (
            <div className="layout-hints">
              {hints.slice(0, 4).map((h) => (
                <button
                  key={h.index}
                  title={'跳到第 ' + (h.index + 1) + ' 段'}
                  onClick={() => goTo(editor, h.index)}
                >
                  {h.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </Group>
      <Group label="卡片与装饰">
        <Row label="主标题">
          <TitleSelect s={s} apply={update} label="主标题卡片" />
        </Row>
        <Row label="章节卡片">
          <TitleSelect s={s} apply={update} label="章节标题卡片" chapter />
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
function LocalStatus({
  children,
  label,
  title,
  onClick,
}: {
  children: ReactNode
  label: string
  title?: string
  onClick: () => void
}) {
  return (
    <div className="local-status">
      <span>{children}</span>
      <button type="button" title={title} onClick={onClick}>
        {label}
      </button>
    </div>
  )
}
function PartOptions() {
  const {
    editor,
    article: { settings: s, body, title },
    upload,
    open,
    show,
    perform,
  } = useStudio()
  const { node, index } = currentBlock(editor)
  const attrs = node.attrs
  // Use the same projected row as the paper, including the actual width of
  // automatically paired images. Authored dimensions remain unchanged.
  const plan = useMemo(() => flowFor((body.content ?? []).map(blockSummary), s), [body, s])
  const slot = plan[index] ?? {}
  const range = editor.state.selection
  const multiple = !(range instanceof NodeSelection) && range.$from.index(0) !== range.$to.index(0)
  const standalone = !attrs.pcBand && !multiple
  const patch = (a: Record<string, unknown>) => patchBlock(editor, a)
  const frameOptions = { '': '跟随 · ' + frames[s.imageFrame], ...frames }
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
    const width = slot.column?.width ?? slot.inset?.width ?? a.percent ?? 100
    const auto =
      slot.column?.kind === 'duo'
        ? '双图并排'
        : slot.column
          ? '图文并排'
          : slot.photoFirst && title
            ? '先图后题'
            : slot.inset
              ? '留白构图'
              : ''
    const customized =
      a.textAlign != null || a.frame != null || a.corner != null || a.gap != null || width !== 100
    const alignment = slot.inset
      ? slot.inset.left === 0
        ? 'left'
        : slot.inset.left + width === 100
          ? 'right'
          : 'center'
      : 'center'
    return (
      <Group label="所选图片">
        <img className="image-preview" src={imageUrl(a.src)} alt={a.alt ?? ''} />
        {node.type.name === 'image' && standalone && (auto || customized) && (
          <LocalStatus
            label={auto ? '单图通栏' : '恢复图片排版'}
            title={
              auto ? '只将这张图片居中并铺满正文宽度' : '恢复此图的自动布局、宽度、对齐、相框、圆角和间距'
            }
            onClick={() =>
              patchBlock(
                editor,
                auto
                  ? { percent: 100, textAlign: 'center' }
                  : { percent: 100, textAlign: null, frame: null, corner: null, gap: null },
                'image',
              )
            }
          >
            {auto || '手动调整'} · {width}%
          </LocalStatus>
        )}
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
          <Alignments image value={a.textAlign || alignment} change={(textAlign) => image({ textAlign })} />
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
          value={width}
          onChange={(percent) =>
            image({ percent, ...(percent === 100 && !a.textAlign && { textAlign: 'center' }) })
          }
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
  if (node.type.name === 'horizontalRule') {
    const heading = body.content?.[index + 1]
    const previous = body.content?.[index - 1]
    const beforeHeading =
      heading?.type === 'heading' && (heading.attrs?.level ?? 2) <= 2 && !heading.attrs?.pcBand
    // Ask the same flow planner whether the heading gets an automatic divider
    // once this manual one is removed (empty paragraphs/bands can suppress it).
    const resumes =
      beforeHeading && previous && flowFor([blockSummary(previous), blockSummary(heading)], s)[1].above
    return (
      <Group label="所选分割线">
        <Row label="样式">
          <Select
            label="选择分割线"
            options={{ '': '跟随 · ' + rules[s.rule], ...rules }}
            value={attrs.variant ?? ''}
            onChange={(variant) => patchBlock(editor, { variant: variant || null }, 'horizontalRule')}
          />
        </Row>
        {beforeHeading && standalone && (
          <div className="picture-actions">
            <button onClick={() => goTo(editor, index + 1)}>返回本节标题</button>
            <button
              onClick={() => {
                const current = currentBlock(editor)
                if (current.node !== node) return
                editor.view.dispatch(
                  closeHistory(editor.state.tr).delete(current.pos, current.pos + node.nodeSize),
                )
                goTo(editor, index)
              }}
            >
              {resumes ? '恢复自动分隔' : '移除此处分隔'}
            </button>
          </div>
        )}
      </Group>
    )
  }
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
  const card = bodyStyle({ type: node.type.name, attrs }, s, slot)
  const styled = ['note', 'tip', 'box', 'tag'].includes(attrs.variant)
  const emphasized = card !== 'none' || styled || !!slot.feature
  const setCard = (chosen: string) => {
    patchBlock(
      editor,
      { card: chosen || null, ...(!multiple && styled && chosen ? { variant: null } : {}) },
      'paragraph',
    )
  }
  const action =
    attrs.card === 'none'
      ? { label: '恢复跟随', choice: '', title: '按全文样式重新判断此段' }
      : emphasized
        ? { label: '取消重点', choice: 'none', title: '仅取消此段的重点样式' }
        : {
            label: '标为重点',
            choice: s.bodyCard === 'none' ? 'rail' : s.bodyCard,
            title: '为此段添加重点卡片',
          }
  const cardLabel = () => {
    if (slot.feature) return '自动 · ' + featureName(slot)
    if (slot.column) return '图文并排'
    if (attrs.card === 'none') return '已取消重点'
    if (styled) return '提示卡片'
    return card !== 'none' ? bodyCards[card] : '自然正文'
  }
  const previous = body.content?.[index - 1]
  const hasRule = previous?.type === 'horizontalRule'
  const selectDivider = () => {
    const current = currentBlock(editor)
    if (current.node !== node || current.index !== index || index === 0) return
    if (hasRule) return goTo(editor, index - 1)
    // A real divider suppresses the automatic ornament for this heading.
    // Selecting it also makes subsequent actions edit this same component.
    const tr = closeHistory(editor.state.tr)
    editor.view.dispatch(tr.insert(current.pos, editor.schema.nodeFromJSON(divider())))
    goTo(editor, index)
  }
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
        {node.type.name === 'paragraph' && standalone && (!attrs.variant || styled) && (
          <LocalStatus label={action.label} title={action.title} onClick={() => setCard(action.choice)}>
            {cardLabel()}
          </LocalStatus>
        )}
        {node.type.name === 'paragraph' && (
          <Row label="正文卡片">
            <Select
              options={{ '': '跟随模板', ...bodyCards }}
              label="局部正文卡片"
              value={attrs.card ?? ''}
              onChange={setCard}
            />
          </Row>
        )}
        {node.type.name === 'heading' && standalone && (attrs.card != null || attrs.variant != null) && (
          <LocalStatus
            label="恢复跟随"
            title="标题卡片和标题条跟随模板"
            onClick={() => patchBlock(editor, { card: null, variant: null }, 'heading')}
          >
            自选标题样式
          </LocalStatus>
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
              value={attrs.variant ?? (attrs.level === 2 ? s.heading : 'classic')}
              onChange={(variant) => patch({ variant })}
            />
          </Row>
        )}
        {node.type.name === 'heading' &&
          (attrs.level ?? 2) <= 2 &&
          standalone &&
          previous &&
          !previous.attrs?.pcBand &&
          previous.type !== 'heading' && (
            <LocalStatus
              label={hasRule ? '编辑已有分隔' : slot.above ? '自选分隔' : '插入分隔'}
              title="仅设置本节标题前的分隔"
              onClick={selectDivider}
            >
              {hasRule ? '本节前已有分隔' : slot.above ? '节前自动分隔' : '本节前无分隔'}
            </LocalStatus>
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
