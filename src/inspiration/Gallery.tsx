import { useMemo, useRef, useState } from 'react'
import { ChevronDown, Check, ImageOff, LoaderCircle, PictureInPicture2 } from 'lucide-react'
import { imageNode } from '../content/article'
import { updateMeta } from '../lib/editor'
import { browserOnly, errorText } from '../lib/store'
import { useStudio } from '../studio'
import { GraphicLibrary } from './GraphicLibrary'
import { inlineGraphic } from './illustrate'
import { isGraphic, type Graphic } from './graphic'
import { useImages, useToday } from './Today'
import {
  assetKey,
  collections,
  categories,
  creditLicense,
  pageOf,
  sourceNames,
  type Asset,
  type DesignSource as PictureSource,
  type Collection,
} from './sources'
import { bundled, distinct, getSrc, inlinePhoto, isBundled } from './client'

export function Credit({ item }: { item: Asset }) {
  return (
    <div className="asset-credit">
      <strong title={item.title}>{item.title}</strong>
      <span>
        {sourceNames[item.provider]}
        {item.maker ? ' · ' + item.maker : ''}
      </span>
      <span>
        <a href={pageOf(item)} target="_blank" rel="noreferrer">
          查看原作
        </a>
        <a href={creditLicense} target="_blank" rel="noreferrer">
          CC0 许可
        </a>
      </span>
      <small>来源标注 CC0 · {item.checked} UTC 记录</small>
    </div>
  )
}
function Tile({ item, selected, choose }: { item: Asset; selected: boolean; choose: () => void }) {
  const [failed, fail] = useState(false)
  return (
    <button className="asset-tile" aria-pressed={selected} title={item.title} onClick={choose}>
      {failed ? (
        <span className="asset-fail">
          <ImageOff size={18} />
          未载入
        </span>
      ) : (
        <img
          loading="lazy"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          src={getSrc(item, true)}
          alt={item.title}
          onError={() => fail(true)}
        />
      )}
      {selected && (
        <i>
          <Check size={14} />
        </i>
      )}
      <span>
        {collections[item.key][0]}
        <small>{isBundled(item) ? '内置' : item.provider === 'museum' ? '馆藏' : '摄影'}</small>
      </span>
    </button>
  )
}
export function Gallery({
  morePhotos,
  attach,
  preset,
  initial,
  graphics = false,
}: {
  morePhotos: () => void
  graphics?: boolean
  attach?: (a: PictureSource) => void
  preset?: Collection
  initial?: Graphic
}) {
  const { editor, close, notify, insert, show } = useStudio()
  const { international: connected, cycle, refresh, photos, natureKey, artKey, cards } = useToday()
  const [section, change] = useState<'today' | 'museum' | 'nature' | 'local' | 'graphic'>(
    initial || graphics ? 'graphic' : 'today',
  )
  const [topic, select] = useState<Collection | ''>(() => {
    if (!preset) return ''
    if (!connected) return bundled.some((a) => a.key === preset) ? preset : ''
    return !browserOnly || collections[preset][1] ? preset : ''
  })
  const [choice, pick] = useState<Asset>()
  const [busy, setBusy] = useState(false)
  const [error, report] = useState('')
  const [failed, fail] = useState('')
  const gone = useRef(false)
  const isNature = section === 'nature',
    isArt = section === 'museum'
  const limited = isArt && browserOnly
  const allow = connected && !limited && section !== 'local' && section !== 'graphic'
  const tags = categories.filter((key) =>
    section === 'local' || !connected || limited
      ? bundled.some(
          (a) =>
            a.key === key && (!isArt || a.provider === 'museum') && (!isNature || a.provider === 'nature'),
        )
      : isNature || browserOnly
        ? !!collections[key][1]
        : true,
  )
  const key = topic || (isNature ? natureKey : artKey)
  const extra = useImages(
    key,
    key,
    allow && (isNature || isArt || !!topic),
    cycle,
    refresh,
    isArt ? 'museum' : isNature ? 'nature' : undefined,
  )
  const rows = section === 'today' && !topic ? photos : extra
  const api = [...(isArt ? [] : [rows.nature]), ...(isNature ? [] : [rows.museum])].filter(Boolean)
  const hasError = allow && api.some((r) => r?.failed)
  const loading = allow && api.some((r) => r?.loading)
  const list = useMemo(() => {
    const live = !allow
      ? []
      : [...(isArt ? [] : (rows.nature?.items ?? [])), ...(isNature ? [] : (rows.museum?.items ?? []))]
    const all = bundled.filter(
      (a) =>
        (!isArt || a.provider === 'museum') &&
        (!isNature || a.provider === 'nature') &&
        (!topic || a.key === topic),
    )
    if ((isArt || isNature) && allow && !topic)
      return distinct([...live, ...all.filter((a) => a.key === key)])
    if (section === 'today' && !topic) {
      const first = all.filter((a) => a.key === artKey || a.key === natureKey)
      return distinct([...first, ...live.slice(0, 3), ...all, ...live])
    }
    return distinct([...live, ...all])
  }, [allow, rows.nature, rows.museum, isArt, isNature, section, topic, key, natureKey, artKey])
  const item = choice && list.some((u) => assetKey(u) === assetKey(choice)) ? choice : list[0]
  const replacing = editor.isActive('image')
  function reset() {
    pick(undefined)
    report('')
    fail('')
    document.querySelector('.asset-list')?.scrollTo(0, 0)
  }
  async function use(mode: 'cover' | 'body', selected: PictureSource | undefined = item, title = '') {
    const item = selected
    if (!item) return
    setBusy(true)
    report('')
    try {
      const src = isGraphic(item) ? await inlineGraphic(item, title) : await inlinePhoto(item)
      const alt = title || item.title
      const percent = isGraphic(item) && item.look === 'sticker' ? 28 : 100
      if (gone.current || !editor.view.dom.isConnected || !document.querySelector('.open-browser')) return
      if (mode === 'cover') {
        updateMeta(editor, { cover: src, coverCredits: [item] }, true)
        notify('已设为本篇封面', '撤销', () => editor.commands.undo())
        close()
      } else if (replacing && editor.isActive('image')) {
        close()
        editor
          .chain()
          .focus()
          .updateAttributes('image', { src, alt, credits: [item], ...(isGraphic(item) ? { percent } : {}) })
          .run()
        notify('已替换配图', '撤销', () => editor.commands.undo())
      } else {
        close()
        insert([imageNode(src, alt, percent, [item])])
      }
      if (innerWidth < 940) show(null)
    } catch (e) {
      report(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className={'open-browser' + (section === 'graphic' ? ' gallery-graphics' : '')}
      ref={(el) => {
        gone.current = !el
      }}
    >
      <div className="asset-controls">
        <div className="daily-segments">
          <button disabled={busy} aria-label="摄影与插画" onClick={morePhotos}>
            摄影与插画 · {cards.length}
          </button>
          {(
            [
              ['today', '今日精选'],
              ['graphic', '国内图形'],
              ['nature', '自然摄影'],
              ['museum', '艺术馆藏'],
              ['local', '离线精选'],
            ] as const
          ).map(([id, title]) => (
            <button
              key={id}
              disabled={busy}
              aria-pressed={section === id}
              onClick={() => {
                change(id)
                select('')
                reset()
              }}
            >
              {title}
            </button>
          ))}
        </div>
        {section !== 'graphic' && (
          <div className="gallery-picker">
            <select
              aria-label="配图主题"
              disabled={busy}
              value={topic}
              onChange={(e) => {
                select(e.target.value as Collection | '')
                reset()
              }}
            >
              <option value="">
                {(isNature || isArt) && allow ? collections[key][0] + ' · 推荐' : '全部主题'}
              </option>
              {tags.map((k) => (
                <option key={k} value={k}>
                  {collections[k][0]}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </div>
        )}
      </div>
      {section === 'graphic' ? (
        <GraphicLibrary
          initial={initial}
          busy={busy}
          error={error}
          attach={attach}
          replace={replacing}
          useImage={use}
        />
      ) : (
        <>
          <div className="asset-caption">
            <strong>{list.length} 张</strong>
            {loading ? (
              <>
                <LoaderCircle size={13} className="spin" />
                正在查找 CC0 图片…
              </>
            ) : hasError ? (
              '部分来源暂不可用，已保留可用图片'
            ) : limited ? (
              '静态版提供内置馆藏，自托管版可在线更新馆藏'
            ) : allow ? (
              '逐张筛选 CC0 图片 · 点击可预览出处'
            ) : (
              '内置实图 · 无需联网'
            )}
          </div>
          <div className={'asset-view' + (choice && item ? ' picked-asset' : '')}>
            <div className="asset-list">
              {list.map((a) => (
                <Tile
                  key={assetKey(a)}
                  item={a}
                  selected={!!item && assetKey(item) === assetKey(a)}
                  choose={() => {
                    if (!busy) {
                      pick(a)
                      report('')
                      fail('')
                    }
                  }}
                />
              ))}
              {!list.length && (
                <div className="no-daily">
                  {loading ? '正在寻找图片…' : '这个主题暂时没有符合许可的图片，换个主题试试。'}
                </div>
              )}
            </div>
            {item && (
              <aside className="asset-viewer">
                <button className="back-to-assets mini-link" onClick={() => pick(undefined)}>
                  返回图库
                </button>
                <div className="asset-big">
                  {failed === assetKey(item) ? (
                    <span className="asset-fail">
                      <ImageOff size={25} />
                      图片暂时无法预览
                    </span>
                  ) : (
                    <img
                      crossOrigin="anonymous"
                      referrerPolicy="no-referrer"
                      src={getSrc(item)}
                      alt={item.title}
                      onError={() => fail(assetKey(item))}
                    />
                  )}
                </div>
                <Credit item={item} />
                <p className="credit-hint">
                  可商用，仍请核对画面中的肖像、商标等权益。来源随发稿包一起保存。
                </p>
              </aside>
            )}
          </div>
          <footer className={'dialog-foot' + (choice && item ? ' confirmed-asset' : '')}>
            <span className={'foot-status' + (error ? ' error-text' : '')}>
              {error || (busy ? '正在保存图片…' : attach ? '用于当前模板的封面和题图' : '插图会随稿件保存')}
            </span>
            <div className="push" />
            {attach ? (
              <button className="primary" disabled={!item || busy} onClick={() => attach(item)}>
                用作模板配图
              </button>
            ) : (
              <>
                <button className="outline-btn" disabled={!item || busy} onClick={() => use('cover')}>
                  <PictureInPicture2 size={16} />
                  设为封面
                </button>
                <button className="primary" disabled={!item || busy} onClick={() => use('body')}>
                  {replacing ? '替换所选图片' : '插入正文'}
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </div>
  )
}
