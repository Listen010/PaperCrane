import { nodeText, type Node } from '../content/article.ts'
import { byTheme, type Layout } from '../content/themes.ts'

// The plan is a projection of the source rows. It never adds, drops or moves
// text/photos. Both ProseMirror and the publication renderer consume it.
export type Block = Pick<Node, 'type' | 'attrs'> & {
  empty?: boolean
  text?: string
  strong?: boolean
  multiline?: boolean
}
export function blockSummary(n: Node): Block {
  if (n.type !== 'paragraph' && n.type !== 'heading') return { type: n.type, attrs: n.attrs }
  const raw = nodeText(n)
  return {
    type: n.type,
    attrs: n.attrs,
    text: raw.trim(),
    empty: !raw.trim(),
    strong: n.content?.some((item) => item.marks?.some((m) => m.type === 'bold' || m.type === 'highlight')),
    multiline: raw.includes('\n'),
  }
}
export type Feature =
  'facts' | 'metric' | 'reminder' | 'summary' | 'answer' | 'schedule' | 'steps' | 'quote' | 'emphasis'
const featureNames: Record<Feature, string> = {
  facts: '信息卡片',
  metric: '关键数据',
  reminder: '温馨提示',
  summary: '核心结论',
  answer: '问答',
  schedule: '时间安排',
  steps: '操作步骤',
  quote: '引语',
  emphasis: '重点段落',
}
const topicNames = {
  event: '活动信息',
  book: '书目信息',
  kitchen: '食材清单',
  job: '招聘信息',
  clinic: '就诊信息',
  contact: '联系方式',
}
export type Topic = keyof typeof topicNames
export type Slot = {
  feature?: Feature
  topic?: Topic
  group?: number
  lead?: boolean
  closing?: boolean
  question?: boolean
  photoFirst?: boolean
  // Adjacent source rows share a line, retaining their own editor positions.
  column?: { kind: 'duo' | 'aside'; start: boolean; width: number; offset: number; ratio?: string }
  inset?: { width: number; left: number }
}
export function featureName(slot: Slot) {
  return slot.topic ? topicNames[slot.topic] : slot.feature ? featureNames[slot.feature] : ''
}

type Opening = 'panorama' | 'photo' | 'beside' | 'inset'
type Recipe = {
  label: string
  opening: Opening
  measure: number
  duo: number
  stagger: number
  maxChars: number
}
const recipe = (
  label: string,
  opening: Opening,
  measure: number,
  duo: number,
  stagger: number,
  maxChars: number,
): Recipe => ({ label, opening, measure, duo, stagger, maxChars })
// Opening sequence, preferred photo width, diptych split, vertical offset and
// text capacity are independent. A one-line caption does not count as an aside.
const designs: Record<string, Recipe> = {
  hill: recipe('山野手札', 'panorama', 84, 55, 18, 38),
  sea: recipe('海边画报', 'photo', 94, 42, 20, 42),
  bloom: recipe('花笺小诗', 'inset', 84, 48, 24, 36),
  tower: recipe('要闻速读', 'beside', 40, 49, 0, 78),
  ink: recipe('题画小品', 'photo', 82, 59, 22, 32),
  orange: recipe('活动入场券', 'beside', 45, 55, 12, 68),
  orbit: recipe('科技橱窗', 'panorama', 88, 62, 0, 50),
  dusk: recipe('漫游影集', 'photo', 100, 36, 24, 40),
  paper: recipe('黑白专栏', 'panorama', 86, 49, 0, 0),
  book: recipe('书摘旁注', 'beside', 38, 43, 14, 78),
  red: recipe('节庆请柬', 'inset', 92, 49, 0, 32),
  tea: recipe('茶席留白', 'inset', 75, 61, 20, 42),
  mint: recipe('图解问答', 'beside', 42, 49, 0, 72),
  data: recipe('数据看板', 'beside', 34, 57, 0, 72),
  snow: recipe('电影画幅', 'photo', 100, 49, 0, 36),
  pixel: recipe('街机关卡', 'panorama', 88, 49, 10, 54),
}
export const designOf = (s: Layout) => designs[byTheme(s.theme).id]

type Hint = { index: number; label: string; kind: 'feature' | 'duo' | 'aside' | 'opening' }
export function layoutHints(rows: Block[], s: Layout, withTitle = true) {
  const slots = arrange(rows, s)
  return slots.flatMap<Hint>((slot, index) => {
    if (slot.feature && slot.group === index) return [{ index, kind: 'feature', label: featureName(slot) }]
    if (slot.column?.start)
      return [{ index, kind: slot.column.kind, label: slot.column.kind === 'duo' ? '双图并排' : '图文并排' }]
    if (slot.photoFirst && withTitle) return [{ index, kind: 'opening', label: '先图后题' }]
    return []
  })
}

const isParagraph = (b?: Block) =>
  !!b &&
  b.type === 'paragraph' &&
  !b.empty &&
  !b.attrs?.pcBand &&
  !b.attrs?.variant &&
  b.attrs?.card == null &&
  b.attrs?.paper == null &&
  b.attrs?.pad == null
const plainText = (b?: Block) => b?.text?.trim().normalize('NFKC') ?? ''
// Classify the collected field names as a group. For instance an email
// address after a job title belongs to the vacancy, not a separate contact box.
export function factTopic(fields: Block[]): Topic | undefined {
  const labels = fields.map((b) => plainText(b).split(/[:|丨·]/, 1)[0]).join('\n')
  if (/^(?:书名|作者|译者|出版社)/m.test(labels)) return 'book'
  if (/^(?:食材|配料|用量|主料|辅料)/m.test(labels)) return 'kitchen'
  if (/^(?:面试|招聘|投递|岗位|薪资|待遇)/m.test(labels)) return 'job'
  if (/^(?:就诊|门诊)/m.test(labels)) return 'clinic'
  if (
    /^(?:活动|报名|会议|集合|讲座|签到|时间|地点|日期|名额|主办|承办|协办|比赛|上课|参加|入场|演出|展览|票价|直播|培训|出发|开放|参观|嘉宾|主讲)/m.test(
      labels,
    )
  )
    return 'event'
  if (/^(?:联系|电话|邮箱|地址)/m.test(labels)) return 'contact'
}
const field =
  /^(?:活动|讲座|会议|上课|课程|报名|签到|比赛|咨询|开放|入场|集合|参与|参会|服务|联系|面试|招聘|投递|报到|演出|招募|举办|举办方|开始|结束|预约|截止|培训|展览|参观|购票|负责人|参加|主办|承办|协办|适用|授课|直播|就诊|门诊|出发|费用|价格|票价|时间|日期|地点|地址|电话|人数|对象|名额|场地|方式|年龄|嘉宾|主讲|联系人|邮箱|交通|材料|网址|流程|时长|岗位|薪资|待遇|书名|作者|译者|出版社|主办方|食材|配料|用量|准备|目录|简介|主料|辅料)(?:人|老师|对象|范围|地点|时间|日期|地址|须知|电话|费用|人数|名额|方式|通道|入口|安排|要求|地点|材料|信息|详情|单位|邮箱|条件|规则|岗位|指南|流程|说明|主题|嘉宾|讲师|机构|截止|截止时间)?\s*[:|丨·]\s*\S/
const schedule =
  /^(?:[0-2]?\d:[0-5]\d|[上下]午\s*[一二三四五六七八九十\d]{1,2}点|第[一二三四五六七八九十\d]{1,3}天|(?:周|星期)[一二三四五六日天])(?:\s|[-~—至:|、]|$)/
const step =
  /^(?:第[一二三四五六七八九十\d]{1,3}步|步骤\s*[一二三四五六七八九十\d]{1,3}|step\s*\d{1,2}|[（(]\d{1,2}[）)]|\d{1,2}(?:[、)]|\.(?!\d)))/i
const reminder =
  /^(?:小贴士|友情提示|(?:特别|重要|温馨|安全|健康|风险)?(?:提示|提醒|须知)|注意(?:事项)?|请注意|别忘了|请务必|记得|切记|温馨小贴士|小心|警告|避坑指南|tips?)\s*[:!，,。|、\s]|^(?:请(?:于|在|携带|务必|提前)|务必|切勿|严禁|请勿).{2,}/i
const summary =
  /^(?:核心(?:结论|要点|观点|建议|发现)|要点|结论|划重点|重点|一句话(?:总结)?|总结|小结|关键是|关键在于|要记住|最重要的是|值得注意的是|换句话说|建议|推荐理由|方法|答案|金句)\s*[:!，,。|、\s]/
const question = /^(?:问(?:题)?|Q)\s*\d{0,2}\s*:|[?？]$/i
const answer = /^(?:答(?:案)?|回答|A)\s*\d{0,2}\s*:/i
// Match the original glyphs for display as well as the normalized copy for scoring.
export const measured =
  /[+＋－-]?[0-9０-９]+(?:[,.，．][0-9０-９]+)*\s*(?:[%％‰]|[万亿](?:元|美元|人次|人|次|家|户|件|台|个|吨)?|倍|人次|百分点|家|位|台|所|项|份|美元|元|篇|个|笔|人|户|场|件|例|天|小时|分钟|公里|吨|千瓦时|kwh|ms|gb)/i
const indicators =
  /(?:同比|环比|相比|收入|营收|增长|上升|下降|减少|提升|突破|新增|累计|降至|达到|完成|增加|覆盖|均值|增幅|增速|时长|节省|平均|比例|超过|效率|转化率|用户数|成交额|占比|比率|客流|人次|数据|目标|总计|共计|预计|合计|销售额|利润|降幅|较上)/
const quotation = /^[“「『《"].{5,96}[”」』》"][。.!?]?$/
const plainBody = (b?: Block) => isParagraph(b) && !b!.multiline
export function signal(block: Block, prev?: Block, next?: Block): Feature | undefined {
  if (!isParagraph(block)) return
  const value = plainText(block)
  if (!value || value.length > 160) return
  if (reminder.test(value)) return 'reminder'
  if (answer.test(value) || (question.test(plainText(prev)) && prev?.type === 'heading')) return 'answer'
  if (question.test(value) && next && isParagraph(next) && answer.test(plainText(next))) return 'answer'
  if (schedule.test(value)) return 'schedule'
  if (field.test(value)) return 'facts'
  if (step.test(value)) return 'steps'
  if (summary.test(value)) return 'summary'
  if (measured.test(value) && (indicators.test(value) || /^[+-]?[\d.,]+\s*[%‰]/.test(value))) return 'metric'
  if (quotation.test(value)) return 'quote'
  if (block.strong && value.length <= 85) return 'emphasis'
}
const priority: Record<Feature, number> = {
  facts: 10,
  reminder: 9,
  metric: 8,
  answer: 9,
  summary: 9,
  schedule: 9,
  steps: 7,
  quote: 5,
  emphasis: 3,
}
const runLimit: Record<Feature, number> = {
  facts: 7,
  reminder: 1,
  metric: 3,
  answer: 2,
  summary: 1,
  schedule: 7,
  steps: 6,
  quote: 1,
  emphasis: 1,
}

function highlights(blocks: Block[], slots: Slot[], s: Layout) {
  const signals = blocks.map((b, i) => signal(b, blocks[i - 1], blocks[i + 1]))
  const candidates: { from: number; to: number; score: number; feature: Feature }[] = []
  let paragraphCount = 0
  for (let i = 0; i < blocks.length; i++) {
    if (isParagraph(blocks[i])) paragraphCount++
    const feature = signals[i]
    if (!feature) continue
    let end = i
    const asks = question.test(plainText(blocks[i]))
    while (
      end - i + 1 < runLimit[feature] &&
      signals[end + 1] === feature &&
      (feature !== 'answer' || (asks && answer.test(plainText(blocks[end + 1]))))
    )
      end++
    if (
      (end > i || !['schedule', 'steps'].includes(feature)) &&
      !(
        feature === 'emphasis' &&
        (i === 0 || blocks[i + 1]?.type === 'blockquote' || blocks[i - 1]?.type === 'blockquote')
      )
    ) {
      const boost =
        (feature === 'metric' && ['data', 'tower', 'orbit'].includes(s.theme)) ||
        (feature === 'facts' && ['red', 'orange', 'book'].includes(s.theme)) ||
        (['steps', 'answer'].includes(feature) && s.theme === 'mint')
      candidates.push({
        from: i,
        to: end,
        feature,
        score: priority[feature] + Math.min(2, end - i) + (boost ? 3 : 0),
      })
    }
    paragraphCount += end - i
    i = end
  }
  const picked: typeof candidates = []
  // Each question already has its own chapter. Keep short Q&A sets consistent
  // even in a short article, while keeping the same absolute upper bound.
  const answered = candidates.filter(
    (c) => c.feature === 'answer' && blocks[c.from - 1]?.type === 'heading',
  ).length
  const cap = Math.min(5, Math.max(answered, 1 + Math.floor(paragraphCount / 6)))
  const hasQuote = blocks.some((b) => b.type === 'blockquote')
  // Rank within a small budget, keeping at least one quiet row between accents.
  // A short run of labels (e.g. time + venue) is one card, never separate boxes.
  for (const item of candidates.sort((a, b) => b.score - a.score || a.from - b.from)) {
    if (picked.length >= cap) break
    if (picked.some((other) => item.from <= other.to + 1 && item.to >= other.from - 1)) continue
    if (item.feature === 'emphasis' && (picked.length || paragraphCount < 4 || hasQuote)) continue
    picked.push(item)
    const topic = item.feature === 'facts' ? factTopic(blocks.slice(item.from, item.to + 1)) : undefined
    for (let j = item.from; j <= item.to; j++) {
      slots[j].feature = item.feature
      if (topic) slots[j].topic = topic
      slots[j].group = item.from
      if (item.feature === 'answer' && question.test(plainText(blocks[j]))) slots[j].question = true
    }
  }
}

const scenery = (b: Block) => /^\/art\/[a-z]+\.jpg$/i.test(b.attrs?.src ?? '')
const picture = (b?: Block) => b?.type === 'image' || b?.type === 'photoSet'
// Uploads use their filename as alt text. Don't shrink images meant to be
// scanned or read. Remote URLs, animated images and explicit geometry stay put.
const readableImage =
  /二维码|条形码|小程序码|收款码|报名码|扫码|微信号|海报|长图|图表|截图|截屏|流程图|路线图|示意图|地图|证书|名片|信息图|课程表|时刻表|日程表|logo|(?:^|[^a-z])qr(?:[\s_-]*code|[^a-z]|$)|barcode|poster|infographic|screen[\s_-]*shot/i

function freePhoto(b?: Block) {
  if (b?.type !== 'image') return false
  const a = b.attrs ?? {}
  if (!scenery(b) && !/^data:image\/(?:png|jpe?g|webp|avif);base64,/i.test(a.src ?? '')) return false
  if (a.credits != null) {
    if (!Array.isArray(a.credits)) return false
    for (const credit of a.credits) {
      if (credit?.license !== 'CC0' || readableImage.test(credit.title ?? '')) return false
      if (
        credit.width > 0 &&
        credit.height > 0 &&
        (credit.height > credit.width * 2 || credit.width > credit.height * 3)
      )
        return false
    }
  }
  return (
    (a.percent == null || a.percent === 100) &&
    !a.textAlign &&
    a.frame == null &&
    a.corner == null &&
    a.gap == null &&
    a.focusX == null &&
    a.focusY == null &&
    !a.caption &&
    !a.pcBand &&
    !readableImage.test(a.alt ?? '')
  )
}

function proportions(b: Block) {
  const { width, height } = b.attrs?.credits?.[0] ?? {}
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0
    ? width / height
    : undefined
}

function hasCaption(next?: Block) {
  if (next?.attrs?.variant === 'caption' || next?.attrs?.pcBand) return true
  if (next?.type !== 'paragraph') return false
  // The canvas passes source nodes here, the renderer passes their summaries.
  const value = next.text ?? nodeText(next)
  return /^\s*(?:[▲△▼▽↑↓©]|图\s*[一二三四五六七八九十\d０-９]+|(?:图注|图说|图源|图片来源|供图|摄影|图片|图|摄)\s*[：:丨|/／])/.test(
    value,
  )
}
export function opensWithPhoto(s: Layout, first?: Block, next?: Block) {
  return (
    s.arrangement === 'auto' &&
    designOf(s).opening === 'photo' &&
    freePhoto(first) &&
    !hasCaption(next) &&
    !picture(next)
  )
}
export function arrange(blocks: Block[], s: Layout): Slot[] {
  const slots: Slot[] = blocks.map(() => ({}))
  if (!slots.length) return slots
  if (s.bodyMode === 'smart') highlights(blocks, slots, s)
  const design = designOf(s)
  if (s.bodyMode === 'smart') {
    const lead = blocks.findIndex(
      (b) => !b.empty && !b.attrs?.pcBand && !['image', 'photoSet', 'horizontalRule'].includes(b.type ?? ''),
    )
    const end = blocks.findLastIndex((b) => !b.empty && !b.attrs?.pcBand && b.type !== 'horizontalRule')
    if (
      lead >= 0 &&
      lead <= 2 &&
      !slots[lead].feature &&
      plainBody(blocks[lead]) &&
      plainText(blocks[lead]).length <= 130 &&
      end > lead
    )
      slots[lead].lead = true
    if (
      end > lead + 2 &&
      !slots[end].feature &&
      plainBody(blocks[end]) &&
      plainText(blocks[end]).length <= 85
    )
      slots[end].closing = true
  }
  if (s.arrangement === 'original') return slots
  const firstPhoto = opensWithPhoto(s, blocks[0], blocks[1])
  if (firstPhoto) slots[0].photoFirst = true
  if (s.inset > 17 || s.size > 19 || s.tracking > 2) return slots
  const pairing = s.arrangement === 'side'
  const eligible = (i: number) => freePhoto(blocks[i]) && !hasCaption(blocks[i + 1])
  const canPair = (i: number) => {
    const b = blocks[i],
      a = b?.attrs
    const length = plainText(b).length
    return (
      s.bodyMode !== 'all' &&
      plainBody(b) &&
      !!slots[i] &&
      !slots[i].feature &&
      !slots[i].column &&
      !hasCaption(b) &&
      !a?.textAlign &&
      !a?.fontPx &&
      a?.indent == null &&
      !a?.line &&
      !a?.ink &&
      a?.space == null &&
      a?.gap == null &&
      length >= 6 &&
      length <= (pairing ? 78 : design.maxChars) &&
      !/(?:https?:\/\/|[^\s\u3400-\u9fff]{18,})/.test(plainText(b))
    )
  }
  for (let i = 0; i < blocks.length; i++) {
    if (!eligible(i)) continue
    const hero = i === 0
    // Keep each photo sequence together. In an odd run the first image is
    // full width, then pairs follow. A protected photo breaks the sequence,
    // without turning its neighbour into a sidebar for unrelated prose.
    if (picture(blocks[i - 1]) || picture(blocks[i + 1])) {
      let end = i + 1
      while (eligible(end)) end++
      for (let j = i + ((end - i) % 2); j < end; j += 2) {
        const left = proportions(blocks[j]),
          right = proportions(blocks[j + 1])
        // Very different source shapes need unequal widths to line up without
        // cropping. Similar photos keep the template's own staggered split.
        const width =
          left && right && Math.max(left / right, right / left) > 1.25
            ? Math.max(30, Math.min(68, Math.round((98 * left) / (left + right))))
            : design.duo
        const ratio = scenery(blocks[j]) && scenery(blocks[j + 1]) ? '1 / 1' : undefined
        slots[j].column = { kind: 'duo', start: true, width, offset: 0, ratio }
        slots[j + 1].column = { kind: 'duo', start: false, width: 98 - width, offset: design.stagger, ratio }
      }
      i = end - 1
      continue
    }
    if (!(hero && firstPhoto) && (pairing || !hero || design.opening === 'beside')) {
      const peer = canPair(i + 1) ? i + 1 : canPair(i - 1) ? i - 1 : -1
      if (peer >= 0) {
        const preferred = design.opening === 'beside' ? design.measure : 41
        const ratio = proportions(blocks[i])
        const photoWidth =
          ratio && ratio < 1
            ? Math.min(
                preferred,
                Math.max(23, Math.round((31 + 0.45 * plainText(blocks[peer]).length) * ratio)),
              )
            : preferred
        slots[i].column = {
          kind: 'aside',
          start: i < peer,
          width: photoWidth,
          offset: 0,
          ratio: scenery(blocks[i]) ? '4 / 5' : undefined,
        }
        slots[peer].column = { kind: 'aside', start: peer < i, width: 96 - photoWidth, offset: 0 }
        continue
      }
    }
    const width =
      design.opening === 'beside' || (hero && design.opening === 'panorama') ? 100 : design.measure
    if (width < 100)
      slots[i].inset = {
        width,
        left: s.theme === 'tea' ? 0 : s.theme === 'sea' ? 100 - width : (100 - width) / 2,
      }
  }
  return slots
}
