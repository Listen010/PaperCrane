import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blank,
  bodyOf,
  divider,
  imageNode,
  nodeText,
  para,
  quoteNode,
  text,
  titleNode,
  type Article,
  type Node,
} from '../src/content/article'
import { byTheme, cleanSettings, defaults, themes, type Layout } from '../src/content/themes'
import { arrange, blockSummary, designOf, layoutHints } from '../src/lib/arrangement'
import { bodyStyle, flowFor, trialPatch, trialRows } from '../src/lib/decoration'
import { featureAccent, masthead } from '../src/lib/direction'
import { render, plain } from '../src/lib/render'
import { nodeStyle } from '../src/lib/styles'
import { localPlan, applyPlan, standard, recommend } from '../src/lib/auto'

const theme = (id: string) => byTheme(id).settings
const flow = (rows: Node[], s: Layout = defaults) => flowFor(rows.map(blockSummary), s)
const article = (rows: Node[], s: Layout = defaults, title = '本周速递'): Article => ({
  ...blank(),
  body: bodyOf(rows),
  title,
  settings: s,
})
const style = (n: Node, a: Partial<Node['attrs']>) => ({ ...n, attrs: { ...n.attrs, ...a } })
const photo = imageNode('/art/hill.jpg', '山间的风景')
const scene = imageNode('/art/sea.jpg', '沿岸的小路')
const brief = para('山风拂过树林，远处的云慢慢散开了。')
const normal = para('今天在小路上遇到几位朋友，一起沿着河边慢慢走。')

test('ordinary paragraphs flow as prose in all 16 templates, including long narrative articles', () => {
  const rows = Array.from({ length: 20 }, (_, i) =>
    para('这是第' + (i + 1) + '段旅行随笔，路边的花已经开了。'),
  )
  const designs = new Set<string>(),
    headers = new Set<string>()
  for (const { settings: s } of themes) {
    designs.add(designOf(s).label)
    headers.add(masthead({ ...s, accent: defaults.accent }))
    const slots = flow(rows, s)
    assert.ok(slots[0].lead && slots.at(-1)?.closing)
    assert.equal(slots.filter((f) => f.feature).length, 0)
    const html = render(article(rows, s))
    assert.equal((html.match(/<p /g) ?? []).length, rows.length)
    assert.doesNotMatch(html, /<p style="[^"]*(?:border:|background-color:|border-left:|border-top:)/)
    assert.equal(bodyStyle(rows[0], s, slots[0]), 'none')
  }
  assert.equal(designs.size, 16)
  assert.equal(headers.size, 16)
})

test('notice fields survive local import and stay in a single connected group with complete labels', () => {
  const info = ['活动时间：周日 14:00', '活动地点：图书馆', '报名方式：打电话', '费用：免费']
  const a = article([normal, ...info.map((v) => para(v)), normal])
  const plan = localPlan(a)
  assert.equal(plan.theme, 'orange')
  assert.ok(plan.blocks.slice(1, 5).every((b) => b.role === 'body' && !b.keyword))
  const applied = applyPlan(a, plan).article
  assert.equal(plain(applied), plain(a))
  const rows = applied.body.content!
  const slots = flow(rows, applied.settings)
  assert.deepEqual(
    slots.map((f) => f.group),
    [undefined, 1, 1, 1, 1, undefined],
  )
  assert.deepEqual(
    slots.slice(1, 5).map((f) => [f.previous, f.next]),
    [
      [false, true],
      [true, true],
      [true, true],
      [true, false],
    ],
  )
  const html = render(applied)
  for (const item of info) assert.ok(html.includes('>' + item.split('：')[0] + '：</span>'))
  assert.deepEqual(layoutHints(rows.map(blockSummary), applied.settings), [
    { index: 1, kind: 'feature', label: '活动信息' },
  ])
  const selected = applyPlan(a, plan, { ...standard, emphasis: false }).article
  assert.equal(selected.settings.bodyMode, 'plain')
  assert.doesNotMatch(render(selected), /border-bottom-width:0/)
  const manual = applyPlan(a, {
    ...plan,
    blocks: plan.blocks.map((b) => ({ ...b, manual: true, role: 'body' })),
  }).article
  assert.ok(flow(manual.body.content!, manual.settings).every((f) => !f.feature))
})

test('identify field groups by their labels and match each subject to a style without injecting copy', () => {
  for (const [label, expected, ...items] of [
    ['书目信息', 'book', '书名：《春天的菜谱》', '作者：张三', '出版社：春天出版社'],
    ['招聘信息', 'tower', '地点：杭州', '岗位：图书编辑', '投递邮箱：hello@example.org'],
    ['食材清单', 'tea', '主料｜豆腐', '辅料：香葱', '用量：适量'],
    ['就诊信息', 'mint', '时间：周二', '门诊地点：一楼'],
    ['联系方式', '', '联系人：张老师', '电话：12345'],
    ['信息卡片', '', '简介：作者与主办方的故事'],
  ]) {
    const rows = items.map((item) => para(item))
    const a = article(rows)
    if (expected) assert.equal(recommend(a)[0], expected)
    assert.deepEqual(layoutHints(rows.map(blockSummary), a.settings), [{ index: 0, kind: 'feature', label }])
    assert.ok(!render(a).includes(label))
  }
  const rows = [photo, brief].map(blockSummary)
  assert.equal(layoutHints(rows, theme('ink'))[0].kind, 'opening')
  assert.deepEqual(layoutHints(rows, theme('ink'), false), [])
})

test('a work meeting with agenda and follow-up gets a different layout from a first-person career essay', () => {
  const meeting = article(
    [
      titleNode('准备会议议程'),
      para('开会前，向团队逐一确认参会名单。'),
      para('讨论结束后整理会议纪要，分配任务。'),
    ],
    defaults,
    '职场新人必读',
  )
  const essay = article([para('写下这些随笔，记录自己对生活方式的思考。')], defaults, '职场新人的独处时刻')
  assert.equal(recommend(meeting)[0], 'tower')
  assert.equal(recommend(essay)[0], 'paper')
})

test('prioritize data, preserve raw glyphs and decimals, and leave linked or handstyled text alone', () => {
  const rows = [
    normal,
    para('   同比增长 ３８．５％'),
    para('完成 12.6 万人次服务'),
    para('节省 2,508 小时'),
    normal,
    para('核心结论：关注复购。'),
    normal,
  ]
  const a = article(rows, theme('data'))
  assert.equal(recommend(a)[0], 'data')
  const slots = flow(rows, a.settings)
  assert.deepEqual(
    slots.map((f) => f.feature ?? ''),
    ['', 'metric', 'metric', 'metric', '', 'summary', ''],
  )
  for (const [i, value] of ['３８．５％', '12.6 万人次', '2,508 小时'].entries()) {
    const r = featureAccent(a.settings, slots[i + 1], rows[i + 1])!
    assert.equal(nodeText(rows[i + 1]).slice(r.from, r.to), value)
    assert.ok(render(a).includes('>' + value + '</span>'))
  }
  const linked: Node = {
    type: 'paragraph',
    content: [
      text('累计增长 '),
      { ...text('95%'), marks: [{ type: 'link', attrs: { href: 'https://example.com/' } }] },
    ],
  }
  assert.equal(featureAccent(a.settings, slots[1], linked), undefined)
  assert.match(render(article([linked])), /<a href="https:\/\/example.com\/"[^>]+>95%<\/a>/)
  assert.doesNotMatch(render(article([para('核心结论：<script> & "内容"')])), /<script>/)
  const mixed = { type: 'paragraph', content: [text('营收增长 12%（详情见'), text('附录', true), text('）')] }
  const html = render(article([mixed], theme('data')))
  assert.match(html, /12%<\/span>（详情见<strong [^>]+>附录<\/strong>）/)
})

test('understand Q&A, schedules, step groups and quotes, with a cap and quiet rows between cards', () => {
  const cases = [
    ['问：什么时候开放？', '答：周六。', 'answer'],
    ['09:00 嘉宾签到', '10:30 主题分享', 'schedule'],
    ['第一步：先洗手', '第二步：准备材料', 'steps'],
    ['1. 检查装置', '2. 调整开关', 'steps'],
  ]
  for (const [one, two, kind] of cases) {
    const rows = [para(one), para(two), normal]
    const slots = flow(rows)
    assert.equal(slots[0].feature, kind)
    assert.ok(slots[0].next && slots[1].previous)
    assert.equal(slots[1].group, 0)
  }
  const qa = article([
    titleNode('问：如何预约？'),
    para('答：在前台登记。'),
    normal,
    titleNode('问：能取消吗？'),
    para('答：可以。'),
  ])
  assert.equal(recommend(qa)[0], 'mint')
  assert.equal(flow(qa.body.content!).filter((f) => f.feature === 'answer').length, 2)
  const single = flow([
    para('1. 这是一句散文。'),
    para('今天 14:00 在公园散步。'),
    para('2026 年 12 月 29 日'),
    normal,
  ])
  assert.ok(single.every((f) => !f.feature))
  const busy = Array.from({ length: 45 }, (_, i) => para(i % 2 ? '一句过渡。' : '提醒：带上雨具。'))
  const slots = flow(busy)
  assert.equal(slots.filter((f) => f.feature).length, 5)
  assert.ok(slots.every((f, i) => !f.feature || !slots[i + 1]?.feature))
  const quote = flow([normal, para('“世间的风从来不问归期。”'), normal])
  assert.equal(quote[1].feature, 'quote')
  const strong = { type: 'paragraph', content: [text('手动加粗的话', true)] }
  assert.ok(flow([normal, normal, strong, quoteNode('本来就有引文。'), normal]).every((f) => !f.feature))
})

test('same article can lead with a photo, an inset, an aside or a panorama without reordering source rows', () => {
  const rows = [photo, brief, titleNode('故事的开始'), normal]
  const before = structuredClone(rows)
  assert.ok(flow(rows, theme('ink'))[0].photoFirst)
  assert.equal(flow(rows, theme('tea'))[0].inset?.width, 75)
  assert.equal(flow(rows, theme('tower'))[0].column?.kind, 'aside')
  assert.equal(flow(rows, theme('hill'))[0].column, undefined)
  for (const { settings: s } of themes) {
    const a = article(rows, s)
    const html = render(a, { header: true, review: true })
    assert.deepEqual(
      [...html.matchAll(/data-annotation="(\d+)"/g)].map((m) => m[1]),
      ['0', '1', '2', '3'],
    )
    assert.equal(html.indexOf('<h1') > html.indexOf('<img'), !!flow(rows, s)[0].photoFirst)
    assert.doesNotMatch(render(a), /<h1|data-annotation|data-position|data-composition|data-feature/)
    assert.equal(plain(a), nodeText(a.body))
    assert.doesNotMatch(html, /NaN|undefined|class=|position:absolute|<svg/)
  }
  assert.deepEqual(rows, before)
})

test('automatic photo pairs respect caption, source attribution, narrow text and explicit geometry', () => {
  const s = theme('ink')
  const duo = flow([photo, scene, normal], s)
  assert.ok(!duo[0].photoFirst && duo[0].column?.kind === 'duo')
  assert.equal(duo[0].column!.width + duo[1].column!.width, 98)
  assert.equal(duo[1].column?.offset, designOf(s).stagger)
  const credits = [{ license: 'CC0' }]
  const local = style(imageNode('data:image/jpeg;base64,AAAA', '阅读活动'), { credits })
  assert.ok(flow([local, brief], theme('book'))[0].column)
  assert.equal(flow([local, brief], theme('book'))[0].column?.ratio, undefined)
  const protectedOnes = [
    style(photo, { credits: [{ license: 'CC-BY-4.0' }] }),
    style(photo, { alt: '扫码查看行程的二维码' }),
    style(photo, { alt: '宣传海报' }),
    style(photo, { alt: '区域地图' }),
    style(photo, { percent: 70 }),
    style(photo, { frame: 'instant' }),
    style(photo, { frame: 'none' }),
    style(photo, { pcBand: 'footer:1' }),
    style(photo, { textAlign: 'left' }),
    style(photo, { gap: 0 }),
    style(photo, { corner: 6 }),
    imageNode('https://example.com/news.jpg'),
    imageNode('data:image/gif;base64,R0lGODlh'),
  ]
  for (const p of protectedOnes) {
    for (const preset of [s, theme('tower')]) {
      const slot = flow([p, brief, normal], preset)[0]
      assert.ok(!slot.column && !slot.photoFirst && !slot.inset)
    }
  }
  assert.ok(!flow([photo, para('图一', 'caption')], s)[0].photoFirst)
  const side = { ...s, arrangement: 'side' as const }
  assert.ok(flow([brief, photo], side)[0].column?.start)
  for (const b of [
    para('很长的一段'.repeat(36)),
    para('https://example.com/verylongurl'),
    para('二维码见下方', 'caption'),
    style(brief, { card: 'none' }),
    style(brief, { textAlign: 'left' }),
    para('温馨提示：不要跑。'),
    para('两行文字\n不会并排。'),
  ])
    assert.ok(!flow([photo, b], side)[0].column)
  for (const patch of [{ inset: 22 }, { size: 22 }, { tracking: 3 }, { bodyMode: 'all' as const }])
    assert.ok(!flow([photo, brief], { ...side, ...patch })[0].column)
  assert.deepEqual(arrange([photo, scene].map(blockSummary), { ...s, arrangement: 'original' }), [{}, {}])
})

test('trial adjustments are constrained by row type, preserve source and match final card/heading/frame/rule choices', () => {
  const rows = [
    style(photo, { frame: 'film' }),
    brief,
    titleNode('一个章节'),
    normal,
    divider(),
    style(brief, { pcBand: 'header:0' }),
    para('相片注释', 'caption'),
  ]
  const before = structuredClone(rows)
  const choices = new Map([
    [0, 'stamp'],
    [1, 'letter'],
    [2, 'ticket'],
    [3, 'none'],
    [4, 'pin'],
    [5, 'rail'],
    [6, 'rail'],
  ])
  const next = trialRows(rows, false, choices)
  assert.equal(nodeText(bodyOf(next)), nodeText(bodyOf(rows)))
  assert.deepEqual(rows, before)
  assert.deepEqual(
    next.map((n) => n.attrs?.frame ?? n.attrs?.card ?? n.attrs?.variant),
    ['stamp', 'letter', 'ticket', 'none', 'pin', undefined, 'caption'],
  )
  assert.equal(trialRows(rows, true, new Map())[0].attrs?.frame, 'film')
  assert.equal(trialRows(rows, false, new Map())[0].attrs?.frame, undefined)
  for (const val of ['notAStyle', '__proto__', 'constructor', 'url(javascript:bad)'])
    assert.equal(trialPatch(normal, val), undefined)
  assert.doesNotMatch(nodeStyle(next[3], { ...defaults, bodyMode: 'all' }).css, /border:/)
  assert.match(nodeStyle(next[1], { ...defaults, bodyMode: 'plain' }).css, /double/)
})

test('untrusted settings and direct overrides cannot inject CSS or resurrect decorations', () => {
  const s = cleanSettings({
    theme: 'bloom',
    bodyMode: 'bad',
    arrangement: 'evil',
    ornaments: 'url(...)',
    customTitle: 1,
    customChapter: 'false',
  } as unknown as Layout)
  assert.equal(s.bodyMode, 'smart')
  assert.equal(s.arrangement, 'auto')
  assert.equal(s.ornaments, true)
  assert.equal(s.customTitle, false)
  assert.equal(s.customChapter, false)
  assert.equal(masthead({ ...s, customTitle: true }), '')
  assert.equal(masthead({ ...s, ornaments: false }), '')
  assert.notEqual(masthead(s), '')
  const selection = style(normal, { card: 'rail' })
  const reset = cleanSettings({ ...s, bodyMode: 'plain', arrangement: 'original', ornaments: false })
  assert.equal(bodyStyle(selection, reset), 'rail')
  assert.doesNotMatch(
    render(article([normal, para('活动时间：今天'), photo, brief], reset)),
    /display:inline-block;|border-radius:13px/,
  )
})

test('a weekday followed by prose can start a chapter while a run of times stays together', () => {
  const headings = [para('周一 / 南瓜小米粥'), normal, para('周二 / 鲜虾面'), normal]
  const plan = localPlan(article(headings))
  assert.deepEqual(
    plan.blocks.map((d) => d.role),
    ['heading', 'body', 'heading', 'body'],
  )
  const series = [para('09:00 签到'), para('10:00 入场'), para('11:00 见面会')]
  assert.ok(localPlan(article(series)).blocks.every((d) => d.role === 'body'))
  const rows = [normal, titleNode('行程安排'), ...series]
  assert.equal(flow(rows)[1].motif, 'schedule')
  assert.equal(flow(rows, { ...defaults, rule: 'beads' })[1].motif, undefined)
  assert.equal(flow(rows, { ...defaults, ornaments: false })[1].motif, undefined)
})
