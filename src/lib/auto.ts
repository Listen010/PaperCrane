import {
  bodyOf,
  measure,
  imageNode,
  divider,
  safeCover,
  nodeText,
  type Article,
  type Node,
} from '../content/article'
import { byTheme, themes, type Layout } from '../content/themes'
import { roles, probabilities, type Role } from './features'
import { numbered } from './styles'
import { inSuite } from './decoration'
import { blockSummary, factTopic, signal, type Topic } from './arrangement'
import model from '../content/weights.json'

export type Decision = { index: number; role: Role; keyword?: string; manual?: boolean }
export type Plan = { theme: string; blocks: Decision[] }
export type AutoOptions = {
  headings: boolean
  emphasis: boolean
  quotes: boolean
  spacing: boolean
  split: boolean
}
export const standard: AutoOptions = {
  headings: true,
  emphasis: true,
  quotes: true,
  spacing: true,
  split: true,
}
const cues: Record<string, string[]> = {
  hill: [
    '端午',
    '龙舟',
    '粽叶',
    '粽子',
    '徒步',
    '山野',
    '山林',
    '旅行',
    '自然',
    '出游',
    '乡村',
    '山谷',
    '户外',
    '越野',
    '登山',
    '山地',
    '春游',
    '森林',
    '露营',
    '山顶',
    '湖泊',
    '小径',
    '溪流',
  ],
  sea: [
    '海边',
    '沙滩',
    '冲浪',
    '游泳',
    '海风',
    '航行',
    '夏日',
    '清凉',
    '夏天',
    '岛屿',
    '海岛',
    '海洋',
    '滨海',
    '帆船',
    '盛夏',
  ],
  bloom: [
    '七夕',
    '春日',
    '花朵',
    '温柔',
    '她们',
    '樱花',
    '三月',
    '春风',
    '心动',
    '情书',
    '妈妈',
    '鲜花',
    '春天',
    '母亲',
    '花开',
    '花事',
  ],
  tower: [
    '工作',
    '会议',
    '开会',
    '议程',
    '会议纪要',
    '参会',
    '团队',
    '汇报',
    '复盘',
    '协作',
    '企业',
    '集团',
    '集团公司',
    '行业',
    '业务',
    '商务',
    '管理',
    '项目',
    '计划',
    '政策',
    '公告',
    '通报',
    '公示',
    '招聘',
    '通知',
  ],
  ink: [
    '清明',
    '文化',
    '古风',
    '山水',
    '古镇',
    '诗词',
    '诗人',
    '国风',
    '古诗',
    '艺术',
    '传统',
    '历史',
    '江南',
    '书法',
    '水彩',
    '写生',
    '水墨',
    '二十四节气',
  ],
  orange: [
    '活动',
    '报名',
    '参与',
    '优惠',
    '福利',
    '优惠券',
    '打卡',
    '招募',
    '社群',
    '现场',
    '开幕',
    '市集',
    '赛事',
    '运动会',
    '比赛',
    '马拉松',
    '参赛',
    '球赛',
    '观赛',
    '指南',
    '集市',
  ],
  orbit: [
    'ai',
    '模型',
    '大模型',
    '智能',
    '机器人',
    '科技',
    '开源',
    '开发',
    '编程',
    '数据结构',
    '算法',
    '产品',
    '体验',
    '软件',
    '系统',
    '工具',
    '芯片',
    '技术',
    '教程',
  ],
  dusk: [
    '中秋',
    '月饼',
    '赏月',
    '城市',
    '街道',
    '旅行',
    '人文',
    '日落',
    '傍晚',
    '黄昏',
    '老城',
    '故事',
    '街区',
    '夜晚',
    '美术馆',
    '博物馆',
    '建筑',
  ],
  paper: [
    '生活',
    '习惯',
    '随笔',
    '思考',
    '职场',
    '分享',
    '效率',
    '观点',
    '选择',
    '独处',
    '读者',
    '生活方式',
    '写作',
  ],
  book: [
    '开学',
    '课堂',
    '学校',
    '幼儿',
    '校园',
    '师生',
    '孩子',
    '教师',
    '家长',
    '同学',
    '招生',
    '教育',
    '年级',
    '读书',
    '学习',
    '考试',
    '阅读',
    '毕业',
    '课程',
    '答疑',
  ],
  red: [
    '年味',
    '元宵',
    '春节',
    '除夕',
    '新春',
    '新年',
    '元旦',
    '年货',
    '贺岁',
    '龙年',
    '国庆',
    '年会',
    '拜年',
    '迎新',
  ],
  tea: [
    '重阳',
    '谷雨',
    '美食',
    '品茶',
    '咖啡',
    '秋天',
    '食谱',
    '早餐',
    '午餐',
    '晚餐',
    '青团',
    '小吃',
    '烹饪',
    '厨房',
    '家常',
    '餐厅',
    '茶叶',
    '烹饪',
    '茶室',
    '吃饭',
    '食材',
    '秋日',
  ],
  mint: [
    '健康',
    '科普',
    '科学',
    '医学',
    '研究',
    '医院',
    '实验',
    '睡眠',
    '医生',
    '知识',
    '预防',
    '身体',
    '免疫',
  ],
  data: [
    '洞察',
    '增长',
    '财经',
    '财务',
    '营收',
    '现金流',
    '股市',
    '金融',
    '复盘',
    '报告',
    '投资',
    '业绩',
    '数据',
    '年报',
    '趋势',
    '分析',
    '市场',
    '季度',
    '年度',
    '总结',
  ],
  snow: ['冬天', '雪地', '冬日', '新雪', '滑雪', '小雪', '冬至', '初雪', '寒假', '冰雪', '雪花'],
  pixel: ['游戏', '动漫', '角色', '通关', '玩家', '电竞', '像素', '二次元', '派对', '攻略', '周边', '抽奖'],
}
export function recommend(a: Article) {
  const title = a.title.toLowerCase(),
    body = nodeText(a.body).slice(0, 12000).toLowerCase()
  // Structure is useful when the title is generic ("本周速递"). A clear topic
  // in the title can still outweigh this bounded bonus.
  const rows = (a.body.content ?? []).slice(0, 180).map(blockSummary)
  const hints = rows.map((b, i) => signal(b, rows[i - 1], rows[i + 1]))
  const weight = (k: (typeof hints)[number]) => hints.filter((h) => h === k).length
  const fields: Partial<Record<Topic, number>> = {}
  for (let i = 0; i < rows.length; i++) {
    if (hints[i] !== 'facts') continue
    const start = i
    while (hints[i + 1] === 'facts') i++
    const topic = factTopic(rows.slice(start, i + 1))
    if (topic) fields[topic] = (fields[topic] ?? 0) + i - start + 1
  }
  const forTopic = (kind: Topic) => (fields[kind] ?? 0) * 3
  const bonus: Record<string, number> = {
    data: Math.min(8, weight('metric') * 4),
    orange: Math.min(8, forTopic('event') + weight('schedule') * 2),
    book: fields.book ? Math.min(8, forTopic('book') + 2) : 0,
    tea: Math.min(8, forTopic('kitchen')),
    tower: Math.min(8, forTopic('job')),
    mint: Math.min(8, forTopic('clinic') + weight('answer') * 4 + (weight('steps') >= 2 ? 5 : 0)),
    dusk: rows.filter((r) => r.type === 'image' || r.type === 'photoSet').length >= 4 ? 2 : 0,
  }
  const ranked = themes
    .map((t) => {
      const tokens = cues[t.id] ?? []
      let score = bonus[t.id] ?? 0
      for (const tok of tokens) {
        if (title.includes(tok)) score += 5
        const first = body.indexOf(tok)
        if (first !== -1) score += body.indexOf(tok, first + tok.length) === -1 ? 1 : 1.65
      }
      return { id: t.id, score }
    })
    .sort((a, b) => b.score - a.score)
  return [
    ...new Set([...ranked.filter((r) => r.score > 0).map((r) => r.id), 'paper', 'hill', 'sea', 'tower']),
  ].slice(0, 4)
}
// Full-width input, ranges, units, phone numbers and schedules are common
// in service posts. Use normalized text only for detection, never for output.
const measuredValue =
  /^[+-]?\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:[-~—至到])\s*\d+(?:\.\d+)?)?\s*(?:元|块|人|万|亿|%|‰|折|件|岁|天|周|个|位|名|份|瓶|袋|盒|克|斤|吨|公里|公斤|毫[升米克秒]|厘[米升]|升|倍|杯|勺|小时|分钟|秒|月|日|号|点|时|米|页|千[瓦克米]|平[米方]|度|°|张|台|套|次|场|家|辆|所|条|箱|行|组|美元|(?:kg|km|[mcu]m|cm|ml|mg|lb|oz|px|pt|usd|rmb|[kmgt]?b|[kmgt]?hz|ms|min|[glmhws])\b)/i
const sectionName =
  /^(?:写在(?:前面|开头|最后|结尾)|开篇|目录|报名|联系我们|常见问题|注意事项|使用说明|服务指南|咨询电话|服务热线|简历投递|投递简历|招聘岗位|岗位职责|任职要求|福利待遇|新增功能|问题修复|更新内容|版本信息|[\u4e00-\u9fff]{2,4}(?:时间|时段|地点|地址|流程|须知|范围|日程|安排|指南|方式|费用|步骤|详情|通道|路线|清单|对象|条件|亮点|瞬间|岗位|要求|规则|主题|回顾|入口|简介|材料|方法|名单|结果|内容|信息|介绍|计划|总结))$/
export function classify(line: string, next = '', previous = ''): Role {
  const s = line.trim()
  const plain = s.normalize('NFKC')
  if (
    !s ||
    s.length > 110 ||
    measuredValue.test(plain) ||
    /^(?:[￥¥$€]|\d{1,2}:\d{2}|\d{4}\s*[-./年]\s*\d|\d{3,4}[- ]?\d{3,4}[- ]?\d{3,4}(?:\b|$)|https?:|[•·*\-]\s|[\w.-]+@|(?:A\d*|答|回答|作者|撰文|摄影|编辑|审核|供稿)\s*:)/i.test(
      plain,
    )
  )
    return 'body'
  if (
    /^(?:(?:小|温馨|特别|友情|安全)?(?:贴士|提醒|提示)|注意|说明|备注|注|须知|Tips?|PS)\s*:\s*\S/i.test(plain)
  )
    return 'note'
  if (
    s.length <= 38 &&
    /^(?:Q\s*\d{0,2}|问题?\s*[一二三四五六七八九十\d]{0,3})\s*[:.、]\s*.+[?]$/i.test(plain)
  )
    return 'heading'
  if (
    s.length <= 30 &&
    /^第\s*[零〇一二三四五六七八九十百\d]{1,4}\s*[章节篇讲期课部卷站天幕轮项](?:[\s:.、|—]+[^。;!]+)?$/.test(
      plain,
    )
  )
    return 'heading'
  if (
    s.length <= 32 &&
    /^(?:(?:step|part|lesson|day|chapter|section|tip)\s*0?\d{1,3}\b(?:[\s.:、|—-]+)|[「【][零〇一二三四五六七八九十百\d]{1,3}[」】]\s*|(?:\d{1,3}|[一二三四五六七八九十]+)\s*\|\s*|(?:周|星期)[一二三四五六日天]\s*[/|·｜—-]\s*)\S[^。;!？?]*$/i.test(
      plain,
    )
  )
    return 'heading'
  if (
    s.length <= 24 &&
    /^.{1,15}(?:怎么办|如何.{1,6}|怎么.{1,6}|有哪些|是什么|在哪里|是否.{1,6})\?$/.test(plain) &&
    !/^(?:我|你|他|她|请|可是|那么|但是)/.test(s) &&
    next.trim().length >= 8
  )
    return 'heading'
  if (
    /^(?:哪些|如何|何时|何地|谁能|怎样|哪里|为什么|怎么)[\u4e00-\u9fff]{2,12}\??$/.test(plain) &&
    next.trim().length >= 8 &&
    /[。！？!?]$/.test(next.trim())
  )
    return 'heading'
  const conversational =
    /^(?:我|你|他|她|它|请|今天|昨天|明天|还有|如果|这是|没有|这个|然后|不过|所以|已经|因为|我们|大家|需要|可以|正在|不会|不要|但是|由于|该|记得|只要|约|每|共|不)/.test(
      s,
    )
  if (
    !conversational &&
    (sectionName.test(s) ||
      (/^[\u4e00-\u9fff]{2,5}(?:与|和|及)[\u4e00-\u9fff]{2,5}$/.test(s) &&
        !/[的了]$/.test(s) &&
        next.trim().length >= 8))
  )
    return 'heading'
  // A short stand-alone phrase between complete sentences is often an
  // unnumbered section title. Keep replies, fragments and lists as prose.
  if (
    !conversational &&
    (/^[\u4e00-\u9fff]{5,15}$/.test(s) ||
      (/^[\u4e00-\u9fff]{2}之[前后际时]$/.test(s) && previous.trim().length >= 12)) &&
    !/[的了嘛吗啊呢吧呀着过啦哦]$/.test(s) &&
    /[。！？!?][」』”’）]*$/.test(previous.trim()) &&
    next.trim().length >= 18 &&
    /[。！？!?][」』”’）]*$/.test(next.trim())
  )
    return 'heading'
  const p = probabilities(s, model.weights)
  const best = Math.max(...p),
    role = roles[p.indexOf(best)]
  if (role === 'heading' || role === 'subheading') {
    if (s.length > 32 || /[。！；;]$/.test(s)) return 'body'
    if (
      best < 0.72 &&
      !(
        s.length <= 16 &&
        next.length >= 20 &&
        !/[，。？！；：“”「」：!?]/.test(s) &&
        (!previous || previous.length >= 15)
      )
    )
      return 'body'
  }
  if (role === 'quote' && /^《.*》$/.test(s)) return 'body'
  return best >= 0.48 ? role : 'body'
}
function keyTerm(line: string) {
  const token = line.match(
    /(?:「[^「」]{2,16}」|“[^“”]{3,16}”|《[^《》]{2,16}》|\d+(?:\.\d+)?[%％]|\d{1,2}月\d{1,2}日|(?:核心|关键|重点|提示|结论|注意|时间|地点|报名方式|活动对象)[：:])/,
  )
  if (token) return token[0]
  if (line.length >= 28) {
    const first = line.split(/[。！？]/)[0].trim()
    if (first.length >= 6 && first.length <= 16 && !/[,，]/.test(first)) return first
  }
}
// Treat repeated typographic patterns as evidence. A single byline, table
// row or price list is not a heading, and an adjacent list is not a chapter.
function parallelHeadings(lines: string[], content: Node[]) {
  const inferred = new Map<number, Role>()
  const eligible = (i: number) => {
    const n = content[i]
    return n?.type === 'paragraph' && !n.attrs?.pcBand && !n.attrs?.variant
  }
  const plain = lines.map((v) => v.trim().normalize('NFKC'))
  const followed = (i: number) =>
    eligible(i + 1) && plain[i + 1].length >= 8 && /[。！？!?][」』”’）)]*$/.test(plain[i + 1])
  const sets = new Map<string, number[]>()
  for (let i = 0; i < plain.length; i++) {
    const s = plain[i]
    if (!eligible(i) || s.length > 32 || !followed(i)) continue
    const pair = /^([\p{Script=Han}]{1,8})\s*(\||／|\/|——|—)\s*([^。!;:|/，,]{2,18})$/u.exec(s)
    if (
      !pair ||
      /^(?:文|图|文案|图文|来源|摄影|编辑|设计|策划|排版|翻译|作者|记者|时间|地址|地点|审核|联系方式|电话|供稿|价格|主办|协办|报名|费用|日期)$/.test(
        pair[1],
      )
    )
      continue
    if (/^[￥¥$\d]|^https?:/i.test(pair[3])) continue
    // Vertical rules are a stronger cue than dashes, which also occur in prose.
    const rows = sets.get(pair[2]) ?? []
    rows.push(i)
    sets.set(pair[2], rows)
  }
  for (const [separator, rows] of sets) {
    let first = 0
    for (let j = 0; j < rows.length; j++) {
      if (rows[j + 1] - rows[j] <= 12) continue
      if (j - first + 1 >= (separator === '|' ? 2 : 3))
        for (let k = first; k <= j; k++) inferred.set(rows[k], 'heading')
      first = j + 1
    }
  }
  // A change notice may put a short label above a date, time or address.
  // Keep a bare status update in the body when there are no details.
  for (let i = 0; i + 1 < plain.length; i++) {
    if (
      eligible(i) &&
      followed(i) &&
      /^(?:集合|签到|出发|入场|上课|活动|开放|接送|报到|开赛|比赛|报名)?(?:时间|地点|地址|路线|场地)(?:不变|调整|变更|有变|更改)$/.test(
        plain[i],
      ) &&
      /(?:[0-2]?\d:\d{2}|[一二三四五六七八九十\d]{1,2}[点月日号]|星期[一二三四五六日天]|周[一二三四五六日天]|[路街巷]\d+号)/.test(
        plain[i + 1],
      )
    )
      inferred.set(i, 'heading')
  }
  // A count followed by the same number of numbered sections forms a
  // parent and its children. Require complete intervening prose.
  for (let i = 0; i < plain.length; i++) {
    if (!eligible(i)) continue
    const count =
      /^(?:[\p{Script=Han}]{0,6}的)?([2-9两二三四五六七八九])(?:个|组|项|点|条|步|件|种|类|段|份|道)[\p{Script=Han}]{1,8}$/u.exec(
        plain[i],
      )
    if (!count || /^(我|你|他|请|我们)/.test(plain[i])) continue
    const total = Number(count[1]) || (count[1] === '两' ? 2 : '〇一二三四五六七八九'.indexOf(count[1]))
    // A monthly report often lists metrics without numbering them. Require
    // the stated count to agree, and never promote the values themselves.
    const metric = (j: number) =>
      eligible(j) && plain[j].length <= 32 && measuredValue.test(plain[j]) && !/[。!?]$/.test(plain[j])
    if (
      /(?:数据|数字|指标|成果|成绩|变化|亮点|记录|统计|进展)$/.test(plain[i]) &&
      Array.from({ length: total }, (_, k) => i + 1 + k).every(metric) &&
      !metric(i + total + 1)
    ) {
      inferred.set(i, 'heading')
      const after = i + total + 1
      if (
        eligible(after) &&
        followed(after) &&
        /^[一两二三四五六七八九][件个段场次份封条位][\p{Script=Han}]{1,8}的[\p{Script=Han}]{1,4}$/u.test(
          plain[after],
        ) &&
        !/[了啊呢吧呀着过啦哦]$/.test(plain[after])
      )
        inferred.set(after, 'heading')
      continue
    }
    const children: number[] = []
    for (let k = i + 1; k < Math.min(plain.length, i + 1 + total * 6); k++) {
      const marker = /^([1-9])[.、)]\s*([^\d\s。!;][^。!;]{0,24})$/.exec(plain[k])
      if (!marker) {
        if (!children.length || inferred.has(k) || numbered.test(plain[k])) break
        continue
      }
      if (!eligible(k) || Number(marker[1]) !== children.length + 1 || !followed(k)) break
      children.push(k)
      if (children.length === total) {
        inferred.set(i, 'heading')
        for (const row of children) inferred.set(row, 'subheading')
        break
      }
    }
  }
  return inferred
}
export function localPlan(a: Article): Plan {
  const content = a.body.content ?? [],
    lines = content.map(nodeText)
  const parallel = parallelHeadings(lines, content)
  const rows = content.map(blockSummary)
  const signals = rows.map((row, i) => signal(row, rows[i - 1], rows[i + 1]))
  let lastEmphasis = -3
  const blocks = content.flatMap((node, index) => {
    if (node.type !== 'paragraph' || node.attrs?.pcBand || node.attrs?.variant || !lines[index].trim())
      return []
    // A label such as “活动时间” is part of the same card as the venue.
    // Converting just one row to a note or half-bolding the label breaks it.
    const hint = signals[index]
    const sequence =
      (hint === 'steps' || hint === 'schedule') &&
      (signals[index - 1] === hint || signals[index + 1] === hint)
    const field = hint === 'facts' || hint === 'metric' || sequence
    const role: Role = field
      ? 'body'
      : (parallel.get(index) ?? classify(lines[index], lines[index + 1], lines[index - 1]))
    const keyword = role === 'body' && !hint && index - lastEmphasis >= 2 ? keyTerm(lines[index]) : undefined
    if (keyword) lastEmphasis = index
    return [{ index, role, keyword }]
  })
  return { theme: recommend(a)[0], blocks }
}
export function externalPlan(a: Article, result: unknown): Plan {
  const base = localPlan(a)
  if (!result || typeof result !== 'object') throw Error('模型未返回可用的排版建议')
  const { theme, blocks } = result as Plan
  if (!Array.isArray(blocks)) throw Error('模型返回的排版结构不完整')
  const permitted = new Map<number, Decision>()
  for (const item of blocks) {
    if (!item || !Number.isInteger(item.index) || !roles.includes(item.role)) continue
    const raw = nodeText(a.body.content?.[item.index] ?? {})
    const keyword =
      typeof item.keyword === 'string' && item.keyword.length <= 30 && raw.includes(item.keyword)
        ? item.keyword
        : undefined
    if (raw.length > 54 && ['heading', 'subheading'].includes(item.role)) continue
    permitted.set(item.index, { index: item.index, role: item.role, keyword })
  }
  return {
    theme: themes.some((t) => t.id === theme) ? theme : base.theme,
    blocks: base.blocks.map((d) => permitted.get(d.index) ?? d),
  }
}
function boldWithin(node: Node, keyword: string) {
  if (!keyword || node.content?.some((n) => n.marks?.some((m) => m.type === 'bold'))) return node
  let found = false
  const content = node.content?.flatMap((n) => {
    if (found || n.type !== 'text' || !n.text || n.marks?.some((m) => m.type === 'code' || m.type === 'link'))
      return [n]
    const start = n.text.indexOf(keyword)
    if (start < 0) return [n]
    found = true
    return [
      { ...n, text: n.text.slice(0, start) },
      { ...n, text: keyword, marks: [...(n.marks ?? []), { type: 'bold' }] },
      { ...n, text: n.text.slice(start + keyword.length) },
    ].filter((c) => c.text)
  })
  return found ? { ...node, content } : node
}
// Break long prose only at sentence boundaries. Slices retain every original character and mark.
export function splitParagraph(node: Node): Node[] {
  if (
    node.type !== 'paragraph' ||
    node.attrs?.pcBand ||
    node.attrs?.variant ||
    !node.content?.length ||
    node.content.some(
      (n) => n.type !== 'text' || n.marks?.some((m) => m.type === 'code' || m.type === 'link'),
    )
  )
    return [node]
  const raw = nodeText(node)
  if (raw.length < 185) return [node]
  const stops = [...raw.matchAll(/[。！？!?；]+[」』”’）》】"']*|\.(?=\s+[A-Z])/gu)].map(
    (m) => m.index! + m[0].length,
  )
  let start = 0
  const cuts: number[] = []
  for (const end of stops) {
    if (end - start >= 88 && raw.length - end >= 45) {
      cuts.push(end)
      start = end
    }
  }
  if (!cuts.length) return [node]
  const result: Node[] = []
  let buffer: Node[] = [],
    offset = 0,
    cut = 0
  for (const n of node.content) {
    const value = n.text ?? ''
    let from = 0
    while (cut < cuts.length && cuts[cut] <= offset + value.length) {
      const last = cuts[cut] - offset
      if (last > from) buffer.push({ ...n, text: value.slice(from, last) })
      if (buffer.length) result.push({ ...node, content: buffer })
      from = last
      buffer = []
      cut++
    }
    if (from < value.length) buffer.push({ ...n, text: value.slice(from) })
    offset += value.length
  }
  if (buffer.length) result.push({ ...node, content: buffer })
  if (result.map(nodeText).join('') !== raw) throw Error('智能分段没有通过原文校验')
  return result
}
// No generative output is allowed into this transform. Each decision may only style its source node.
export function applyPlan(a: Article, plan: Plan, options = standard, layout?: Layout) {
  const decisions = new Map(plan.blocks.map((b) => [b.index, b]))
  const content = a.body.content ?? []
  let count = 0,
    emphasis = 0
  const reframe = (layout?.theme ?? plan.theme) !== a.settings.theme
  const styled = content.map((source, i) => {
    const node = reframe ? inSuite(source) : source
    const d = decisions.get(i)
    if (!d || node.type !== 'paragraph' || node.attrs?.pcBand || node.attrs?.variant) return node
    let next = node
    if ((options.headings || d.manual) && (d.role === 'heading' || d.role === 'subheading')) {
      next = {
        ...node,
        type: 'heading',
        attrs: { ...node.attrs, card: null, level: d.role === 'heading' ? 2 : 3 },
      }
      count++
    } else if ((options.quotes || d.manual) && d.role === 'quote') {
      next = { type: 'blockquote', content: [node] }
    } else if ((options.quotes || d.manual) && d.role === 'note') {
      next = { ...node, attrs: { ...node.attrs, variant: 'note' } }
    } else if (d.manual && d.role === 'body') {
      next = { ...node, attrs: { ...node.attrs, card: 'none' } }
    } else if (options.emphasis && d.keyword) {
      const marked = boldWithin(node, d.keyword)
      if (marked !== node) emphasis++
      next = marked
    }
    if (nodeText(next) !== nodeText(node)) throw Error('原文一致性检查失败，已停止排版')
    return next
  })
  const base = layout ?? byTheme(plan.theme).settings
  const settings = { ...base }
  if (!options.emphasis && settings.bodyMode === 'smart') settings.bodyMode = 'plain'
  if (!options.spacing)
    Object.assign(settings, {
      leading: a.settings.leading,
      spacing: a.settings.spacing,
      tracking: a.settings.tracking,
      inset: a.settings.inset,
      indent: a.settings.indent,
    })
  // Keep paragraph ownership outside the document. Repeated text and pieces
  // of a split paragraph must resolve to the precise original input row.
  const origins = new Map<Node, number>()
  const split = styled.flatMap((node, i) => {
    const pieces = options.split ? splitParagraph(node) : [node]
    if (!decisions.has(i)) return pieces
    return pieces.map((piece) => {
      const unique = origins.has(piece) ? { ...piece } : piece
      origins.set(unique, i)
      return unique
    })
  })
  const article = { ...a, body: bodyOf(split), settings }
  if (nodeText(article.body).replaceAll('\n', '') !== nodeText(a.body).replaceAll('\n', ''))
    throw Error('排版结果存在文字差异')
  return {
    article,
    origins,
    count,
    emphasis,
    splits: split.length - styled.length,
    numbered: styled.some((n) => n.type === 'heading' && numbered.test(nodeText(n))),
  }
}

export type Picture = {
  src: string
  name: string
  credits?: import('../inspiration/sources').PictureSource[]
}
// Rank local library pictures by phrases in their editorial names. This never
// searches third-party image services or sends an article to a remote origin.
export function suggestPictures(a: Article, library: Picture[], theme: string, ranked: string[]): Picture[] {
  const title = a.title.toLowerCase()
  const body = nodeText(a.body).toLowerCase().slice(0, 8000)
  const named = library
    .filter((item) => safeCover(item.src))
    .map((item) => {
      const tokens = item.name
        .toLowerCase()
        .replace(/\.[a-z]{3,5}$/, '')
        .split(/[\s、，·_（）()[\]-]+/)
        .filter((t) => t.length >= 2)
      const score = tokens.reduce((sum, t) => {
        if (title.includes(t)) return sum + 10
        if (body.includes(t)) return sum + 4
        for (let i = 0; i < t.length - 1; i++) {
          const phrase = t.slice(i, i + 2)
          if (!/^\p{Script=Han}{2}$/u.test(phrase)) continue
          if (title.includes(phrase)) return sum + 3
          if (body.includes(phrase)) return sum + 1
        }
        return sum
      }, 0)
      return { item, score }
    })
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score)
  const themed = [theme, ...ranked, ...themes.map((t) => t.id)].map((id) => ({
    name: byTheme(id).name,
    src: byTheme(id).art,
  }))
  const unique = new Map<string, Picture>()
  for (const item of [...named.map((n) => n.item), ...themed])
    if (!unique.has(item.src)) unique.set(item.src, item)
  return [...unique.values()].slice(0, 4)
}
export function decorateArticle(a: Article, lead?: Picture, dividers = false) {
  const content: Node[] = []
  let seenHeading = false
  if (lead && safeCover(lead.src) && !measure(a.body).images)
    content.push(imageNode(lead.src, lead.name, 100, lead.credits))
  for (const node of a.body.content ?? []) {
    if (node.type === 'heading' && node.attrs?.level === 2) {
      const last = content.at(-1)
      if (
        dividers &&
        seenHeading &&
        last &&
        !['horizontalRule', 'image', 'photoSet', 'heading'].includes(last.type ?? '')
      )
        content.push(divider())
      seenHeading = true
    }
    content.push(node)
  }
  return {
    ...a,
    body: bodyOf(content),
    cover: a.cover || (lead && safeCover(lead.src) ? lead.src : ''),
    ...(!a.cover && lead?.credits ? { coverCredits: lead.credits } : {}),
  }
}
