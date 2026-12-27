import { useMemo, useRef, useState } from 'react'
import { Check, Columns3, FilePlus2, BookmarkPlus } from 'lucide-react'
import { allEditions, isOriginal, originals } from '../content/editions'
import { themes } from '../content/themes'
import { measure, type Article } from '../content/article'
import { useStudio } from '../studio'
import { applyPlan, localPlan, recommend, standard } from '../lib/auto'
import { applyEdition } from '../lib/editions'
import { fieldNames } from '../lib/fields'
import { render } from '../lib/render'
import { errorText } from '../lib/store'
import type { PersonalTemplate } from '../lib/packs'
import { Modal } from './ui'
import './editions.css'

function Reader({ article }: { article: Article }) {
  const html = useMemo(() => render(article, { header: true }), [article])
  return (
    <div
      className="edition-page rendered"
      style={{ background: article.settings.page }}
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(ev) => {
        if ((ev.target as Element).closest('a')) ev.preventDefault()
      }}
    />
  )
}
type Slot = 0 | 1 | 2
export function EditionDialog({ initial }: { initial: string }) {
  const { article, close, open, apply, create, library } = useStudio()
  const profiles = useMemo(() => allEditions(library), [library])
  const all = useMemo<PersonalTemplate[]>(
    () => [...profiles, ...themes.map((t) => ({ ...t, cover: t.art }))],
    [profiles],
  )
  const ranked = useMemo(() => {
    const ids = [article.settings.theme, ...recommend(article)]
    const score = (p: PersonalTemplate) =>
      ids.includes(p.settings.theme) ? ids.indexOf(p.settings.theme) : 100
    return [...originals].sort((a, b) => score(a) - score(b))
  }, [article])
  const stats = useMemo(() => measure(article.body), [article])
  const first = all.find((t) => t.id === initial) ?? all.find((t) => t.id === library.defaultId) ?? ranked[0]
  const second = ranked.find((t) => t.settings.theme !== first.settings.theme)!
  const [ids, show] = useState([first.id, second.id])
  const [selected, select] = useState<1 | 2>(1)
  const [active, view] = useState<Slot>(1)
  const [keepLocal, protect] = useState(false)
  const [recognize, organize] = useState(!stats.headings && !!stats.words)
  const [sticky, stick] = useState(true)
  const [remove, clear] = useState([false, false])
  const hasBands = article.body.content?.some((n) => !!n.attrs?.pcBand)
  const [bands, setBands] = useState<[boolean, boolean][]>([
    [!isOriginal(first.id), !isOriginal(first.id)],
    [false, false],
  ])
  const [busy, doing] = useState(false)
  const [error, report] = useState('')
  const readers = useRef<(HTMLDivElement | null)[]>([])
  const observed = useRef(new WeakMap<HTMLDivElement, number>())
  const base = useMemo(
    () =>
      recognize
        ? applyPlan(
            article,
            localPlan(article),
            { ...standard, emphasis: false, split: false },
            article.settings,
          ).article
        : article,
    [article, recognize],
  )
  const versions = useMemo(
    () =>
      ids.map((id, i) => {
        const model = all.find((t) => t.id === id) ?? ranked[i]
        const [header, footer] = bands[i]
        return {
          model,
          ...applyEdition(base, model.settings, model.edition, {
            keepLocal,
            header,
            footer,
            removeBands: remove[i],
          }),
        }
      }),
    [ids, all, ranked, base, bands, keepLocal, remove],
  )
  const choice = versions[selected - 1]
  const unresolved = fieldNames(choice.article)
  const sizeError = useMemo(
    () =>
      new Blob([JSON.stringify(choice.article)]).size > 24 * 1024 * 1024 - 8192
        ? '稿件超过 24 MiB，请减少固定头尾中的图片。'
        : '',
    [choice],
  )
  const item = choice.model
  const issue = error || sizeError
  const sets = [
    { name: '我的模板', items: library.saved },
    { name: '已安装', items: library.packs.flatMap((p) => p.current.templates) },
    { name: '纸鹤样刊', items: originals },
    { name: '基础主题', items: themes },
  ]
  function focus(slot: Slot) {
    if (slot) select(slot)
    view(slot)
    report('')
  }
  function choose(i: 1 | 2, id: string) {
    const next = ids.slice()
    next[i - 1] = id
    show(next)
    clear((items) => items.map((v, k) => (k === i - 1 ? false : v)))
    const indexes = bands.slice()
    indexes[i - 1] = [!isOriginal(id), !isOriginal(id)]
    setBands(indexes)
    focus(i)
  }
  function together(el: HTMLDivElement) {
    if (!sticky) return
    if (Math.abs((observed.current.get(el) ?? -20) - el.scrollTop) < 2) return
    const progress = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
    for (const node of readers.current)
      if (node && node !== el) {
        node.scrollTop = progress * (node.scrollHeight - node.clientHeight)
        observed.current.set(node, node.scrollTop)
      }
  }
  async function commit(fresh: boolean) {
    if (busy) return
    doing(true)
    report('')
    try {
      if (fresh) await create(choice.article)
      else await apply(choice.article, '套用「' + item.name + '」')
    } catch (e) {
      report(errorText(e))
    } finally {
      doing(false)
    }
  }
  function edge(index: 0 | 1) {
    const count = (index === 0 ? item.edition?.header : item.edition?.footer)?.length
    if (!count) return null
    return (
      <label>
        <input
          type="checkbox"
          checked={!remove[selected - 1] && bands[selected - 1][index]}
          disabled={remove[selected - 1]}
          onChange={(ev) => {
            const next = bands.map((row) => [...row] as [boolean, boolean])
            next[selected - 1][index] = ev.target.checked
            setBands(next)
          }}
        />
        {index === 0 ? '套用固定开头' : '套用固定结尾'}（{count} 段）
      </label>
    )
  }
  return (
    <Modal
      icon={Columns3}
      title="样刊套版"
      width={1234}
      close={close}
      className="edition-dialog"
      footer={
        <>
          <div className={'edition-note' + (issue ? ' bad' : '')} role={issue ? 'alert' : 'status'}>
            {issue ||
              choice.alerts.join('，') ||
              (unresolved.length
                ? '还有 ' + unresolved.length + ' 个模板字段待填写'
                : (selected === 1 ? '方案 A' : '方案 B') +
                  ' · ' +
                  item.name +
                  ' · ' +
                  (choice.count ? '套用 ' + choice.count + ' 处样式' : '全局版式') +
                  '，正文文字与图片保留')}
          </div>
          <button className="outline-btn" disabled={!!sizeError || busy} onClick={() => commit(true)}>
            <FilePlus2 size={15} />
            另存新稿
          </button>
          <button className="primary" disabled={!!sizeError || busy} onClick={() => commit(false)}>
            <Check size={16} />
            套用方案 {selected === 1 ? 'A' : 'B'}
          </button>
        </>
      }
    >
      <div className="edition-top">
        <label>
          <input type="checkbox" checked={recognize} onChange={(e) => organize(e.target.checked)} />
          识别标题和引用
        </label>
        <label>
          <input type="checkbox" checked={keepLocal} onChange={(e) => protect(e.target.checked)} />
          保留手调样式
        </label>
        <label className="edition-sync">
          <input type="checkbox" checked={sticky} onChange={(e) => stick(e.target.checked)} />
          同步滚动
        </label>
        <div className="push" />
        <button className="mini-link" onClick={() => open('capture')}>
          <BookmarkPlus size={15} />
          从本文提取样刊
        </button>
      </div>
      <div className="edition-mobile">
        {(['原稿', '方案 A', '方案 B'] as const).map((v, i) => (
          <button key={i} aria-pressed={active === i} onClick={() => focus(i as Slot)}>
            {v}
          </button>
        ))}
      </div>
      <div className="edition-grid">
        {([0, 1, 2] as const).map((i) => {
          const v = versions[i - 1]
          const slot = i === 1 ? 'A' : 'B'
          const chosen = i === selected
          return (
            <section
              key={i}
              className={'edition-column' + (chosen ? ' selected' : '') + (i === active ? ' shown' : '')}
            >
              <div className="edition-label">
                {i === 0 ? (
                  <>
                    <b>当前原稿</b>
                    <small>
                      {stats.words} 字 · {stats.images} 张图
                    </small>
                  </>
                ) : (
                  <>
                    <button aria-label={'选择方案 ' + slot} aria-pressed={chosen} onClick={() => focus(i)}>
                      <b>{chosen ? <Check size={16} /> : slot}</b>方案 {slot}
                    </button>
                    <i style={{ background: v.model.settings.accent }} />
                    <select
                      aria-label={'方案 ' + slot + ' 样刊'}
                      value={v.model.id}
                      onChange={(e) => choose(i, e.target.value)}
                    >
                      {sets
                        .filter((s) => s.items.length)
                        .map((s) => (
                          <optgroup key={s.name} label={s.name}>
                            {s.items.map((model) => (
                              <option value={model.id} key={model.id}>
                                {model.name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                    </select>
                  </>
                )}
              </div>
              <div
                className="edition-scroll"
                ref={(el) => {
                  readers.current[i] = el
                }}
                onScroll={(ev) => together(ev.currentTarget)}
                onClick={() => {
                  if (i) focus(i)
                }}
              >
                <Reader article={i ? v.article : article} />
              </div>
            </section>
          )
        })}
      </div>
      <div className="edition-controls">
        <b>方案 {selected === 1 ? 'A' : 'B'}</b>
        {edge(0)}
        {edge(1)}
        {hasBands && (
          <label>
            <input
              type="checkbox"
              checked={remove[selected - 1]}
              onChange={(e) => {
                const active = e.target.checked
                clear((items) => items.map((v, k) => (k === selected - 1 ? active : v)))
              }}
            />
            去掉旧固定头尾
          </label>
        )}
        <small>
          {remove[selected - 1]
            ? '只移除样刊加入且未经改动的头尾，保留手改内容。'
            : item.edition?.header?.length || item.edition?.footer?.length
              ? '勾选后会加入对应内容，已手改的头尾会保留。'
              : '只应用版式，已有头尾不变。'}
        </small>
      </div>
    </Modal>
  )
}
