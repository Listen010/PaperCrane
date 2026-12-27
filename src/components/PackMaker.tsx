import { imageUrl } from '../lib/assets'
import { useMemo, useRef, useState } from 'react'
import { Box, Check, CloudUpload, Download, FileJson, FolderInput, ImagePlus } from 'lucide-react'
import { Modal } from './ui'
import { useStudio } from '../studio'
import { packLimit, readPack, type Pack, type PersonalTemplate } from '../lib/packs'
import { errorText, store, browserOnly } from '../lib/store'
import { imageFile } from '../lib/import'
import { uid } from '../content/article'
import { byTheme } from '../content/themes'
import { saveText } from '../lib/export'
type Choice =
  | { kind: 'templates'; item: Pack['templates'][number] }
  | { kind: 'images'; item: Pack['images'][number] }
  | { kind: 'blocks'; item: Pack['blocks'][number] }
const items = (pack: Pick<Pack, 'templates' | 'images' | 'blocks'>): Choice[] => [
  ...pack.templates.map((item) => ({ kind: 'templates' as const, item })),
  ...pack.images.map((item) => ({ kind: 'images' as const, item })),
  ...pack.blocks.map((item) => ({ kind: 'blocks' as const, item })),
]
export function PackMaker() {
  const { article, editor, library, open, close, notify, confirm } = useStudio()
  const [base, setBase] = useState<Pack | null>(null),
    [additions, setAdditions] = useState<Pack['images']>([])
  const [key] = useState(() => uid().slice(0, 12))
  const [selected, setSelected] = useState<Set<string>>(() => new Set(['current']))
  const [name, setName] = useState(''),
    [author, setAuthor] = useState(article.author)
  const [license, setLicense] = useState('仅供团队内部使用'),
    [source, setSource] = useState('')
  const [err, fail] = useState(''),
    [loading, pending] = useState(false)
  const prior = useRef<HTMLInputElement>(null),
    photos = useRef<HTMLInputElement>(null)
  const current = useMemo<PersonalTemplate>(
    () => ({
      id: 'current',
      name: '当前版式',
      settings: article.settings,
      cover: byTheme(article.settings.theme).art,
    }),
    [article],
  )
  const groups: { name: string; key: string; list: Choice[] }[] = [
    { name: '已有资源', key: 'old', list: base ? items(base) : [] },
    { name: '本次添加的图片', key: 'added', list: items({ images: additions, templates: [], blocks: [] }) },
    {
      name: '我的模板',
      key: 'mine',
      list: [
        { kind: 'templates', item: current },
        ...library.saved.map((item) => ({ kind: 'templates' as const, item })),
      ],
    },
    {
      name: '我的图片与片段',
      key: 'other',
      list: items({ templates: [], images: library.uploads, blocks: library.snippets }),
    },
  ]
  const keyOf = (group: string, i: number) => (group === 'mine' && i === 0 ? 'current' : group + '-' + i)
  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }
  async function loadPrevious(file: File) {
    fail('')
    try {
      if (file.size > packLimit) throw Error('旧版包应小于 16 MB')
      const pack = readPack(editor.schema, JSON.parse(await file.text()))
      setBase(pack)
      setName(pack.name)
      setAuthor(pack.author)
      setLicense(pack.license)
      setSource(pack.source ?? '')
      setSelected(new Set(items(pack).map((_, i) => keyOf('old', i))))
    } catch (e) {
      fail(errorText(e))
    }
  }
  async function addPhotos(files: File[]) {
    pending(true)
    fail('')
    try {
      const photos: Pack['images'] = []
      for (const file of files) {
        const item = await imageFile(file)
        photos.push({ name: (item.attrs!.alt || '上传图片').slice(0, 80), src: item.attrs!.src })
        if (photos.reduce((total, p) => total + p.src.length, 0) > packLimit)
          throw Error('本次图片总量超过 16 MB，请分批制作')
      }
      const next = new Set(selected)
      photos.forEach((_, i) => next.add(keyOf('added', i + additions.length)))
      setAdditions([...additions, ...photos])
      setSelected(next)
    } catch (e) {
      fail(errorText(e))
    } finally {
      pending(false)
    }
  }
  const version = (base?.version ?? 0) + 1
  async function save(share = false) {
    pending(true)
    fail('')
    try {
      const pkg: Pack = {
        format: 'papercrane-pack',
        id: base?.id || 'studio-' + key,
        version,
        name: name.trim(),
        author: author.trim(),
        license: license.trim(),
        source: source.trim(),
        templates: [],
        blocks: [],
        images: [],
      }
      if (pkg.source && !/^https:\/\/[^\s]+$/i.test(pkg.source)) throw Error('出处网址请使用 HTTPS')
      for (const g of groups)
        g.list.forEach((c, i) => {
          if (!selected.has(keyOf(g.key, i))) return
          if (c.kind === 'images') pkg.images.push(c.item)
          if (c.kind === 'blocks') pkg.blocks.push(c.item)
          if (c.kind === 'templates')
            pkg.templates.push(c.item === current ? { ...current, name: pkg.name.slice(0, 32) } : c.item)
        })
      const normalized = readPack(editor.schema, pkg)
      const value = JSON.stringify(normalized, null, 2)
      if (new Blob([value]).size > packLimit) throw Error('文件超过 16 MB，请减少所选素材')
      if (share) {
        if (
          !(await confirm(
            '共享到本工作区',
            '「' +
              normalized.name +
              '」中的模板、样稿、片段和配图将对当前服务器的工作区成员开放下载。同编号的旧版将被替换，请确认内容和授权。',
            '确认共享',
          ))
        )
          return
        await store.sharePack(normalized)
        open('packs')
        notify('已共享 v' + version + '，工作区成员可在发现素材安装')
        return
      }
      saveText(pkg.id + '.v' + version + '.pcpack.json', value, 'application/json')
      close()
      notify('已导出 v' + version + '，可离线导入或发布到订阅源')
    } catch (e) {
      fail(errorText(e))
    } finally {
      pending(false)
    }
  }
  const disabled = loading || !selected.size || !name.trim() || !author.trim() || !license.trim()
  return (
    <Modal
      width={760}
      title="制作素材包"
      icon={Box}
      close={() => {
        if (!loading) close()
      }}
      className="maker-dialog"
      footer={
        <>
          <span className={'foot-status' + (err ? ' error-text' : '')}>
            {err || '已选 ' + selected.size + ' 项 · 即将生成 v' + version}
          </span>
          <div className="push" />
          <button className="outline-btn" disabled={loading} onClick={() => open('packs')}>
            返回素材包
          </button>
          {!browserOnly && (
            <button className="outline-btn" disabled={disabled} onClick={() => save(true)}>
              <CloudUpload size={15} />
              共享到工作区
            </button>
          )}
          <button className="primary" disabled={disabled} onClick={() => save()}>
            <Download size={15} />
            导出 v{version}
          </button>
        </>
      }
    >
      <div className="maker-form stack">
        <button className="soft-btn" onClick={() => prior.current?.click()}>
          <FolderInput size={15} />
          载入旧包，制作新版
        </button>
        <input
          type="file"
          ref={prior}
          hidden
          accept=".json,.pcpack"
          aria-label="读取旧素材包"
          onChange={(e) => {
            if (e.target.files?.[0]) void loadPrevious(e.target.files[0])
            e.target.value = ''
          }}
        />
        {base && (
          <p className="subtle">
            沿用 {base.id}，从 v{base.version} 升级到 v{version}。可取消勾选要替换的旧内容。
          </p>
        )}
        <label className="field">
          素材包名称
          <input
            value={name}
            maxLength={60}
            placeholder="如：编辑部的秋日灵感"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          创作者
          <input value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)} />
        </label>
        <label className="field">
          授权说明
          <input value={license} maxLength={180} onChange={(e) => setLicense(e.target.value)} />
        </label>
        <label className="field">
          原始出处（选填）
          <input
            placeholder="https://"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            maxLength={500}
          />
        </label>
        <p className="subtle">当前版式只含样式。标有「含样稿」的模板会打包原文和图片，请核实授权后再分享。</p>
      </div>
      <div className="maker-list">
        <button className="outline-btn wide" onClick={() => photos.current?.click()} disabled={loading}>
          <ImagePlus size={16} />
          从电脑添加配图
        </button>
        <input
          type="file"
          hidden
          ref={photos}
          multiple
          aria-label="添加素材包配图"
          accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
          onChange={(e) => {
            if (e.target.files?.length) void addPhotos(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        {groups
          .filter((g) => g.list.length)
          .map((g) => (
            <div key={g.key}>
              <h3>{g.name}</h3>
              {g.list.map((c, i) => {
                const key = keyOf(g.key, i)
                return (
                  <button
                    className="maker-choice"
                    key={key}
                    aria-pressed={selected.has(key)}
                    onClick={() => toggle(key)}
                  >
                    {c.kind === 'blocks' ? (
                      <div className="square-icon">
                        <FileJson size={16} />
                      </div>
                    ) : (
                      <img src={imageUrl(c.kind === 'templates' ? c.item.cover : c.item.src)} alt="" />
                    )}
                    <span>
                      <b>{c.item.name}</b>
                      <small>
                        {c.kind === 'images'
                          ? '图片'
                          : c.kind === 'templates'
                            ? c.item.edition && !c.item.sample
                              ? c.item.edition.header?.length || c.item.edition.footer?.length
                                ? '样刊含固定头尾'
                                : '样刊样式'
                              : c.item.sample
                                ? '模板 · 含样稿'
                                : '模板'
                            : '可编辑片段'}
                      </small>
                    </span>
                    <i>{selected.has(key) && <Check size={13} />}</i>
                  </button>
                )
              })}
            </div>
          ))}
        {!library.saved.length && !base && (
          <p className="hint-box">
            需要更多模板时，回到编辑台点「存为我的模板」。段落菜单的「收藏片段」也可选入素材包。
          </p>
        )}
      </div>
    </Modal>
  )
}
