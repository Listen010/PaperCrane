export const fonts = {
  sans: '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif',
  serif: '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif',
  kai: '"Kaiti SC","STKaiti",KaiTi,serif',
  round: '"Yuanti SC","YouYuan","PingFang SC",sans-serif',
  mono: 'Menlo,Consolas,monospace',
}
export type Font = keyof typeof fonts
export type Alignment = 'left' | 'center' | 'right' | 'justify'
export const fontLabels: Record<Font, string> = {
  sans: '系统默认',
  serif: '宋体',
  kai: '楷体',
  round: '圆体',
  mono: '等宽字体',
}
export const headings = {
  number: '数字序号',
  line: '竖线标题',
  fill: '底色标题',
  stroke: '下划线',
  center: '居中短线',
  badge: '方形编号',
  classic: '极简标题',
  circle: '圆形编号',
  marker: '荧光笔',
  bracket: '书名括号',
  flag: '标签标题',
  dot: '圆点标题',
}
export type Heading = keyof typeof headings
export const quotes = {
  tint: '浅色引用',
  card: '边框卡片',
  bar: '左侧竖线',
  center: '居中引语',
  dashed: '虚线边框',
  bold: '实色卡片',
}
export type Quote = keyof typeof quotes
export const rules = {
  sprig: '新叶双线',
  diamond: '方形小印',
  rails: '刻度线',
  beads: '串珠',
  petals: '双瓣花',
  steps: '像素阶梯',
  knot: '同心结',
  pin: '圆点短杠',
  hair: '细线',
  dots: '三点',
  star: '星芒',
  dash: '虚线',
  end: '结尾',
  short: '短线',
  leaf: '叶片',
  wave: '波纹',
}
export type Rule = keyof typeof rules
export const titleCards = {
  none: '无底板',
  tab: '侧签浅底',
  cloud: '柔色圆角',
  band: '实色通栏',
  seal: '双线印笺',
  ticket: '虚线票根',
  cap: '顶栏色块',
  poster: '错位厚边',
  pill: '圆弧胶囊',
  folio: '上下双栏',
}
export const bodyCards = {
  none: '无边框',
  outline: '细边白卡',
  wash: '浅底圆角',
  rail: '侧边色签',
  letter: '双线信纸',
  stitch: '虚线便笺',
  inset: '上下横线',
  shadow: '硬边投影',
  column: '双侧书栏',
}
export const frames = {
  none: '无相框',
  mat: '留白画框',
  keyline: '细线描边',
  double: '双线装裱',
  film: '电影宽幕',
  instant: '拍立得',
  tint: '彩色衬纸',
  stamp: '邮票齿边',
  print: '版画厚边',
}
export const transitions = {
  all: '章节与标题',
  chapters: '仅章节之间',
  titles: '仅标题下方',
  none: '不自动添加',
}
export const bodyModes = { smart: '智能重点', plain: '自然正文', all: '全文卡片' }
export const arrangements = { auto: '按内容组合', side: '优先图文并排', original: '保持原排' }
export type TitleCard = keyof typeof titleCards
export type BodyCard = keyof typeof bodyCards
export type Frame = keyof typeof frames
type Suite = {
  titleCard: TitleCard
  chapterCard: TitleCard
  bodyCard: BodyCard
  imageFrame: Frame
  transition: keyof typeof transitions
}
function suite(
  titleCard: TitleCard,
  chapterCard: TitleCard,
  bodyCard: BodyCard,
  imageFrame: Frame,
  transition: Suite['transition'] = 'all',
): Suite {
  return { titleCard, chapterCard, bodyCard, imageFrame, transition }
}
// All renderers, including imported and generated editions, inherit the same set.
const suites = {
  hill: suite('tab', 'cloud', 'outline', 'mat'),
  sea: suite('cap', 'tab', 'rail', 'tint', 'titles'),
  bloom: suite('pill', 'folio', 'wash', 'instant', 'chapters'),
  tower: suite('band', 'cap', 'inset', 'keyline', 'chapters'),
  ink: suite('seal', 'folio', 'column', 'double', 'chapters'),
  orange: suite('poster', 'pill', 'stitch', 'instant', 'chapters'),
  orbit: suite('band', 'tab', 'rail', 'film', 'chapters'),
  dusk: suite('folio', 'cloud', 'inset', 'film', 'titles'),
  paper: suite('folio', 'cap', 'none', 'keyline', 'chapters'),
  book: suite('ticket', 'tab', 'stitch', 'stamp', 'chapters'),
  red: suite('band', 'seal', 'letter', 'double', 'chapters'),
  tea: suite('seal', 'tab', 'outline', 'stamp', 'titles'),
  mint: suite('cloud', 'pill', 'wash', 'tint', 'chapters'),
  data: suite('cap', 'band', 'column', 'mat', 'chapters'),
  snow: suite('cloud', 'ticket', 'outline', 'instant', 'chapters'),
  pixel: suite('poster', 'poster', 'shadow', 'print', 'chapters'),
}
export type Layout = Suite & {
  bodyMode: keyof typeof bodyModes
  arrangement: keyof typeof arrangements
  ornaments: boolean
  customTitle: boolean
  customChapter: boolean
  theme: string
  accent: string
  color: string
  page: string
  font: Font
  size: number
  leading: number
  tracking: number
  spacing: number
  inset: number
  indent: boolean
  align: Alignment
  radius: number
  heading: Heading
  headingSize: number
  quote: Quote
  rule: Rule
  numbering: 'decimal' | 'chinese' | 'letter' | 'none'
  imageGap: number
  titleAlign: 'left' | 'center'
  titleFont: Font
}
export const genres = ['自然', '商务', '生活', '人文', '科技', '教育', '活动', '简约'] as const
export type Genre = (typeof genres)[number]
export type Theme = {
  id: string
  name: string
  label: string
  genre: Genre
  art: string
  settings: Layout
  tags: string
}
export const defaults: Layout = {
  ...suites.hill,
  bodyMode: 'smart',
  arrangement: 'auto',
  ornaments: true,
  customTitle: false,
  customChapter: false,
  theme: 'hill',
  accent: '#178368',
  color: '#373d43',
  page: '#ffffff',
  font: 'sans',
  size: 16,
  leading: 1.85,
  tracking: 0.5,
  spacing: 16,
  inset: 0,
  indent: false,
  align: 'justify',
  radius: 6,
  heading: 'number',
  headingSize: 21,
  quote: 'tint',
  rule: 'sprig',
  numbering: 'decimal',
  imageGap: 18,
  titleAlign: 'left',
  titleFont: 'sans',
}
function theme(
  id: keyof typeof suites,
  name: string,
  label: string,
  genre: Genre,
  accent: string,
  heading: Heading,
  quote: Quote,
  rule: Rule,
  more: Partial<Layout> = {},
  tags = '',
): Theme {
  return {
    id,
    name,
    label,
    genre,
    art: '/art/' + id + '.jpg',
    tags,
    settings: {
      ...defaults,
      ...suites[id],
      theme: id,
      accent,
      heading,
      quote,
      rule,
      numbering: ['number', 'circle', 'badge'].includes(heading) ? 'decimal' : 'none',
      ...more,
    },
  }
}
export const themes: Theme[] = [
  theme(
    'hill',
    '山野来信',
    '山野来信',
    '自然',
    '#178368',
    'number',
    'tint',
    'sprig',
    {},
    '清新 绿色 旅行 散文 文艺',
  ),
  theme(
    'sea',
    '海盐蓝调',
    '海边日记',
    '生活',
    '#2978cb',
    'line',
    'bar',
    'wave',
    { radius: 0, tracking: 1 },
    '海洋 蓝色 夏日 清新 简约',
  ),
  theme(
    'bloom',
    '春日花事',
    '春日花事',
    '生活',
    '#c9607a',
    'center',
    'center',
    'petals',
    { titleAlign: 'center', titleFont: 'serif', font: 'serif', leading: 2, radius: 12 },
    '粉色 春天 文艺',
  ),
  theme(
    'tower',
    '商务简报',
    '行业观察',
    '商务',
    '#315ab9',
    'badge',
    'tint',
    'rails',
    { radius: 0, tracking: 0, headingSize: 20 },
    '蓝色 科技 公司 政务 新闻',
  ),
  theme(
    'ink',
    '水墨东方',
    '山水之间',
    '人文',
    '#54665e',
    'bracket',
    'center',
    'diamond',
    {
      titleFont: 'serif',
      font: 'serif',
      leading: 2,
      inset: 8,
      radius: 0,
      titleAlign: 'center',
      page: '#faf9f3',
      color: '#3f4d46',
    },
    '水墨 国风 诗词 文艺',
  ),
  theme(
    'orange',
    '橘子汽水',
    '元气生活',
    '活动',
    '#dc671c',
    'circle',
    'card',
    'beads',
    { headingSize: 20, radius: 14 },
    '橙色 运动 青春 校园',
  ),
  theme(
    'orbit',
    '未来视界',
    '未来视界',
    '科技',
    '#7053d7',
    'fill',
    'card',
    'steps',
    { radius: 10, spacing: 18, page: '#fafaff' },
    '紫色 数码 互联网 产品',
  ),
  theme(
    'dusk',
    '落日漫游',
    '城市漫游',
    '人文',
    '#b55336',
    'stroke',
    'bar',
    'short',
    {
      font: 'serif',
      titleFont: 'serif',
      tracking: 1,
      radius: 0,
      color: '#4a3b35',
      page: '#fffaf5',
      spacing: 21,
    },
    '夕阳 城市 旅行 文艺',
  ),
  theme(
    'paper',
    '极简黑白',
    '留白手记',
    '简约',
    '#282c32',
    'classic',
    'bar',
    'hair',
    { radius: 0, tracking: 0, spacing: 20, titleFont: 'serif', color: '#24282e' },
    '极简 干货 知识',
  ),
  theme(
    'book',
    '校园手记',
    '成长手记',
    '教育',
    '#267b98',
    'marker',
    'dashed',
    'dots',
    { radius: 8, titleFont: 'serif', leading: 1.94 },
    '学校 知识 读书 学习',
  ),
  theme(
    'red',
    '喜迎新春',
    '新春纳福',
    '活动',
    '#bd3635',
    'flag',
    'bold',
    'knot',
    { titleAlign: 'center', titleFont: 'serif', numbering: 'chinese' },
    '春节 红色 节日 国庆',
  ),
  theme(
    'tea',
    '林间茶室',
    '吃茶去',
    '自然',
    '#897044',
    'dot',
    'center',
    'sprig',
    {
      font: 'kai',
      titleFont: 'serif',
      size: 17,
      inset: 4,
      radius: 2,
      page: '#fcfbf4',
      color: '#524636',
      spacing: 22,
    },
    '秋天 茶道 生活 美食',
  ),
  theme(
    'mint',
    '青柠课堂',
    '探索笔记',
    '教育',
    '#188d8c',
    'badge',
    'card',
    'pin',
    { headingSize: 20, radius: 12 },
    '清新 教程 医疗',
  ),
  theme(
    'data',
    '数据洞察',
    '年度报告',
    '商务',
    '#173b60',
    'stroke',
    'tint',
    'rails',
    { radius: 0, tracking: 0.2, leading: 1.8 },
    '总结 报告 政务 财经',
  ),
  theme(
    'snow',
    '冬日放映',
    '冬日来信',
    '简约',
    '#52758b',
    'center',
    'bar',
    'star',
    { titleAlign: 'center', headingSize: 20, tracking: 1, page: '#f6f9fc', titleFont: 'serif', spacing: 20 },
    '冬季 文艺',
  ),
  theme(
    'pixel',
    '像素派对',
    '像素派对',
    '科技',
    '#8e449a',
    'circle',
    'dashed',
    'steps',
    { titleAlign: 'center', radius: 2 },
    '游戏 活动',
  ),
]
export const palette = ['#178368', '#3478df', '#7557db', '#e26486', '#ec823b', '#da4547', '#293344']
export function byTheme(id: string) {
  return themes.find((t) => t.id === id) ?? themes[0]
}
export const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
export function hex(c: unknown, base = '#000000') {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : base
}
export function mix(c: string, amount = 0.1) {
  return (
    '#' +
    (hex(c).slice(1).match(/../g) ?? [])
      .map((s) =>
        Math.round(255 + (parseInt(s, 16) - 255) * amount)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function onColor(c: string) {
  const [r, g, b] = (hex(c).slice(1).match(/../g) ?? []).map((s) => parseInt(s, 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 163 ? '#17212a' : '#ffffff'
}
export function pick<T extends string>(v: unknown, items: readonly T[] | Record<T, unknown>, base: T): T {
  return (Array.isArray(items) ? items.includes(v) : typeof v === 'string' && Object.hasOwn(items, v))
    ? (v as T)
    : base
}
export function cleanSettings(value: Partial<Layout>): Layout {
  const s = byTheme(value.theme || '').settings
  return {
    theme: s.theme,
    bodyMode: pick(value.bodyMode, bodyModes, s.bodyMode),
    arrangement: pick(value.arrangement, arrangements, s.arrangement),
    ornaments: typeof value.ornaments === 'boolean' ? value.ornaments : s.ornaments,
    customTitle: value.customTitle === true,
    customChapter: value.customChapter === true,
    titleCard: pick(value.titleCard, titleCards, s.titleCard),
    chapterCard: pick(value.chapterCard, titleCards, s.chapterCard),
    bodyCard: pick(value.bodyCard, bodyCards, s.bodyCard),
    imageFrame: pick(value.imageFrame, frames, s.imageFrame),
    transition: pick(value.transition, transitions, s.transition),
    accent: hex(value.accent, s.accent),
    color: hex(value.color, s.color),
    page: hex(value.page, s.page),
    font: pick(value.font, fonts, s.font),
    titleFont: pick(value.titleFont, fonts, s.titleFont),
    size: clamp(value.size, 12, 26, s.size),
    leading: clamp(value.leading, 1.1, 3, s.leading),
    tracking: clamp(value.tracking, 0, 5, s.tracking),
    spacing: clamp(value.spacing, 0, 50, s.spacing),
    inset: clamp(value.inset, 0, 36, s.inset),
    indent: value.indent === true,
    align: pick(value.align, ['left', 'right', 'center', 'justify'] as const, s.align),
    radius: clamp(value.radius, 0, 40, s.radius),
    heading: pick(value.heading, headings, s.heading),
    quote: pick(value.quote, quotes, s.quote),
    rule: pick(value.rule, rules, s.rule),
    headingSize: clamp(value.headingSize, 15, 34, s.headingSize),
    imageGap: clamp(value.imageGap, 0, 48, s.imageGap),
    numbering: pick(value.numbering, ['decimal', 'chinese', 'letter', 'none'] as const, s.numbering),
    titleAlign: pick(value.titleAlign, ['left', 'center'] as const, s.titleAlign),
  }
}
