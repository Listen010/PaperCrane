import { assetUrl, imageUrl } from '../lib/assets'
import { useEffect, useRef, useState } from 'react'
import {
  BookmarkCheck,
  CloudUpload,
  FolderDown,
  Users,
  Boxes,
  Download,
  FileBox,
  PackageCheck,
  PackageOpen,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { captureEdition, exemplars, maxBand, parts, roleNames, type Picks } from '../lib/editions'
import { useStudio } from '../studio'
import { Modal, IconButton, Empty, Switch } from './ui'
import { byTheme } from '../content/themes'
import { imagesOf } from '../lib/render'
import { uid, nodeText, type Node } from '../content/article'
import { filename, saveText } from '../lib/export'
import { errorText, resources, browserOnly, store } from '../lib/store'
import {
  downloadPack,
  install,
  makePack,
  packLimit,
  readFeed,
  readPack,
  type FeedRecord,
  type Installation,
  type PersonalTemplate,
  type Pack,
} from '../lib/packs'

function excerpt(node: Node, i: number) {
  return (
    i +
    1 +
    ' · ' +
    (nodeText(node).trim().replace(/\s+/g, ' ').slice(0, 28) ||
      node.attrs?.alt ||
      (
        { image: '单图', photoSet: '组图', horizontalRule: '分隔线', table: '表格' } as Record<string, string>
      )[node.type ?? ''] ||
      '空段落')
  )
}
export function NewTemplate({ capture = false }: { capture?: boolean }) {
  const { article: a, library, close, saveLibrary, notify, show, editor } = useStudio()
  const [name, setName] = useState(''),
    [author, setAuthor] = useState(a.author || ''),
    [license, setLicense] = useState('仅供本人使用')
  const [preferred, setPreferred] = useState(false)
  const [sample, setSample] = useState(false),
    [output, setOutput] = useState(false),
    [error, fail] = useState('')
  const [enabled, enable] = useState(capture)
  const [head, pinHead] = useState(0),
    [tail, pinTail] = useState(0),
    [picks, pick] = useState<Picks>({})
  const nodes = a.body.content ?? []
  const rows = enabled ? exemplars(nodes, head, tail) : []
  function edge(top: boolean) {
    const count = top ? head : tail
    const max = Math.min(maxBand, nodes.length - (top ? tail : head))
    const sample = top ? nodes.slice(0, head) : nodes.slice(nodes.length - tail)
    return (
      <div>
        <label>
          <span>{top ? '固定开头' : '固定结尾'}</span>
          <select
            aria-label={top ? '固定开头' : '固定结尾'}
            value={count}
            onChange={(e) => {
              ;(top ? pinHead : pinTail)(Number(e.target.value))
              pick({})
            }}
          >
            <option value={0}>不附带</option>
            {Array.from({ length: max }, (_, i) => (
              <option key={i} value={i + 1}>
                {top ? '前' : '后'} {i + 1} 段
              </option>
            ))}
          </select>
        </label>
        {sample.map((node, i) => (
          <small key={i}>{excerpt(node, top ? i : nodes.length - tail + i)}</small>
        ))}
      </div>
    )
  }
  const built = byTheme(a.settings.theme)
  const src = imagesOf(a.body)[0]
  const save = async () => {
    try {
      const record: PersonalTemplate = {
        id: uid(),
        name: name.trim(),
        settings: a.settings,
        ...(enabled ? { edition: captureEdition(nodes, head, tail, picks) } : {}),
        cover: sample && src && !/^https:/i.test(src) ? src : built.art,
        ...(sample
          ? {
              sample: {
                title: a.title,
                author: a.author,
                date: a.date,
                settings: a.settings,
                body: a.body,
                cover: a.cover,
                coverCredits: a.coverCredits,
                digest: a.digest,
              },
            }
          : {}),
      }
      const pack = output ? readPack(editor.schema, makePack(record.name, author, license, record)) : null
      const serialized = pack ? JSON.stringify(pack, null, 2) : ''
      if (output && new Blob([serialized]).size > packLimit)
        throw Error('包超过 16 MB，请减少图片或只导出版式')
      await saveLibrary({
        saved: [record, ...library.saved],
        defaultId: preferred ? record.id : library.defaultId,
      })
      if (output) saveText(filename(record.name) + '.pcpack.json', serialized, 'application/json')
      close()
      show('themes')
      notify('已保存到模板中心')
    } catch (e) {
      fail(errorText(e))
    }
  }
  return (
    <Modal
      title={capture ? '从本文提取样刊' : '存为我的模板'}
      icon={BookmarkCheck}
      width={enabled ? 608 : 485}
      close={close}
      footer={
        <>
          <button className="outline-btn" onClick={close}>
            取消
          </button>
          <button
            className="primary"
            disabled={!name.trim() || (output && (!author.trim() || !license.trim()))}
            onClick={save}
          >
            <Save size={15} />
            {output ? '保存并下载' : '保存模板'}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="tpl-summary">
          <img src={imageUrl(built.art)} alt="" />
          <div>
            <b>{built.name} · 自定义版式</b>
            <p>
              主题色 {a.settings.accent.toUpperCase()} · {a.settings.size}px · {a.settings.leading} 倍行高
            </p>
          </div>
        </div>
        <label className="field">
          模板名称
          <input
            placeholder="如：每周三产品简报"
            autoFocus
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="option-note">
          <div>
            <b>设为新稿默认版式</b>
            <p>新建或导入排版时优先使用。可在「设置与帮助」中取消。</p>
          </div>
          <Switch label="设为新稿默认版式" checked={preferred} onChange={setPreferred} />
        </div>
        <div className="option-note">
          <div>
            <b>提取样刊样式</b>
            <p>按段落用途取样，以后可一键复用到别的文章。默认不包含原文。</p>
          </div>
          <Switch label="提取样刊样式" checked={enabled} onChange={enable} />
        </div>
        {enabled && (
          <div className="capture-panel">
            <div className="capture-bands">
              {edge(true)}
              {edge(false)}
            </div>
            {!!(head || tail) && (
              <p className="capture-warning">
                固定头尾会保留所选段落的原文、图片及链接，分享前请核对。可预先写入 {'{{作者}}'} 等字段。
              </p>
            )}
            <strong>选择取样段落</strong>
            <div className="capture-rows">
              {parts.map((key) => {
                const matches = rows.filter((r) => r.key === key)
                if (!matches.length) return null
                return (
                  <label key={key}>
                    <span>{roleNames[key]}</span>
                    <select
                      aria-label={roleNames[key] + '取样'}
                      value={picks[key] ?? matches[0].index}
                      onChange={(e) => pick({ ...picks, [key]: Number(e.target.value) })}
                    >
                      {matches.map((r) => (
                        <option key={r.index} value={r.index}>
                          {excerpt(r.n, r.index)}
                        </option>
                      ))}
                      <option value={-1}>跳过这一类</option>
                    </select>
                  </label>
                )
              })}
            </div>
            <p>
              {rows.length
                ? '只提取段落格式，保留目标稿件的链接、加粗和划线。'
                : '没有可取样的段落，将保存全局版式和已选头尾。'}
            </p>
          </div>
        )}
        <div className="option-note">
          <div>
            <b>附带当前文章作为样稿</b>
            <p>开启后还会保存整篇正文、署名、摘要、封面和图片，可从样稿新建。</p>
          </div>
          <Switch label="附带当前文章作为样稿" checked={sample} onChange={setSample} />
        </div>
        <div className="option-note">
          <div>
            <b>同时导出可分享的素材包</b>
            <p>下载 JSON 文件后，其他人可在素材包中离线安装。</p>
          </div>
          <Switch label="同时导出可分享的素材包" checked={output} onChange={setOutput} />
        </div>
        {output && (
          <>
            <label className="field">
              作者或团队
              <input
                value={author}
                maxLength={80}
                placeholder="填写创作者名称"
                onChange={(e) => setAuthor(e.target.value)}
              />
            </label>
            <label className="field">
              授权说明
              <input
                value={license}
                maxLength={180}
                placeholder="如 CC BY 4.0 或团队内部使用"
                onChange={(e) => setLicense(e.target.value)}
              />
            </label>
            <p className="subtle">
              对外分享前，请确认素材和样稿可以按填写的条款分发。外链图片需要先替换为本地图片。
            </p>
          </>
        )}
        {error && <p className="error-text">{error}</p>}
      </div>
    </Modal>
  )
}
const builtin = assetUrl('/packs/index.json')
const workspace = '/api/materials/index.json'
const fixed = browserOnly ? [builtin] : [workspace, builtin]
export function Packs() {
  const { editor, library, saveLibrary, confirm, close, show, open } = useStudio()
  const [sources, setSources] = useState<string[]>(fixed),
    [url, setUrl] = useState('')
  const [pane, setPane] = useState('发现素材')
  const [available, list] = useState<{ origin: string; entry: FeedRecord }[]>([])
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [msg, inform] = useState('')
  const [review, reviewPack] = useState<{ pack: Pack; origin?: string }>()
  const file = useRef<HTMLInputElement>(null)
  const current = library.packs
  async function run(op: () => Promise<void>) {
    setBusy(true)
    fail('')
    inform('')
    try {
      await op()
    } catch (e) {
      fail(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function reload(next = sources) {
    const ok: typeof available = [],
      bad: string[] = []
    const results = await Promise.allSettled(next.map(readFeed))
    results.forEach((result, i) => {
      const origin = next[i]
      if (result.status === 'fulfilled') ok.push(...result.value.map((entry) => ({ entry, origin })))
      else
        bad.push(
          (origin === builtin ? '内置源' : origin === workspace ? '工作区' : origin) +
            ' · ' +
            errorText(result.reason),
        )
    })
    list(ok)
    if (bad.length) fail(bad.join('；'))
    else inform('已检查 ' + next.length + ' 个来源，共 ' + ok.length + ' 个素材包')
  }
  useEffect(() => {
    void run(async () => {
      const feeds = (await resources.get<string[]>('subscriptions')) ?? []
      const next = [...fixed, ...feeds.filter((s) => !fixed.includes(s))]
      setSources(next)
      await reload(next)
    })
  }, [])
  const add = () =>
    run(async () => {
      const input = url.trim()
      if (!input || sources.includes(input)) throw Error('请输入未添加过的素材索引地址')
      if (sources.length >= 12) throw Error('已达 12 个订阅源上限')
      await readFeed(input)
      const next = [...sources, input]
      await resources.put('subscriptions', next.slice(fixed.length))
      setSources(next)
      setUrl('')
      await reload(next)
      setPane('发现素材')
    })
  const removeSource = (s: string) =>
    run(async () => {
      const next = sources.filter((v) => v !== s)
      await resources.put('subscriptions', next.slice(fixed.length))
      setSources(next)
      await reload(next)
    })
  const loadLocal = (file: File) =>
    run(async () => {
      if (file.size > packLimit) throw Error('素材包需要小于 16 MB')
      const pack = readPack(editor.schema, JSON.parse(await file.text()))
      reviewPack({ pack })
    })
  const commit = () =>
    run(async () => {
      if (!review) return
      const packs = install(current, review.pack, review.origin)
      await saveLibrary({ packs })
      reviewPack(undefined)
      inform('已安装「' + review.pack.name + '」，模板和图片已入库')
      setPane('已安装')
    })
  const remove = (entry: Installation, restore = false) =>
    run(async () => {
      if (restore && entry.previous) {
        await saveLibrary({
          packs: current.map((x) => (x === entry ? { current: entry.previous!, origin: entry.origin } : x)),
        })
        inform('已回到 v' + entry.previous.version)
      } else if (await confirm('卸载素材包', '已插入文章的图片和样式将保留。', '卸载')) {
        await saveLibrary({ packs: current.filter((p) => p !== entry) })
        inform('已卸载')
      }
    })
  const share = () =>
    run(async () => {
      if (!review || browserOnly || review.origin) return
      const { pack } = review
      if (
        !(await confirm(
          '共享到本工作区',
          '「' +
            pack.name +
            '」中的模板、样稿、片段和配图将对当前服务器的工作区成员开放下载。同编号的旧版将被替换，请确认内容和授权。',
          '确认共享',
        ))
      )
        return
      await store.sharePack(pack)
      reviewPack(undefined)
      setPane('发现素材')
      await reload()
      inform('已共享「' + pack.name + '」，成员可从发现素材安装')
    })
  const unshare = (entry: FeedRecord) =>
    run(async () => {
      if (
        !(await confirm(
          '取消工作区共享',
          '停止提供「' + entry.name + '」下载。各浏览器已安装的版本和文章不受影响。',
          '停止共享',
        ))
      )
        return
      await store.unsharePack(entry.sha256)
      await reload()
      inform('已停止共享')
    })
  const take = (entry: FeedRecord) =>
    run(async () => {
      const pack = await downloadPack(editor.schema, entry)
      saveText(pack.id + '.v' + pack.version + '.pcpack.json', JSON.stringify(pack), 'application/json')
      inform('已下载，可在「制作素材包」载入旧包制作新版')
    })
  const summary = (p: Pack) =>
    p.templates.length + ' 套模板 · ' + p.images.length + ' 张图片 · ' + p.blocks.length + ' 个组件'
  const originName = (s?: string) =>
    s === workspace
      ? '本工作区'
      : s === builtin
        ? '随应用提供'
        : s
          ? new URL(s, location.origin).host
          : '本地文件'
  const asset = review?.pack
  return (
    <Modal
      width={680}
      title="素材包管理"
      icon={Boxes}
      close={close}
      className="pack-dialog"
      footer={
        <>
          <span className={'foot-status' + (error ? ' error-text' : '')}>
            {error || (busy ? '正在读取素材…' : msg)}
          </span>
          <div className="push" />
          {asset ? (
            <>
              <button className="outline-btn" onClick={() => reviewPack(undefined)}>
                返回
              </button>
              {!browserOnly && !review?.origin && (
                <button className="outline-btn" disabled={busy} onClick={share}>
                  <CloudUpload size={15} />
                  共享到工作区
                </button>
              )}
              <button className="primary" disabled={busy} onClick={commit}>
                确认安装
              </button>
            </>
          ) : (
            <>
              <button className="outline-btn" onClick={() => open('makePack')}>
                <PackagePlus size={15} />
                制作素材包
              </button>
              <button className="outline-btn" onClick={() => file.current?.click()}>
                <Upload size={15} />
                本地导入
              </button>
              <input
                hidden
                ref={file}
                type="file"
                accept=".json,.pcpack"
                onChange={(e) => {
                  if (e.target.files?.[0]) void loadLocal(e.target.files[0])
                  e.target.value = ''
                }}
              />
              <button
                className="primary"
                onClick={() => {
                  show('themes')
                  close()
                }}
              >
                回到模板中心
              </button>
            </>
          )}
        </>
      }
    >
      {asset ? (
        <div className="stack">
          <div className="between">
            <h3>
              {asset.name} · v{asset.version}
            </h3>
            <span className="engine">
              <ShieldCheck size={15} />
              {review.origin ? '已核对文件摘要' : '已检查包格式'}
            </span>
          </div>
          <p>{summary(asset)}</p>
          <div className="pack-data">
            <b>作者</b>
            <span>{asset.author}</span>
            <b>授权</b>
            <span>{asset.license}</span>
            <b>来源</b>
            <span>{originName(review?.origin)}</span>
            {asset.source && (
              <>
                <b>出处</b>
                <a href={asset.source} rel="noreferrer" target="_blank">
                  {asset.source}
                </a>
              </>
            )}
          </div>
          <div className="pack-samples">
            {asset.templates.map((t) => (
              <figure key={t.id}>
                <img src={imageUrl(t.cover)} alt="" />
                <figcaption>{t.name}</figcaption>
              </figure>
            ))}
            {asset.images.map((t, i) => (
              <figure key={i}>
                <img src={imageUrl(t.src)} alt="" />
                <figcaption>{t.name}</figcaption>
              </figure>
            ))}
          </div>
          {asset.blocks.length > 0 && <p>组件　{asset.blocks.map((b) => b.name).join('、')}</p>}
          <p className="subtle">安装到当前浏览器。请确认来源可信并核实授权，更新后可回退到上一个版本。</p>
        </div>
      ) : (
        <>
          <div className="between">
            <div className="segmented">
              {['发现素材', '已安装', '订阅源'].map((v) => (
                <button
                  key={v}
                  aria-pressed={pane === v}
                  onClick={() => {
                    setPane(v)
                    fail('')
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            <button className="mini-link" disabled={busy} onClick={() => run(() => reload())}>
              <RefreshCw size={15} className={busy ? 'spin' : ''} />
              检查更新
            </button>
          </div>
          {pane === '发现素材' && (
            <div>
              {available.map(({ entry, origin }) => {
                const old = current.find((i) => i.current.id === entry.id)
                const installed = old && old.current.version >= entry.version
                return (
                  <div className="pack-row" key={origin + entry.id}>
                    <div className="square-icon">
                      {origin === workspace ? <Users size={22} /> : <PackageOpen size={22} />}
                    </div>
                    <div>
                      <b>{entry.name}</b>
                      <p>
                        v{entry.version} · {originName(origin)}
                      </p>
                    </div>
                    <div className="push" />
                    {origin === workspace && (
                      <>
                        <IconButton
                          label="下载工作区素材包"
                          icon={FolderDown}
                          disabled={busy}
                          onClick={() => take(entry)}
                        />
                        <IconButton
                          label="取消共享"
                          icon={Trash2}
                          disabled={busy}
                          onClick={() => unshare(entry)}
                        />
                      </>
                    )}
                    <button
                      className="soft-btn"
                      disabled={installed || busy}
                      onClick={() =>
                        run(async () =>
                          reviewPack({ pack: await downloadPack(editor.schema, entry), origin }),
                        )
                      }
                    >
                      {installed ? '已安装' : old ? '查看更新' : '查看并安装'}
                    </button>
                  </div>
                )
              })}
              {!busy && !available.length && <Empty title="暂无可用的素材" icon={FileBox} />}
              <p className="hint-box">
                {!browserOnly && '从「制作素材包」或「本地导入」共享给工作区成员。'}
                打开此窗口时检查已订阅的索引。只有确认安装后才会改变素材库，已排好的文章保持原样。
              </p>
            </div>
          )}
          {pane === '已安装' && (
            <div>
              {current.map((item) => (
                <div className="pack-row" key={item.current.id}>
                  <div className="square-icon">
                    <PackageCheck size={22} />
                  </div>
                  <div>
                    <b>
                      {item.current.name} · v{item.current.version}
                    </b>
                    <p>{summary(item.current)}</p>
                    <p>
                      {item.current.author} · {item.current.license}
                    </p>
                  </div>
                  <div className="push" />
                  {item.previous && (
                    <button className="mini-link" onClick={() => remove(item, true)}>
                      <RotateCcw size={14} />
                      回退
                    </button>
                  )}
                  <IconButton
                    label="导出素材包"
                    icon={Download}
                    onClick={() =>
                      saveText(
                        item.current.id + '.pcpack.json',
                        JSON.stringify(item.current),
                        'application/json',
                      )
                    }
                  />
                  <IconButton label="卸载素材包" icon={Trash2} onClick={() => remove(item)} />
                </div>
              ))}
              {!current.length && (
                <Empty title="还没有安装素材包" icon={PackageOpen}>
                  <button className="link" onClick={() => setPane('发现素材')}>
                    查看可用素材
                  </button>
                </Empty>
              )}
            </div>
          )}
          {pane === '订阅源' && (
            <div className="stack source-editor">
              <label className="field">
                添加可信素材索引
                <div className="search-line">
                  <input
                    value={url}
                    placeholder="https://example.org/packs/index.json"
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <button className="primary" disabled={!url.trim() || busy} onClick={add}>
                    订阅
                  </button>
                </div>
              </label>
              <p className="subtle">
                可用自己的静态站点或团队服务器发布索引。第三方源需要支持跨域请求。请勿在地址里填写访问密钥。
              </p>
              {sources.map((s) => (
                <div className="between" key={s}>
                  <span className="break">
                    {s === builtin
                      ? '内置示例源　' + s
                      : s === workspace
                        ? '本工作区 · 同一服务器的编辑可共享素材包'
                        : s}
                  </span>
                  {!fixed.includes(s) && (
                    <button className="mini-link" onClick={() => removeSource(s)}>
                      移除
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
