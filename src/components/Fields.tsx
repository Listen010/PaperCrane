import { useMemo, useState } from 'react'
import { FilePlus2, FormInput } from 'lucide-react'
import type { Article } from '../content/article'
import { fieldNames, fillFields } from '../lib/fields'
import { render } from '../lib/render'
import { errorText } from '../lib/store'
import { useStudio } from '../studio'
import { Modal } from './ui'

export function TemplateFields({ sample, exit }: { sample?: Article; exit?: () => void }) {
  const { article, create, apply, close } = useStudio()
  const source = sample ?? article
  const names = useMemo(() => fieldNames(source), [source])
  const [values, set] = useState(() => new Map<string, string>())
  const [error, fail] = useState(''),
    [busy, loading] = useState(false)
  const [preview, show] = useState(false)
  const next = useMemo(() => fillFields(source, values), [source, values])
  const remaining = names.filter((name) => !values.get(name)?.trim()).length
  const invalid =
    next.title.length > 300
      ? '标题超过 300 字，请精简'
      : next.author.length > 80
        ? '署名超过 80 字，请精简'
        : next.date.length > 40
          ? '日期超过 40 字，请精简'
          : (next.digest?.length ?? 0) > 120
            ? '摘要超过 120 字，请精简'
            : ''
  async function save() {
    loading(true)
    fail('')
    try {
      if (sample) await create(next)
      else await apply(next, '填写模板')
    } catch (e) {
      fail(errorText(e))
    } finally {
      loading(false)
    }
  }
  return (
    <Modal
      title={sample ? '填写样稿并新建' : '填写模板字段'}
      width={895}
      icon={FormInput}
      close={exit ?? close}
      className={'fields-dialog' + (preview ? ' show-preview' : '')}
      footer={
        <>
          <span className={'foot-status' + (invalid || error ? ' error-text' : '')}>
            {error ||
              invalid ||
              (remaining
                ? '还有 ' + remaining + ' 项待填，留空将保留原占位符'
                : names.length
                  ? '已填写全部 ' + names.length + ' 项'
                  : '')}
          </span>
          <div className="push" />
          {names.length > 0 && (
            <button className="outline-btn mobile-switch" onClick={() => show(!preview)}>
              {preview ? '继续填写' : '看效果'}
            </button>
          )}
          <button className="outline-btn" onClick={exit ?? close}>
            {names.length ? '取消' : '知道了'}
          </button>
          {names.length > 0 && (
            <button
              className="primary"
              disabled={!!invalid || busy || (!sample && remaining === names.length)}
              onClick={save}
            >
              {sample ? (
                <>
                  <FilePlus2 size={16} />
                  新建文章
                </>
              ) : (
                '应用填写'
              )}
            </button>
          )}
        </>
      }
    >
      <div className="field-form stack">
        <h3>{names.length ? '一次填写，全文替换' : '先在文章里标记可填写的位置'}</h3>
        <p className="subtle">
          {sample
            ? '修改只会用于新建文章，模板原稿会保留。'
            : '在标题、署名、日期或正文里写入双花括号，如「{{活动名称}}」和「{{时间}}」。同名字段只需填写一次。'}
        </p>
        {!names.length && (
          <div className="hint-box">
            {'把稿件存为模板并开启「附带当前文章作为样稿」。下次点击「从样稿新建」时，纸鹤会生成填写表单。'}
          </div>
        )}
        {names.map((name) => (
          <label key={name} className="field">
            {name}
            <textarea
              aria-label={'填写' + name}
              value={values.get(name) ?? ''}
              className="textarea"
              maxLength={5000}
              rows={1}
              placeholder={'填写' + name}
              onChange={(ev) => {
                set(new Map(values).set(name, ev.target.value))
                fail('')
              }}
            />
          </label>
        ))}
      </div>
      <div className="version-preview">
        <div
          className="rendered"
          style={{ background: next.settings.page }}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) e.preventDefault()
          }}
          dangerouslySetInnerHTML={{ __html: render(next, { header: true }) }}
        />
      </div>
    </Modal>
  )
}
