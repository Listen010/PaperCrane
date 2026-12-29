import { useEffect, useState } from 'react'
import {
  AlignLeft,
  AlignJustify,
  AlignRight,
  AlignCenter,
  Bold,
  ChevronDown,
  Code2,
  Ellipsis,
  FileCode,
  FormInput,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  PaintRoller,
  Quote,
  Redo2,
  RemoveFormatting,
  Search,
  SpellCheck2,
  Images,
  Columns3,
  Strikethrough,
  Table,
  Underline,
  Undo2,
} from 'lucide-react'
import { useStudio } from '../studio'
import { IconButton, MenuItem, Pop, Swatches } from './ui'
import { palette } from '../content/themes'
import { colorValue } from '../lib/render'
import { currentBlock, patchBlock } from '../lib/editor'
import { divider } from '../content/article'
import type { LucideIcon } from 'lucide-react'
export function Toolbar() {
  const { editor: e, open, upload, insert, article, notify } = useStudio()
  const [painter, setPainter] = useState(false)
  const run = () => e.chain().focus()
  const is = (k: string) => e.isActive(k)
  const level = e.getAttributes('heading').level
  const label = is('heading')
    ? '标题 ' + level
    : is('blockquote')
      ? '引用'
      : is('codeBlock')
        ? '代码块'
        : '正文'
  const ink = colorValue(e.getAttributes('textStyle').color, article.settings.color)
  const highlight = colorValue(e.getAttributes('highlight').color, '#ffe07a')
  useEffect(() => {
    if (!painter) return
    const { node } = currentBlock(e)
    const marks = e.state.storedMarks ?? e.state.selection.$from.marks()
    const paint = () => {
      const { node: target } = currentBlock(e)
      setPainter(false)
      if (
        ['paragraph', 'heading', 'blockquote'].includes(node.type.name) &&
        ['paragraph', 'heading', 'blockquote'].includes(target.type.name)
      ) {
        if (node.type.name === 'heading') e.commands.setHeading({ level: node.attrs.level })
        if (node.type.name === 'paragraph' && target.type.name === 'heading') e.commands.setParagraph()
        const { pcBand: _band, ...format } = node.attrs
        patchBlock(e, format)
      }
      if (!e.state.selection.empty) {
        e.commands.unsetAllMarks()
        for (const m of marks) if (m.type.name !== 'link') e.commands.setMark(m.type.name, m.attrs)
      }
      notify('已应用格式')
    }
    const escape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPainter(false)
    }
    e.view.dom.addEventListener('mouseup', paint)
    window.addEventListener('keydown', escape)
    return () => {
      e.view.dom.removeEventListener('mouseup', paint)
      window.removeEventListener('keydown', escape)
    }
  }, [painter, e])
  const buttons: [string, LucideIcon, boolean, () => unknown, string?][] = [
    ['加粗', Bold, is('bold'), () => run().toggleBold().run()],
    ['斜体', Italic, is('italic'), () => run().toggleItalic().run()],
    ['下划线', Underline, is('underline'), () => run().toggleUnderline().run()],
    ['删除线', Strikethrough, is('strike'), () => run().toggleStrike().run(), 'opt2'],
  ]
  const extras: [string, LucideIcon, () => unknown, string?][] = [
    ['无序列表', List, () => run().toggleBulletList().run(), 'list-opt'],
    ['有序列表', ListOrdered, () => run().toggleOrderedList().run(), 'list-opt'],
    ['引用', Quote, () => run().toggleBlockquote().run(), 'quote-opt'],
    ['插入链接', Link2, () => open('link'), 'link-opt'],
    ['插入图片', ImageIcon, () => upload(), 'img-opt'],
    ['删除线', Strikethrough, () => run().toggleStrike().run(), 'strike-opt'],
    ['文字校对', SpellCheck2, () => open('proof')],
    ['样刊套版', Columns3, () => open('edition:')],
    ['拼图与横滑图集', Images, () => open('photos')],
    ['分割线', Minus, () => insert([divider()])],
    ['表格', Table, () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
    ['行内代码', Code2, () => run().toggleCode().run()],
    [
      '格式刷',
      PaintRoller,
      () => {
        setPainter(!painter)
        if (!painter) notify('点击目标段落或选中文字应用格式')
      },
    ],
    [
      '清除格式',
      RemoveFormatting,
      () => {
        run().unsetAllMarks().clearNodes().run()
        patchBlock(e, {
          card: null,
          variant: null,
          textAlign: null,
          ink: null,
          paper: null,
          fontPx: null,
          line: null,
          space: null,
          gap: null,
          pad: null,
          indent: null,
        })
      },
    ],
    ['查找替换', Search, () => open('find')],
    ['填写模板字段', FormInput, () => open('fields')],
    ['编辑 Markdown', FileCode, () => open('markdown')],
  ]
  const sizes = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36, 42, 48]
  return (
    <div className={'toolbar-wrap' + (painter ? ' painting' : '')}>
      <div
        className="toolbar"
        role="toolbar"
        aria-label="富文本工具栏"
        onMouseDown={(event) => {
          if ((event.target as HTMLElement).closest('button')) event.preventDefault()
        }}
      >
        <IconButton
          label="撤销"
          title="撤销 (⌘/Ctrl Z)"
          icon={Undo2}
          disabled={!e.can().undo()}
          onClick={() => e.commands.undo()}
        />
        <IconButton label="重做" icon={Redo2} disabled={!e.can().redo()} onClick={() => e.commands.redo()} />
        <i />
        <Pop
          width={130}
          trigger={(toggle) => (
            <button className="type-btn" onClick={toggle}>
              {label}
              <ChevronDown size={13} />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem
                label="正文"
                onClick={() => {
                  run().setParagraph().run()
                  patchBlock(e, { variant: null })
                  close()
                }}
              />
              {([1, 2, 3, 4] as const).map((n) => (
                <MenuItem
                  key={n}
                  label={'标题 ' + n}
                  hint={'H' + n}
                  onClick={() => {
                    run().setHeading({ level: n }).run()
                    patchBlock(e, { variant: null })
                    close()
                  }}
                />
              ))}
              <MenuItem
                label="引用"
                onClick={() => {
                  run().toggleBlockquote().run()
                  close()
                }}
              />
              <MenuItem
                label="代码块"
                onClick={() => {
                  run().toggleCodeBlock().run()
                  close()
                }}
              />
            </>
          )}
        </Pop>
        <Pop
          width={102}
          className="opt3"
          trigger={(toggle) => (
            <button className="type-btn" title="选区字号" onClick={toggle}>
              {parseInt(e.getAttributes('textStyle').fontSize) ||
                (level ? article.settings.headingSize : article.settings.size)}
              <ChevronDown size={13} />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem
                label="默认"
                onClick={() => {
                  run().unsetFontSize().run()
                  close()
                }}
              />
              {sizes.map((n) => (
                <MenuItem
                  key={n}
                  label={n + ' px'}
                  onClick={() => {
                    run()
                      .setFontSize(n + 'px')
                      .run()
                    close()
                  }}
                />
              ))}
            </>
          )}
        </Pop>
        <i />
        {buttons.map(([label, icon, active, act, cl]) => (
          <IconButton key={label} label={label} icon={icon} onClick={act} active={active} className={cl} />
        ))}
        {[false, true].map((bg) => (
          <Pop
            key={String(bg)}
            width={245}
            className={bg ? 'opt2' : ''}
            trigger={(toggle) => (
              <button
                className="tool-color"
                title={bg ? '文字高亮' : '文字颜色'}
                aria-label={bg ? '文字高亮' : '文字颜色'}
                onClick={toggle}
              >
                {bg ? <Highlighter size={16} /> : <span>A</span>}
                <b style={{ background: bg ? highlight : ink }} />
                <ChevronDown size={12} />
              </button>
            )}
          >
            {(close) => (
              <div className="paint-box">
                <Swatches
                  value={bg ? highlight : ink}
                  colors={
                    bg
                      ? ['#fff1a8', '#ffcbd6', '#c1e4ff', '#c2f3de', '#e8d9ff', '#f1e5d6', '#dbdbdc']
                      : palette
                  }
                  onChange={(color) => {
                    if (bg) run().setHighlight({ color }).run()
                    else run().setColor(color).run()
                    close()
                  }}
                />
                <button
                  className="link"
                  onClick={() => {
                    if (bg) run().unsetHighlight().run()
                    else run().unsetColor().run()
                    close()
                  }}
                >
                  恢复默认
                </button>
              </div>
            )}
          </Pop>
        ))}
        <i />
        <Pop
          width={146}
          trigger={(toggle) => (
            <button className="icon-btn align-tool" title="段落对齐" aria-label="段落对齐" onClick={toggle}>
              <AlignLeft size={18} />
              <ChevronDown size={12} />
            </button>
          )}
        >
          {(close) => (
            <>
              {(
                [
                  ['left', '左对齐', AlignLeft],
                  ['center', '居中', AlignCenter],
                  ['right', '右对齐', AlignRight],
                  ['justify', '两端对齐', AlignJustify],
                ] as const
              ).map(([align, label, icon]) => (
                <MenuItem
                  key={label}
                  icon={icon}
                  label={label}
                  onClick={() => {
                    run().setTextAlign(align).run()
                    close()
                  }}
                />
              ))}
            </>
          )}
        </Pop>
        <IconButton
          className="opt1"
          icon={List}
          label="无序列表"
          active={is('bulletList')}
          onClick={() => run().toggleBulletList().run()}
        />
        <IconButton
          className="opt1"
          icon={ListOrdered}
          label="有序列表"
          active={is('orderedList')}
          onClick={() => run().toggleOrderedList().run()}
        />
        <IconButton
          className="opt2"
          icon={Quote}
          label="引用"
          active={is('blockquote')}
          onClick={() => run().toggleBlockquote().run()}
        />
        <i className="opt2" />
        <IconButton
          className="opt1"
          icon={Link2}
          label="插入链接"
          active={is('link')}
          onClick={() => open('link')}
        />
        <IconButton className="opt1" icon={ImageIcon} label="插入图片" onClick={() => upload()} />
        <IconButton
          className="opt4"
          icon={PaintRoller}
          label="格式刷"
          active={painter}
          onClick={() => {
            setPainter(!painter)
            if (!painter) notify('点击目标段落或选中文字应用格式')
          }}
        />
        <Pop
          align="right"
          width={196}
          trigger={(toggle, active) => (
            <IconButton label="更多工具" icon={Ellipsis} onClick={toggle} active={active} />
          )}
        >
          {(close) => (
            <>
              {extras.map(([label, icon, act, hide]) => (
                <div key={label} className={hide}>
                  <MenuItem
                    icon={icon}
                    label={label}
                    onClick={() => {
                      close()
                      act()
                    }}
                  />
                </div>
              ))}
            </>
          )}
        </Pop>
      </div>
    </div>
  )
}
