import { measure, nodeText, type Article, type Node } from '../content/article.ts'
import { hex } from '../content/themes.ts'
import { render } from './render.ts'

export type Note = { row: number; label: string; comment: string }
export type Feedback = {
  format: 'papercrane-feedback'
  version: 1
  name: string
  title: string
  created: number
  notes: Note[]
}
export type ReviewInfo = {
  id: string
  title: string
  rev: number
  expires: number
  created: number
  replies: Feedback[]
}
export type NewReview = { token: string; info: ReviewInfo }
export const reviewHeader = '全文与标题'
export function rowLabel(node: Node) {
  const label = nodeText(node).replace(/\s+/g, ' ').trim()
  const text =
    label ||
    (node.type === 'image'
      ? '图片 · ' + (node.attrs?.alt || '未命名')
      : node.type === 'photoSet'
        ? '组图 · ' + node.content?.length + ' 张'
        : node.type === 'horizontalRule'
          ? '分隔线'
          : '空白段')
  return text.length <= 136
    ? text
    : Array.from(text).slice(0, 105).join('') + '…' + Array.from(text).slice(-22).join('')
}
export function reviewSnapshot(article: Article, images?: Map<string, string>) {
  const stats = measure(article.body)
  if (stats.external) throw Error('阅稿前请将外链图片换成本地图片，避免向外站发送阅读请求。')
  if (!article.title.trim() && !stats.words && !stats.images) throw Error('请先填写文章内容')
  if ((article.body.content?.length ?? 0) > 5000) throw Error('单次审阅最多支持 5000 段，请拆分后再试')
  const labels = (article.body.content ?? []).map(rowLabel)
  // The snapshot deliberately contains only what the reader can see, not the
  // editor state, draft id, history, unpublished cover assets or credentials.
  return {
    title: article.title.trim() || '未命名文章',
    page: hex(article.settings.page, '#ffffff'),
    html: render(article, { header: true, review: true, images }),
    labels,
  }
}
export function readFeedback(raw: unknown): Feedback {
  const input = raw as Partial<Feedback>
  function plain(raw: unknown, max: number) {
    if (typeof raw !== 'string' || !raw.trim() || raw.length > max) throw Error('批注文本缺失或过长')
    return raw.trim()
  }
  if (
    !input ||
    input.format !== 'papercrane-feedback' ||
    input.version !== 1 ||
    !Array.isArray(input.notes) ||
    !input.notes.length ||
    input.notes.length > 40
  )
    throw Error('请导入纸鹤的审稿批注 JSON 文件，每份支持 1 至 40 条意见。')
  const notes = input.notes.map((note) => {
    if (!note || !Number.isInteger(note.row) || note.row < -1 || note.row > 4999)
      throw Error('批注段落编号无效')
    return { row: note.row, label: plain(note.label, 300), comment: plain(note.comment, 500) }
  })
  return {
    format: 'papercrane-feedback',
    version: 1,
    title: plain(input.title, 300),
    name: plain(input.name, 40),
    created:
      typeof input.created === 'number' &&
      Number.isSafeInteger(input.created) &&
      input.created > 0 &&
      input.created < 8640000000000000
        ? input.created
        : Date.now(),
    notes,
  }
}
export function locateNote(labels: string[], note: Note) {
  if (note.row < 0) return -1
  // Never jump to changed or ambiguous text based on an old ordinal alone.
  const first = labels.indexOf(note.label)
  if (first < 0 || labels.lastIndexOf(note.label) !== first) return undefined
  return first
}
