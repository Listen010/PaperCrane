import { imageUrl } from '../lib/assets'
import { useMemo, useState } from 'react'
import { GitCompareArrows, CheckCheck } from 'lucide-react'
import { bodyOf, safeImage, measure, type Article } from '../content/article'
import { differences, restoreChanges, type Change } from '../lib/changes'
import { render } from '../lib/render'
import { errorText } from '../lib/store'
import { useStudio } from '../studio'
import { Modal, Empty } from './ui'
import './changes.css'

function marked(value: string, other: string) {
  if (!value) return <em>无内容</em>
  if (value === other) return value
  let left = 0,
    right = 0
  const min = Math.min(value.length, other.length)
  while (left < min && value[left] === other[left]) ++left
  while (right < min - left && value[value.length - right - 1] === other[other.length - right - 1]) ++right
  if (/[\uD800-\uDBFF]/.test(value[left - 1])) left--
  if (/[\uDC00-\uDFFF]/.test(value[value.length - right])) right--
  const end = value.length - right
  return (
    <>
      {value.slice(0, left)}
      <mark>{value.slice(left, end)}</mark>
      {value.slice(end)}
    </>
  )
}

function side(c: Change, article: Article, prior: boolean) {
  const value = prior ? c.before : c.after
  const images = prior ? c.was : c.now
  const blocks = prior ? c.old : c.current
  const style = c.label === '局部格式或属性' && blocks.length && !images.some((src) => /^https?:/i.test(src))
  return (
    <div className="change-side">
      <small>{prior ? '历史版本' : '当前稿'}</small>
      {style ? (
        <div
          className="rendered change-style"
          inert
          style={{ background: article.settings.page }}
          dangerouslySetInnerHTML={{ __html: render({ ...article, body: bodyOf(blocks) }) }}
        />
      ) : (
        <>
          {images.length > 0 && (
            <div className="change-images">
              {images
                .slice(0, 12)
                .map((url, i) =>
                  safeImage(url) && !/^https/i.test(url) ? (
                    <img src={imageUrl(url)} alt={'图片 ' + (i + 1)} key={i} loading="lazy" />
                  ) : (
                    <span key={i}>外链图</span>
                  ),
                )}
              {images.length > 12 && <span>共 {images.length} 张</span>}
            </div>
          )}
          <div className="change-copy">{marked(value, prior ? c.after : c.before)}</div>
        </>
      )}
    </div>
  )
}

export function Changes({ earlier, caption, back }: { earlier: Article; caption: string; back: () => void }) {
  const { article, apply } = useStudio()
  const changes = useMemo(() => differences(earlier, article), [earlier, article])
  const [selected, select] = useState(new Set<number>())
  const [limit, more] = useState(40)
  const [result, show] = useState<Article>()
  const [error, fail] = useState('')
  const [pending, busy] = useState(false)
  const all = changes.length === selected.size
  function toggle(i: number) {
    const next = new Set(selected)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    select(next)
    fail('')
  }
  async function restore(preview: boolean) {
    try {
      busy(true)
      const next = result ?? restoreChanges(earlier, article, changes, selected)
      if (preview) show(next)
      else await apply(next, '恢复所选改动')
    } catch (e) {
      fail(errorText(e))
    } finally {
      busy(false)
    }
  }
  const external = result && measure(result.body).external
  return (
    <Modal
      title={result ? '恢复后的文章' : '对比当前稿'}
      width={858}
      icon={GitCompareArrows}
      className="changes-dialog"
      close={() => (result ? show(undefined) : back())}
      footer={
        <>
          <button
            className="outline-btn"
            disabled={pending}
            onClick={() => (result ? show(undefined) : back())}
          >
            {result ? '返回对比' : '返回历史'}
          </button>
          <span className="foot-status">所选内容将换回历史版本，恢复前自动备份</span>
          <div className="push" />
          {!result && (
            <button className="soft-btn" disabled={!selected.size || pending} onClick={() => restore(true)}>
              预览结果
            </button>
          )}
          <button className="primary" disabled={!selected.size || pending} onClick={() => restore(false)}>
            恢复所选（{selected.size}）
          </button>
        </>
      }
    >
      {error && (
        <div className="error-text" role="alert">
          {error}
        </div>
      )}
      {result ? (
        <div className="change-result">
          {!!external && <p>含 {external} 张外链图，预览将从原站加载。</p>}
          <div
            className="rendered"
            style={{ background: result.settings.page }}
            dangerouslySetInnerHTML={{ __html: render(result, { header: true }) }}
          />
        </div>
      ) : (
        <>
          <div className="change-tools">
            <span>{caption}</span>
            <div className="push" />
            <b>{changes.length} 处变化</b>
            {!!changes.length && (
              <button
                className="text-btn"
                onClick={() => {
                  select(new Set(all ? [] : changes.keys()))
                  fail('')
                }}
              >
                {all ? '清空选择' : '全选'}
              </button>
            )}
          </div>
          {changes.length === 0 && <Empty icon={CheckCheck} title="两个版本内容相同" />}
          {changes.slice(0, limit).map((c, i) => (
            <article className={'change-card' + (selected.has(i) ? ' chosen' : '')} key={i}>
              <label>
                <input
                  type="checkbox"
                  aria-label={'恢复' + c.label + ' ' + (i + 1)}
                  checked={selected.has(i)}
                  onChange={() => toggle(i)}
                />
                {c.label}
                {c.field === 'body' && (
                  <small>
                    {!c.current.length
                      ? '原有 ' + c.old.length + ' 块'
                      : '当前第 ' + (c.start + 1) + ' 块' + (c.size > 1 ? '起，共 ' + c.size + ' 块' : '')}
                  </small>
                )}
                {!c.old.length && c.field === 'body' && <small>选中将移除</small>}
              </label>
              <div className="change-sides">
                {side(c, earlier, true)}
                {side(c, article, false)}
              </div>
            </article>
          ))}
          {limit < changes.length && (
            <button className="soft-btn wide" onClick={() => more(limit + 40)}>
              继续查看 · 余 {changes.length - limit} 处
            </button>
          )}
        </>
      )}
    </Modal>
  )
}
