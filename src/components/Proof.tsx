import { useMemo, useState } from 'react'
import { ArrowRight, Check, CircleCheck, LocateFixed, Save, SpellCheck2 } from 'lucide-react'
import { useStudio } from '../studio'
import { goTo } from '../lib/editor'
import { scanArticle, applyFixes, parseRules, labels, type Issue } from '../lib/proof'
import { errorText } from '../lib/store'
import { Modal } from './ui'
import './proof.css'

type Tab = 'fix' | 'review' | 'dictionary'
const visible = (v: string) => v.replaceAll(/\u200b|\ufeff/g, '〔隐藏字符〕').replaceAll(/[\u00a0 \t]/g, '␣')
const where = (i: Issue) =>
  i.target === 'title'
    ? '标题'
    : i.target === 'date'
      ? '日期'
      : i.target === 'digest'
        ? '摘要'
        : (i.target === 'caption' ? '图注 · ' : '') + '第 ' + (i.path[0] + 1) + ' 块'

export function ProofDialog() {
  const { article, editor, open, apply, close, library, saveLibrary } = useStudio()
  const [value, edit] = useState(library.dictionary ?? '')
  const saved = library.dictionary ?? ''
  const [message, tell] = useState('')
  const [failure, fail] = useState('')
  const [busy, work] = useState(false)
  const [category, filter] = useState('')
  const [limit, more] = useState(80)
  const { issues, full } = useMemo(() => scanArticle(article, parseRules(saved)), [article, saved])
  const fix = issues.filter((i) => i.to !== undefined)
  const review = issues.filter((i) => i.to === undefined)
  const recommended = fix.filter((i) => i.recommended)
  const [chosen, choose] = useState(() => new Set(recommended.map((i) => i.id)))
  const [tab, show] = useState<Tab>(() => (fix.length || !review.length ? 'fix' : 'review'))
  const source = tab === 'fix' ? fix : review
  const shown = source.filter((i) => !category || category === i.rule)
  const all = !!shown.length && shown.every((i) => chosen.has(i.id))
  function switchTab(to: Tab) {
    show(to)
    filter('')
    more(80)
    tell('')
    fail('')
  }
  function toggle(items: Issue[], on: boolean) {
    const next = new Set(chosen)
    for (const item of items)
      if (on) next.add(item.id)
      else next.delete(item.id)
    choose(next)
    fail('')
  }
  async function run(action: () => Promise<void>) {
    work(true)
    fail('')
    try {
      await action()
    } catch (e) {
      fail(errorText(e))
    } finally {
      work(false)
    }
  }
  function save() {
    void run(async () => {
      const rules = parseRules(value)
      await saveLibrary({ dictionary: value })
      const found = scanArticle(article, rules).issues
      choose(new Set(found.filter((i) => i.recommended).map((i) => i.id)))
      tell('已保存在当前浏览器，本稿命中 ' + found.filter((i) => i.rule === 'terms').length + ' 处。')
    })
  }
  function fixNow() {
    void run(async () => {
      const next = applyFixes(article, issues, chosen)
      await apply(next, '修正 ' + chosen.size + ' 处')
    })
  }
  function locate(i: Issue) {
    if (i.target === 'digest') {
      open('details')
      return
    }
    close()
    requestAnimationFrame(() => {
      if (i.target === 'title' || i.target === 'date') {
        const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          i.target === 'title' ? '.article-title' : '.byline input[aria-label="日期"]',
        )
        input?.focus()
        input?.setSelectionRange(i.start, i.stop)
        input?.scrollIntoView({ block: 'nearest' })
        return
      }
      if (editor.isDestroyed) return
      goTo(editor, i.path[0])
      if (i.target === 'caption') {
        if (editor.state.doc.child(i.path[0])?.type.name === 'photoSet') open('photos')
        return
      }
      let pos = 0,
        parent = editor.state.doc
      for (const k of i.path) {
        if (k >= parent.childCount) return
        for (let ix = 0; ix < k; ix++) pos += parent.child(ix).nodeSize
        parent = parent.child(k)
        pos++
      }
      if (parent.isTextblock && i.stop <= parent.content.size)
        editor
          .chain()
          .focus()
          .setTextSelection({ from: pos + i.start, to: pos + i.stop })
          .scrollIntoView()
          .run()
    })
  }

  return (
    <Modal
      title="文字校对"
      icon={SpellCheck2}
      width={780}
      className="proof-dialog"
      close={close}
      footer={
        <>
          <div className={'proof-status' + (failure ? ' bad' : '')} role={failure ? 'alert' : 'status'}>
            {failure ||
              message ||
              (tab === 'dictionary'
                ? '保存后会立即重新扫描，不会自动改稿。'
                : full
                  ? '已显示前 800 项，处理后可继续检查。'
                  : tab === 'review'
                    ? '这些提示只供人工核实，不会自动更改。'
                    : '默认只勾选多余空格、隐藏字符和连续空段。')}
          </div>
          <button className="outline-btn" onClick={() => open('check')}>
            发布前检查
          </button>
          {tab === 'dictionary' ? (
            <button className="primary" disabled={busy || saved === value} onClick={save}>
              <Save size={15} />
              保存词表
            </button>
          ) : tab === 'fix' ? (
            <button className="primary" disabled={busy || !chosen.size} onClick={fixNow}>
              <Check size={16} />
              修正所选 {chosen.size} 处
            </button>
          ) : (
            <button className="primary" onClick={close}>
              返回编辑
            </button>
          )}
        </>
      }
    >
      <nav className="proof-tabs" aria-label="校对分组">
        {(
          [
            ['fix', '可修正', fix.length],
            ['review', '待核实', review.length],
            ['dictionary', '个人词表', parseRules(saved).length],
          ] as const
        ).map(([key, label, count]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>
            {label}
            <span>{count}</span>
          </button>
        ))}
      </nav>
      {tab === 'dictionary' ? (
        <div className="proof-terms">
          <h3>统一品牌名和常用词</h3>
          <p>
            每行一条。只写词语会提醒核对。用 <code>=&gt;</code>{' '}
            分隔原词和建议写法，会生成可选的替换项。所有匹配均为字面匹配，最多 80 行。
          </p>
          <textarea
            aria-label="个人词表内容"
            placeholder={'示例（请替换为你的用词）\n纸鹤编辑器 => 纸鹤排版\n限时免费\n内部资料'}
            maxLength={10000}
            value={value}
            onChange={(e) => {
              edit(e.target.value)
              tell('')
              fail('')
            }}
          />
          <p>只保存在当前浏览器。词表和稿件不会发送给外部校对服务。</p>
        </div>
      ) : (
        <>
          <div className="proof-actions">
            <select
              value={category}
              aria-label="筛选校对类型"
              onChange={(e) => {
                filter(e.target.value)
                more(80)
              }}
            >
              <option value="">全部类型（{source.length}）</option>
              {Array.from(new Set(source.map((v) => v.rule))).map((rule) => (
                <option key={rule} value={rule}>
                  {labels[rule]}（{source.filter((s) => s.rule === rule).length}）
                </option>
              ))}
            </select>
            <div className="push" />
            {tab === 'fix' && (
              <>
                <button className="mini-link" onClick={() => choose(new Set(recommended.map((i) => i.id)))}>
                  恢复推荐
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={all}
                    onChange={() => toggle(shown, !all)}
                    disabled={!shown.length}
                  />
                  全选当前
                </label>
              </>
            )}
            {tab === 'review' && review.some((i) => i.rule === 'placeholder') && (
              <button className="mini-link" onClick={() => open('fields')}>
                填写字段
              </button>
            )}
          </div>
          <div className="proof-results" key={tab + category}>
            {!shown.length && (
              <div className="proof-none">
                <CircleCheck size={32} />
                <b>{tab === 'fix' ? '没有发现可批量修正的问题' : '没有命中当前核实规则'}</b>
                <p>
                  {tab === 'fix' && review.length
                    ? '还有 ' + review.length + ' 处需要核实。'
                    : '规则只能识别常见问题，事实、授权和最终文案仍需人工确认。'}
                </p>
                {tab === 'fix' && review.length > 0 && (
                  <button className="soft-btn" onClick={() => switchTab('review')}>
                    查看待核实项
                  </button>
                )}
              </div>
            )}
            {shown.slice(0, limit).map((i) => (
              <div key={i.id} className={'proof-issue' + (chosen.has(i.id) ? ' checked' : '')}>
                <label>
                  {i.to !== undefined && (
                    <input
                      type="checkbox"
                      checked={chosen.has(i.id)}
                      aria-label={'修正' + where(i) + '的' + labels[i.rule]}
                      onChange={(e) => toggle([i], e.target.checked)}
                    />
                  )}
                  <span>
                    <span className="proof-kind">
                      <b>{labels[i.rule]}</b>
                      <small>{where(i)}</small>
                    </span>
                    <span className="proof-fragment">
                      {i.prev}
                      <mark>{visible(i.before) || (i.rule === 'blank' ? '空段' : '▏')}</mark>
                      {i.to !== undefined && (
                        <>
                          <ArrowRight size={13} />
                          <ins>{i.to ? visible(i.to) : '删除'}</ins>
                        </>
                      )}
                      {i.next}
                    </span>
                    <small>{i.message}</small>
                  </span>
                </label>
                <button
                  className="mini-link"
                  onClick={() => locate(i)}
                  aria-label={'定位' + where(i) + '的' + labels[i.rule]}
                >
                  <LocateFixed size={14} />
                  定位
                </button>
              </div>
            ))}
            {shown.length > limit && (
              <button className="soft-btn wide" onClick={() => more(limit + 80)}>
                继续显示 {Math.min(shown.length - limit, 80)} 项
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
