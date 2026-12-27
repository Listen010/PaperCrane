import { imageUrl } from '../lib/assets'
import { useMemo, useState, type CSSProperties } from 'react'
import {
  BookOpen,
  Boxes,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  GripVertical,
  Heart,
  Image as Picture,
  ImagePlus,
  Images,
  LayoutDashboard,
  Columns3,
  LayoutTemplate,
  ListTree,
  PackagePlus,
  PanelLeftClose,
  Plus,
  QrCode,
  Search,
  Shapes,
  SquarePen,
  Trash2,
  UploadCloud,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useStudio, type Panel } from '../studio'
import { fonts, genres, mix, themes, type Layout } from '../content/themes'
import { bodyOf, imageNode, nodeText, type Article, type Node } from '../content/article'
import { layouts, sampleStyle, styleSelection, styles, type StyleType } from '../content/blocks'
import { IconButton, Empty, Pop, MenuItem } from './ui'
import { blockAction, currentBlock, goTo } from '../lib/editor'
import { render } from '../lib/render'
import { fieldNames } from '../lib/fields'
import { TodayLaunch, ImagesLaunch } from '../inspiration/Launch'
import { TemplateFields } from './Fields'
import type { Pack, PersonalTemplate } from '../lib/packs'
const panels: [NonNullable<Panel>, string, LucideIcon][] = [
  ['themes', '模板', LayoutTemplate],
  ['styles', '样式', Shapes],
  ['layouts', '布局', LayoutDashboard],
  ['pictures', '图片', Picture],
  ['outline', '大纲', ListTree],
  ['saved', '收藏', Heart],
]
export function Rail() {
  const { panel, show, open } = useStudio()
  return (
    <nav className="rail" aria-label="编辑工具">
      {panels.map(([id, name, Icon]) => (
        <button
          key={id}
          aria-pressed={panel === id}
          className={panel === id ? 'chosen' : ''}
          onClick={() => show(panel === id ? null : id)}
        >
          <Icon size={21} />
          <span>{name}</span>
        </button>
      ))}
      <div className="rail-sep" />
      <button onClick={() => open('packs')}>
        <Boxes size={21} />
        <span>素材包</span>
      </button>
      <div className="rail-end" />
      <button className="rail-util" title="版本历史" onClick={() => open('history')}>
        <Clock3 size={20} />
        <span>历史</span>
      </button>
      <button className="rail-util" aria-label="设置与帮助" title="设置与帮助" onClick={() => open('help')}>
        <CircleHelp size={20} />
        <span>帮助</span>
      </button>
    </nav>
  )
}
type Tile = {
  key: string
  name: string
  label: string
  cover: string
  settings: Layout
  sample?: Article
  edition?: PersonalTemplate['edition']
  category: string
  tags: string
}
function Miniature({ tile }: { tile: Tile }) {
  const s = tile.settings
  const i = themes.findIndex((t) => t.id === s.theme)
  const art = <img draggable={false} src={imageUrl(tile.cover)} alt="" loading="lazy" />
  const lines = (
    <div className="mini-lines">
      <i />
      <i />
      <i />
    </div>
  )
  const title = <div className="mini-title">{tile.label}</div>
  const tag = (
    <div className="mini-topic">
      <i />
      <b />
      <i />
    </div>
  )
  const layout = i % 6
  return (
    <div
      className={'mini mini-' + layout + ' mini-' + s.theme}
      style={{ '--c': s.accent, '--wash': mix(s.accent, 0.1), '--ff': fonts[s.titleFont] } as CSSProperties}
    >
      {layout === 0 ? (
        <>
          {art}
          <div className="mini-pad">
            {title}
            {tag}
            {lines}
          </div>
        </>
      ) : layout === 1 ? (
        <>
          <div className="mini-pad">
            {title}
            {tag}
          </div>
          {art}
          <div className="mini-pad">{lines}</div>
        </>
      ) : layout === 2 ? (
        <>
          <div className="mini-pad">
            {tag}
            {title}
          </div>
          {art}
          <div className="mini-pad">{lines}</div>
        </>
      ) : layout === 3 ? (
        <>
          <div className="mini-pad">{title}</div>
          {art}
          <div className="mini-pad">
            {tag}
            {lines}
          </div>
        </>
      ) : layout === 4 ? (
        <>
          {art}
          <div className="mini-pad">
            {title}
            {tag}
            {lines}
          </div>
        </>
      ) : (
        <>
          <div className="mini-pad">
            {title}
            {tag}
          </div>
          {art}
          <div className="mini-pad">{lines}</div>
        </>
      )}
    </div>
  )
}
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (text: string) => void
  placeholder: string
}) {
  return (
    <label className="searchbox">
      <Search size={16} />
      <input
        type="text"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && <IconButton icon={X} label="清空搜索" size={14} onClick={() => onChange('')} />}
    </label>
  )
}
function TemplateList({ stars = false }: { stars?: boolean }) {
  const { article, library, saveLibrary, update, notify, perform, open, create, show, editor, confirm } =
    useStudio()
  const [keyword, setKeyword] = useState(''),
    [filter, setFilter] = useState('全部')
  const [chosen, setChosen] = useState('')
  const [form, fill] = useState<Article>()
  const fromSample = (sample: Article) => {
    if (fieldNames(sample).length) fill(sample)
    else perform(() => create(sample))
  }
  const all = useMemo(() => {
    const extend = (t: PersonalTemplate, category: string): Tile => ({
      key: t.id,
      name: t.name,
      label: t.name.slice(0, 6),
      settings: t.settings,
      cover: t.cover,
      category,
      tags: '自定义 ' + t.name,
      sample: t.sample,
      edition: t.edition,
    })
    return [
      ...library.saved.map((t) => extend(t, '我的')),
      ...library.packs.flatMap((pack) => pack.current.templates.map((t) => extend(t, '素材包'))),
      ...themes.map(
        (t) =>
          ({
            key: t.id,
            name: t.name,
            label: t.label,
            cover: t.art,
            settings: t.settings,
            category: t.genre,
            tags: t.tags,
          }) as Tile,
      ),
    ]
  }, [library])
  const list = all.filter(
    (t) =>
      (!stars || library.stars.includes(t.key)) &&
      (filter === '全部' || filter === t.category || (filter === '文艺' && t.tags.includes('文艺'))) &&
      (t.name + t.tags + t.category + t.label).toLowerCase().includes(keyword.trim().toLowerCase()),
  )
  const apply = (tile: Tile) => {
    if (tile.edition) {
      open(`edition:${tile.key}`)
      return
    }
    update(tile.settings, true)
    setChosen(tile.key)
    notify('已应用「' + tile.name + '」', '撤销', () => editor.commands.undo())
    if (window.innerWidth < 940) show(null)
  }
  const fav = (id: string) =>
    perform(() =>
      saveLibrary({
        stars: library.stars.includes(id) ? library.stars.filter((k) => k !== id) : [...library.stars, id],
      }),
    )
  const primary = ['全部', '简约', '文艺', '商务']
  const secondary = ['我的', '素材包', ...genres.filter((g) => !primary.includes(g))]
  return (
    <>
      {!stars && (
        <div className="panel-tools">
          <SearchBox value={keyword} onChange={setKeyword} placeholder="搜索模板名称、风格" />
          <div className="filters">
            {primary.map((g) => (
              <button key={g} aria-pressed={filter === g} onClick={() => setFilter(g)}>
                {g}
              </button>
            ))}
            <Pop
              width={124}
              align="right"
              trigger={(toggle) => (
                <button aria-pressed={!primary.includes(filter)} onClick={toggle}>
                  {primary.includes(filter) ? '更多' : filter}
                  <ChevronDown size={13} />
                </button>
              )}
            >
              {(close) => (
                <>
                  {secondary.map((g) => (
                    <MenuItem
                      key={g}
                      label={g}
                      onClick={() => {
                        setFilter(g)
                        close()
                      }}
                    />
                  ))}
                </>
              )}
            </Pop>
          </div>
        </div>
      )}
      <div className={'panel-scroll template-list' + (stars ? ' fav-list' : '')}>
        {!stars && !keyword.trim() && filter === '全部' && <TodayLaunch />}
        {!stars && !keyword.trim() && (
          <div className="edition-launch">
            <button onClick={() => open('edition:')}>
              <Columns3 size={16} />
              样刊套版
            </button>
            <button onClick={() => open('capture')}>从本文提取</button>
          </div>
        )}
        {stars && (
          <div className="collection-head">
            收藏的模板 <small>{list.length}</small>
          </div>
        )}
        {!!list.length ? (
          <div className="template-grid">
            {list.map((tile) => {
              const active =
                article.settings.theme === tile.settings.theme &&
                (chosen && all.find((t) => t.key === chosen)?.settings.theme === article.settings.theme
                  ? chosen === tile.key
                  : tile.key === article.settings.theme)
              const saved = library.stars.includes(tile.key)
              return (
                <div key={tile.key} className={'theme-tile' + (active ? ' picked' : '')}>
                  <button
                    className="mini-btn"
                    title={'将「' + tile.name + '」应用到全文'}
                    aria-label={'套用' + tile.name}
                    aria-pressed={active}
                    onClick={() => apply(tile)}
                  >
                    <Miniature tile={tile} />
                    {tile.edition && <small className="edition-stamp">样刊</small>}
                    {active && (
                      <span className="mini-check">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                  <div className="tile-meta">
                    <button onClick={() => apply(tile)} title={tile.name}>
                      {tile.name}
                    </button>
                    <button
                      aria-label={(saved ? '取消收藏' : '收藏') + tile.name}
                      title={saved ? '取消收藏' : '收藏'}
                      aria-pressed={saved}
                      onClick={() => fav(tile.key)}
                    >
                      <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  {(tile.sample || tile.category === '我的') && (
                    <div className="tile-secondary">
                      {tile.sample && <button onClick={() => fromSample(tile.sample!)}>从样稿新建</button>}
                      {tile.category === '我的' && (
                        <IconButton
                          icon={Trash2}
                          size={14}
                          label="移除模板"
                          onClick={() =>
                            perform(async () => {
                              if (await confirm('移除模板', '已套用的文章不受影响。', '移除'))
                                await saveLibrary({
                                  saved: library.saved.filter((t) => t.id !== tile.key),
                                  defaultId: tile.key === library.defaultId ? undefined : library.defaultId,
                                })
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <Empty icon={stars ? Heart : Search} title={stars ? '还没有收藏模板' : '没有匹配的模板'}>
            {filter === '我的' ? (
              <button className="link" onClick={() => open('newTemplate')}>
                保存当前版式
              </button>
            ) : filter === '素材包' ? (
              <button className="link" onClick={() => open('packs')}>
                浏览素材包
              </button>
            ) : (
              <p>{stars ? '点击模板下方的爱心即可收藏。' : '换个关键词或分类试试。'}</p>
            )}
          </Empty>
        )}
        {stars && (
          <>
            <div className="collection-head">
              我的片段 <small>{library.snippets.length}</small>
            </div>
            <Blocks list={library.snippets} removable />
          </>
        )}
      </div>
      {form && <TemplateFields sample={form} exit={() => fill(undefined)} />}
      {!stars && (
        <div className="panel-bottom">
          <button className="soft-btn" onClick={() => open('newTemplate')}>
            <Plus size={16} />
            存为我的模板
          </button>
        </div>
      )}
    </>
  )
}
function Blocks({
  list,
  removable = false,
}: {
  list: { name: string; content: Node[] }[]
  removable?: boolean
}) {
  const { article, insert, library, saveLibrary, perform } = useStudio()
  if (!list.length) return <p className="subtle">点正文旁的段落菜单，可将常用片段存到这里。</p>
  return (
    <>
      {list.map((item, i) => (
        <div key={i} className="block-tile">
          <button onClick={() => insert(item.content)}>
            <strong>{item.name}</strong>
            <div
              className="component-sample"
              dangerouslySetInnerHTML={{ __html: render({ ...article, body: bodyOf(item.content) }) }}
            />
          </button>
          {removable && (
            <IconButton
              icon={Trash2}
              label="删除片段"
              size={14}
              onClick={() =>
                perform(() => saveLibrary({ snippets: library.snippets.filter((_, j) => i !== j) }))
              }
            />
          )}
        </div>
      ))}
    </>
  )
}
function StylePanel() {
  const { editor, article, insert, notify, library } = useStudio()
  const [type, setType] = useState<StyleType>('标题')
  const [mode, setMode] = useState('套用当前段')
  const add = (variant: string) => {
    const { node, pos, index } = currentBlock(editor)
    const updated = styleSelection(node.toJSON(), type, variant)
    if (mode === '套用当前段' && updated) {
      editor.view.dispatch(
        editor.state.tr.replaceWith(pos, pos + node.nodeSize, editor.schema.nodeFromJSON(updated)),
      )
      goTo(editor, index)
      notify('已套用段落样式', '撤销', () => editor.commands.undo())
    } else insert([sampleStyle(type, variant)])
  }
  return (
    <>
      <div className="panel-tools">
        <div className="filters">
          {(Object.keys(styles) as StyleType[]).map((t) => (
            <button key={t} aria-pressed={type === t} onClick={() => setType(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="segmented">
          {['套用当前段', '插入新段落'].map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="panel-scroll style-list">
        {Object.entries(styles[type]).map(([variant, name]) => (
          <button className="style-tile" key={variant} onClick={() => add(variant)} title={name}>
            <div
              className="component-sample"
              dangerouslySetInnerHTML={{
                __html: render({
                  ...article,
                  settings: {
                    ...article.settings,
                    size: 15,
                    headingSize: 18,
                    inset: 0,
                    numbering: 'decimal',
                    page: '#ffffff',
                  },
                  body: bodyOf([sampleStyle(type, variant)]),
                }),
              }}
            />
            <span>{name}</span>
          </button>
        ))}
        {!!library.packs.length && <Blocks list={library.packs.flatMap((p) => p.current.blocks)} />}
      </div>
    </>
  )
}
function GroupEntry() {
  const { open, editor } = useStudio()
  const editing = editor.isActive('photoSet')
  return (
    <button className="wide add-tile photo-entry" onClick={() => open('photos')}>
      <Images size={18} />
      {editing ? '编辑组图' : '拼图与横滑图集'}
    </button>
  )
}
function LayoutPanel() {
  const { insert, open, library, editor } = useStudio()
  const inTable = editor.isActive('table')
  return (
    <div className="panel-scroll">
      <button className="wide add-tile" onClick={() => open('cover')}>
        <SquarePen size={19} />
        自由设计封面
      </button>
      <GroupEntry />
      {inTable && (
        <div className="grid-tools">
          <button onClick={() => editor.chain().focus().addColumnAfter().run()}>加一列</button>
          <button onClick={() => editor.chain().focus().deleteColumn().run()}>删一列</button>
          <button onClick={() => editor.chain().focus().addRowAfter().run()}>加一行</button>
          <button onClick={() => editor.chain().focus().deleteRow().run()}>删一行</button>
          <button onClick={() => editor.chain().focus().mergeOrSplit().run()}>合并 / 拆分</button>
          <button onClick={() => editor.chain().focus().deleteTable().run()}>删除表格</button>
        </div>
      )}
      <div className="collection-head">图文组合</div>
      <div className="layout-grid">
        {layouts().map((block) => (
          <button className="layout-tile" key={block.name} onClick={() => insert(block.content)}>
            <div className={'diagram ' + block.kind}>
              {Array.from(
                {
                  length:
                    ({ trio: 3, grid: 4, events: 3, table: 6, qa: 2, timeline: 3 } as Record<string, number>)[
                      block.kind
                    ] ?? 2,
                },
                (_, i) => (
                  <i key={i} />
                ),
              )}
            </div>
            <span>{block.label}</span>
          </button>
        ))}
      </div>
      {!!library.packs.length && (
        <>
          <div className="collection-head">素材包组件</div>
          <Blocks list={library.packs.flatMap((p) => p.current.blocks)} />
        </>
      )}
    </div>
  )
}
function Pictures() {
  const { library, open, upload, editor, insert, saveLibrary, perform, notify } = useStudio()
  const [query, setQuery] = useState('')
  const pics: Pack['images'] = [
    ...library.uploads,
    ...library.packs.flatMap((p) => p.current.images),
    ...themes.map((t) => ({ name: t.name, src: t.art })),
  ]
  const replacing = editor.isActive('image')
  return (
    <div className="panel-scroll">
      <button className="add-tile upload-tile wide" onClick={() => upload(replacing)}>
        <UploadCloud size={24} />
        <b>{replacing ? '替换所选图片' : '上传图片'}</b>
        <small>支持拖放图片到正文</small>
      </button>
      <div className="picture-actions">
        <button onClick={() => open('image')}>
          <ImagePlus size={16} />
          图片链接
        </button>
        <button onClick={() => open('qr')}>
          <QrCode size={16} />
          二维码
        </button>
      </div>
      <GroupEntry />
      <ImagesLaunch />
      <SearchBox value={query} onChange={setQuery} placeholder="搜索我的图片和插图" />
      <div className="collection-head">{replacing ? '点击下方图片替换' : '点击图片插入正文'}</div>
      <div className="image-grid">
        {pics
          .filter((p) => p.name.includes(query))
          .map((item, i) => (
            <div className="image-tile" key={i}>
              <button
                onClick={() => {
                  if (replacing) {
                    editor
                      .chain()
                      .focus()
                      .updateAttributes('image', {
                        src: item.src,
                        alt: item.name,
                        credits: item.credits ?? null,
                      })
                      .run()
                    notify('已替换配图')
                  } else insert([imageNode(item.src, item.name, 100, item.credits)])
                }}
              >
                <img src={imageUrl(item.src)} alt={item.name} loading="lazy" />
                <span>{item.name}</span>
              </button>
              {library.uploads.includes(item) && (
                <IconButton
                  icon={Trash2}
                  label="移除本地素材"
                  size={14}
                  onClick={() =>
                    perform(() => saveLibrary({ uploads: library.uploads.filter((x) => x !== item) }))
                  }
                />
              )}
            </div>
          ))}
      </div>
    </div>
  )
}
function Outline() {
  const { editor, article, show } = useStudio()
  const [all, setAll] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const blocks = (article.body.content ?? [])
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => all || node.type === 'heading')
  return (
    <>
      <div className="panel-tools">
        <div className="segmented">
          <button aria-pressed={!all} onClick={() => setAll(false)}>
            章节目录
          </button>
          <button aria-pressed={all} onClick={() => setAll(true)}>
            移动段落
          </button>
        </div>
      </div>
      <div className="panel-scroll outline">
        {blocks.map(({ node, index }) => (
          <button
            key={index}
            draggable={all}
            onDragStart={() => setDrag(index)}
            onDragOver={(e) => {
              if (all) e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag !== null) blockAction(editor, drag, index)
              setDrag(null)
            }}
            className={currentBlock(editor).index === index ? 'active' : ''}
            style={{ paddingLeft: !all && node.attrs?.level === 3 ? 30 : 8 }}
            onClick={() => {
              goTo(editor, index)
              if (innerWidth < 940) show(null)
            }}
          >
            {all ? <GripVertical size={15} /> : <span>H{node.attrs?.level}</span>}
            <span>
              {nodeText(node).trim() ||
                node.attrs?.alt ||
                ({ photoSet: '组图', image: '图片', horizontalRule: '分隔线' } as Record<string, string>)[
                  node.type ?? ''
                ] ||
                '空行'}
            </span>
          </button>
        ))}
        {!blocks.length && (
          <Empty icon={BookOpen} title="暂无章节">
            <p>将正文设为小标题，或使用 AI 排版识别。</p>
          </Empty>
        )}
      </div>
    </>
  )
}
export function LibraryPanel() {
  const { panel, show, open } = useStudio()
  if (!panel) return null
  return (
    <aside className="library">
      <div className="panel-head">
        <h2>
          {
            {
              themes: '模板中心',
              styles: '样式库',
              pictures: '图片素材',
              layouts: '组合布局',
              outline: '文章大纲',
              saved: '我的收藏',
            }[panel]
          }
        </h2>
        <div className="push" />
        {panel === 'themes' && (
          <button className="mini-link" onClick={() => open('packs')}>
            <PackagePlus size={15} />
            素材包
          </button>
        )}
        <IconButton label="收起侧栏" icon={PanelLeftClose} size={17} onClick={() => show(null)} />
      </div>
      {panel === 'themes' && <TemplateList />}
      {panel === 'saved' && <TemplateList stars />}
      {panel === 'styles' && <StylePanel />}
      {panel === 'layouts' && <LayoutPanel />}
      {panel === 'pictures' && <Pictures />}
      {panel === 'outline' && <Outline />}
    </aside>
  )
}
