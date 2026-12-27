import { imageUrl } from '../lib/assets'
import { useMemo, useState } from 'react'
import {
  Archive,
  CheckCircle2,
  CircleAlert,
  Copy,
  Eye,
  FileCheck2,
  Image,
  Monitor,
  Smartphone,
} from 'lucide-react'
import { useStudio } from '../studio'
import { MessageCards } from './Details'
import { Modal } from './ui'
import { fieldNames } from '../lib/fields'
import { measure, nodeText } from '../content/article'
import { scanArticle, parseRules } from '../lib/proof'
import { hasSwipe } from '../lib/photos'
import { render, imagesOf } from '../lib/render'
import { copyText, copyImage, saveImage, saveBundle } from '../lib/export'
import { errorText } from '../lib/store'

export function Preview() {
  const { close, article: a, copy, open } = useStudio()
  const [cards, show] = useState(false)
  const [width, setWidth] = useState(375)
  const [expand, setExpanded] = useState(false)
  const html = useMemo(() => render(a, { header: true, expandSwipe: expand }), [a, expand])
  return (
    <Modal
      width={width === 680 ? 830 : 565}
      title="文章预览"
      icon={Eye}
      close={close}
      className="preview-dialog"
      footer={
        <>
          <button className="outline-btn" onClick={() => open('check')}>
            <FileCheck2 size={16} />
            发布前检查
          </button>
          <button
            className="primary"
            onClick={() => {
              copy(false, expand)
              close()
            }}
          >
            <Copy size={16} />
            {expand ? '复制静态版' : '复制到公众号'}
          </button>
        </>
      }
    >
      <nav className="card-toggle">
        <button aria-pressed={!cards} onClick={() => show(false)}>
          正文预览
        </button>
        <button aria-pressed={cards} onClick={() => show(true)}>
          消息卡片
        </button>
        <button onClick={() => open('review')}>送审与批注</button>
      </nav>
      {cards ? (
        <div className="message-view">
          <MessageCards info={a} />
          <button className="soft-btn" onClick={() => open('details')}>
            编辑标题、摘要和封面
          </button>
        </div>
      ) : (
        <>
          <div className="preview-tabs">
            {[320, 375, 414, 680].map((v) => (
              <button key={v} aria-pressed={width === v} onClick={() => setWidth(v)}>
                {v === 680 ? <Monitor size={16} /> : <Smartphone size={15} />}
                {v === 680 ? '桌面' : v + ' px'}
              </button>
            ))}
          </div>
          {hasSwipe(a.body) && (
            <label className="swipe-static">
              <input type="checkbox" checked={expand} onChange={(e) => setExpanded(e.target.checked)} />{' '}
              展开横滑图集为静态版，适合不支持滑动的客户端
            </label>
          )}
          <div className="preview-canvas">
            <div className="preview-device" style={{ width, background: a.settings.page }}>
              <div
                className="rendered"
                dangerouslySetInnerHTML={{ __html: html }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a')) e.preventDefault()
                }}
              />
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}
export function CheckDialog() {
  const { close, article: a, copy, open, library } = useStudio()
  const { issues } = useMemo(
    () => scanArticle(a, parseRules(library.dictionary ?? '')),
    [a, library.dictionary],
  )
  const fixable = issues.filter((i) => i.to !== undefined).length
  const { words, images, external, links, minutes } = measure(a.body)
  const [note, setNote] = useState('')
  const pictures = imagesOf(a.body)
  const text = nodeText(a.body)
  const fields = fieldNames(a)
  const hasPlaceholder =
    /请补图|点击(编辑|填写|替换)|在这里(输入|补充|填写)|在此(输入|填写)|请填写|作者署名|示例一|插入你的/.test(
      text,
    )
  const several = text.split('\n').filter((t) => t.length > 220).length
  const reminders = [
    {
      title: '标题',
      body: a.title.trim() ? a.title.length + ' 字，粘贴正文后单独填写标题。' : '还没有填写标题。',
      warn: !a.title.trim(),
    },
    {
      title: '正文',
      body: words
        ? words +
          ' 字，预计阅读 ' +
          minutes +
          ' 分钟。' +
          (several ? '其中 ' + several + ' 段较长，建议在手机预览里检查。' : '')
        : '尚未添加正文文字。',
      warn: !words || !!several,
    },
    {
      title: '模板占位符',
      body: fields.length
        ? '还有 ' + fields.length + ' 项未填写，包括' + fields.slice(0, 4).join('、') + '。'
        : hasPlaceholder
          ? '仍有示例文字或图片占位，请检查后再发。'
          : '未发现常用占位词。',
      warn: !!fields.length || hasPlaceholder,
    },
    {
      title: '图片',
      body: images
        ? '共 ' +
          images +
          ' 张，其中外链 ' +
          external +
          ' 张。微信可能过滤内嵌图片或外链，粘贴后请逐张核对。发稿包内有本地图的独立文件。'
        : '正文没有配图。',
      warn: !!images,
    },
    {
      title: '链接',
      body: links ? '检测到超链接，请在公众号后台确认跳转权限。' : '正文未包含超链接。',
      warn: !!links,
    },
  ]
  const execute = (fn: () => Promise<unknown>, msg: string) => {
    setNote('处理中…')
    fn().then(
      () => setNote(msg),
      (e) => setNote(errorText(e)),
    )
  }
  return (
    <Modal
      width={560}
      title="发布前检查"
      icon={FileCheck2}
      close={close}
      className="check-dialog"
      footer={
        <>
          <button className="outline-btn" onClick={() => open('preview')}>
            预览
          </button>
          <button
            className="primary"
            onClick={() => {
              copy()
              close()
            }}
          >
            <Copy size={16} />
            复制正文
          </button>
        </>
      }
    >
      <button className="proof-card" onClick={() => open('proof')}>
        <b>文字校对</b>
        <span>
          {fixable} 处可修正 · {issues.length - fixable} 处待核实
        </span>
        <strong>查看校对</strong>
      </button>
      {hasSwipe(a.body) && (
        <div className="check-line warning">
          <CircleAlert size={18} />
          <div>
            <b>横滑图集</b>
            <p>粘贴后请实测滑动效果，也可使用静态版。</p>
            <button
              className="mini-link"
              onClick={() => {
                copy(false, true)
                close()
              }}
            >
              复制静态版
            </button>
          </div>
        </div>
      )}
      {reminders.map((r) => (
        <div key={r.title} className={'check-line' + (r.warn ? ' warning' : '')}>
          {r.warn ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
          <div>
            <b>{r.title}</b>
            <p>{r.body}</p>
            {r.title === '模板占位符' && !!fields.length && (
              <button className="mini-link" onClick={() => open('fields')}>
                去填写
              </button>
            )}
          </div>
        </div>
      ))}
      <div className="dispatch-card">
        <div className="between">
          <b>封面与摘要</b>
          <button className="mini-link" onClick={() => open('details')}>
            编辑发稿信息
          </button>
        </div>
        {a.digest && (
          <p className="subtle">
            {a.digest}　
            <button className="mini-link" onClick={() => execute(() => copyText(a.digest!), '摘要已复制')}>
              复制摘要
            </button>
          </p>
        )}
        {!a.cover && !a.digest && <p className="subtle">选填。设置后会随发稿包一起导出。</p>}
        {a.cover && (
          <div className="dispatch-row">
            <img src={imageUrl(a.cover)} alt="已选封面" />
            <b>封面</b>
            <div className="push" />
            <button
              className="mini-link"
              onClick={() => execute(() => saveImage(a.cover!, '封面'), '封面已下载')}
            >
              下载封面
            </button>
          </div>
        )}
      </div>
      {!!pictures.length && (
        <details className="dispatch-pics">
          <summary>逐张复制或下载配图（{pictures.length}）</summary>
          {pictures.map((src, i) => (
            <div className="dispatch-row" key={i}>
              <img src={imageUrl(src)} loading="lazy" alt={'配图 ' + (i + 1)} />
              <b>{'配图 ' + (i + 1)}</b>
              <div className="push" />
              {/^https:/i.test(src) ? (
                <span className="subtle">请到原站核实授权</span>
              ) : (
                <>
                  {!/^data:image\/gif/i.test(src) && (
                    <button
                      className="mini-link"
                      onClick={() =>
                        execute(() => copyImage(src), '配图 ' + (i + 1) + ' 已复制，可粘贴到正文')
                      }
                    >
                      复制图片
                    </button>
                  )}
                  <button
                    className="mini-link"
                    onClick={() => execute(() => saveImage(src, '配图-' + (i + 1)), '已下载配图 ' + (i + 1))}
                  >
                    下载图片
                  </button>
                </>
              )}
            </div>
          ))}
        </details>
      )}
      <div className="publish-actions">
        <button
          className="outline-btn"
          disabled={!a.title}
          onClick={() => execute(() => copyText(a.title), '标题已复制')}
        >
          <Copy size={15} />
          复制标题
        </button>
        <button className="outline-btn" onClick={() => execute(() => saveBundle(a), '已生成 ZIP 发稿包')}>
          <Archive size={16} />
          下载发稿包
        </button>
        <button className="outline-btn" onClick={() => open('cover')}>
          <Image size={16} />
          制作封面
        </button>
      </div>
      <p className="subtle">{note || '纸鹤只检查排版和素材，最终效果以公众号后台和手机预览为准。'}</p>
    </Modal>
  )
}
