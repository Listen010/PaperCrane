import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyPlan, classify, externalPlan, localPlan, recommend } from '../src/lib/auto'
import {
  blank,
  bodyOf,
  demo,
  divider,
  imageNode,
  nodeText,
  para,
  quoteNode,
  text,
  titleNode,
  wordCount,
} from '../src/content/article'
import { render, htmlDocument, imagesOf } from '../src/lib/render'
import { cleanSettings, defaults, headings, quotes, rules, themes } from '../src/content/themes'
import { nodeStyle, sequence } from '../src/lib/styles'
import { layouts } from '../src/content/blocks'

test('Chinese classifier protects quantities, money, dates, times and short replies', () => {
  for (const v of [
    '12 人',
    '36.50 元',
    '18:30 开始签到',
    '2026年11月12日',
    '1500元',
    '周五见。',
    '下午三点。',
    '我知道了',
    '这就是我们今年要做的事情。',
    'https://example.org/x',
    '¥2024',
    '01:40',
    '60%',
    '3.67 kg',
    '5月3日开始报名',
    '10 公里',
  ])
    assert.equal(classify(v), 'body', v)
})
test('identifies document structure using new unseen expressions', () => {
  for (const heading of [
    '第一章 星辰大海',
    '二、团队分工',
    '03 登顶之前',
    '怎么读懂这张图？',
    '报名须知',
    '活动详情',
    '注意事项',
    '2. 行程清单',
  ])
    assert.equal(classify(heading), 'heading', heading)
  assert.equal(classify('（四）新生注册'), 'subheading')
  assert.equal(classify('“我想和伙伴一起去看山。”'), 'quote')
  assert.equal(classify('小贴士：回家前给家人打个电话。'), 'note')
  assert.equal(classify('风吹河岸', '秋日的风翻起河面的涟漪，也把远方的消息带到身边。'), 'heading')
})
test('theme matching separates technology, seasons, school, outdoor and business', () => {
  for (const [title, id] of [
    ['开源机器人的智能算法', 'orbit'],
    ['老师和同学们的校园开放日', 'book'],
    ['冬日第一场雪', 'snow'],
    ['春节新年贺岁', 'red'],
    ['徒步山野旅行', 'hill'],
    ['年度市场数据分析', 'data'],
    ['海岛夏日航行', 'sea'],
  ])
    assert.equal(recommend({ ...blank(), title })[0], id, title)
})
test('layout asserts original text and retains images, formatting, tables, lists and existing structure', () => {
  const original = demo()
  const source = {
    ...original,
    body: bodyOf([
      ...original.body.content!,
      ...layouts().flatMap((x) => x.content),
      para('特别说明：只需要重新排版即可。'),
      para('二、总结'),
      para('营收增长了 50%，上个月增长了 45%。'),
    ]),
  }
  const snapshot = structuredClone(source)
  const { article } = applyPlan(source, localPlan(source))
  assert.deepEqual(source, snapshot)
  assert.equal(nodeText(article.body), nodeText(source.body))
  assert.deepEqual(imagesOf(source.body), imagesOf(article.body))
  assert.equal(article.body.content!.length, source.body.content!.length)
  assert.equal(article.body.content!.at(-2)!.type, 'heading')
  assert.deepEqual(article.body.content![0], source.body.content![0])
  assert.equal((render(article).match(/<table/g) ?? []).length, 8)
})
test('model outputs can only choose a permitted role and a literal keyword', () => {
  const source = {
    ...blank(),
    body: bodyOf([
      para('与同事分享最近得到的小技巧。'),
      para('故事开始的地方。'),
      imageNode('/art/hill.jpg'),
    ]),
  }
  const result = externalPlan(source, {
    theme: 'foreign',
    blocks: [
      { index: 0, role: 'body', keyword: '删除原文' },
      { index: 1, role: 'body', keyword: '故事' },
      { index: 2, role: 'heading' },
      { index: 32, role: 'link' },
    ],
  })
  const { article } = applyPlan(source, result)
  assert.equal(nodeText(article.body), nodeText(source.body))
  assert.equal(result.blocks[0].keyword, undefined)
  assert.equal(article.body.content![2].type, 'image')
  assert.doesNotMatch(render(article), /删除原文|foreign/)
  assert.match(render(article), /故事<\/strong>/)
})
test('publishing output has inline CSS without metadata or editor-specific attributes', () => {
  const a = demo()
  for (const t of themes) {
    const html = render({ ...a, settings: t.settings })
    assert.ok(html.includes(t.settings.accent))
    assert.ok(!html.includes(a.title))
    assert.match(html, /<section style="/)
    assert.doesNotMatch(html, /ProseMirror|data-position|<script|<style|class=|var\(--/)
    assert.ok(render(a, { header: true }).includes(a.title))
  }
  assert.match(
    render(a, { images: new Map([['/art/hill.jpg', 'data:image/png;base64,abc']]) }),
    /src="data:image\/png;base64,abc"/,
  )
})
test('markers do not duplicate an explicit Chinese or Arabic heading sequence', () => {
  for (const s of ['1. 开始', '04 春游', '第一章 春游', '二、准备工作'])
    assert.equal(nodeStyle(titleNode(s), defaults).before, undefined)
  assert.equal(nodeStyle(titleNode('开始'), defaults).before?.text, '01')
  assert.equal(sequence(10, 'chinese'), '十')
  assert.equal(sequence(23, 'chinese'), '二十三')
  assert.equal(sequence(28, 'letter'), 'B')
})
test('rich text and unsafe attributes cannot inject raw CSS, markup or event handlers', () => {
  const a = {
    ...blank(),
    title: '<img src=x onerror=alert(1)>',
    settings: { ...defaults, page: 'red;background:url(x)', accent: 'bad' },
    body: bodyOf([
      {
        ...para(''),
        content: [
          {
            ...text('<script>bad</script>'),
            marks: [
              { type: 'link', attrs: { href: 'javascript:void(0)' } },
              { type: 'textStyle', attrs: { fontSize: 'url(1)', color: 'black;display:none' } },
            ],
          },
        ],
      },
      imageNode('data:image/svg+xml;base64,PHN2Zz4=', 'example'),
      imageNode('https://example.org/ok.jpg', '" autofocus onerror="fake'),
    ]),
  }
  const content = htmlDocument(a, new Map())
  assert.doesNotMatch(
    content,
    /<script|<img src=x|javascript:|background:url|display:none|onerror="fake|image\/svg/,
  )
  assert.match(content, /&lt;script&gt;/)
  assert.equal(cleanSettings(a.settings).accent, defaults.accent)
})
test('complete style catalog is renderable and finite', () => {
  assert.equal(new Set(themes.map((t) => t.id)).size, 16)
  const a = blank()
  a.body = bodyOf([
    ...Object.keys(headings).map((h) => titleNode('样式', 2, h)),
    ...Object.keys(quotes).map((q) => quoteNode('内容', q)),
    ...Object.keys(rules).map(divider),
  ])
  assert.doesNotMatch(render(a), /NaN|undefined|null/)
  assert.equal(wordCount('公众号 AI GPT 120 是 工具。'), 9)
})

test('auto paragraph splitting keeps the full text and marks, including closing punctuation', () => {
  const line = '微风吹开了窗帘，向阳的那一面墙上出现了一条斑驳的光带。'
  const source = {
    ...blank(),
    body: bodyOf([
      {
        type: 'paragraph',
        content: [text(line.repeat(2)), text(line.repeat(9), true), text('「窗外是新的风景！」')],
      },
    ]),
  }
  const result = applyPlan(source, localPlan(source))
  assert.ok(result.splits >= 2)
  assert.equal(nodeText(result.article.body).replaceAll('\n', ''), nodeText(source.body))
  assert.equal(
    result.article.body
      .content!.flatMap((c) => c.content ?? [])
      .filter((n) => n.marks?.[0]?.type === 'bold')
      .map(nodeText)
      .join(''),
    line.repeat(9),
  )
  const noSplit = applyPlan(source, localPlan(source), {
    headings: true,
    quotes: true,
    emphasis: true,
    split: false,
    spacing: true,
  })
  assert.equal(noSplit.splits, 0)
})

test('template fields are literal, mark aware, multiline, safe and never recursive', async () => {
  const { fieldNames, fillFields } = await import('../src/lib/fields')
  const article = {
    ...blank(),
    author: '{{ 编辑 }}',
    title: '{{名称}}：{{名称}}',
    date: '{{日期}}',
    body: bodyOf([
      {
        type: 'paragraph',
        content: [
          text('前缀{{名', true),
          text('称}}（{{日期}}）'),
          { type: 'hardBreak' },
          text('{{内容}}。'),
        ],
      },
      { type: 'codeBlock', content: [text('{{并非字段}}')] },
      titleNode('一、{{名称}}'),
      {
        type: 'table',
        content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [para('项目：{{名称}}')] }] }],
      },
      para('{{未填}}'),
    ]),
  }
  assert.deepEqual(fieldNames(article), ['名称', '编辑', '日期', '内容', '未填'])
  const updated = fillFields(
    article,
    new Map([
      ['名称', '荷塘'],
      ['编辑', '小陈'],
      ['日期', '周三'],
      ['内容', '{{名称}}\n<script>'],
    ]),
  )
  assert.equal(updated.title, '荷塘：荷塘')
  assert.equal(updated.author, '小陈')
  assert.equal(updated.date, '周三')
  assert.equal(
    nodeText(updated.body),
    '前缀荷塘（周三）\n{{名称}}\n<script>。\n{{并非字段}}\n一、荷塘\n项目：荷塘\n{{未填}}',
  )
  assert.equal(updated.body.content![0].content![0].text, '前缀荷塘')
  assert.equal(updated.body.content![0].content![0].marks![0].type, 'bold')
  assert.ok(!render(updated).includes('<script>'))
  assert.equal(article.title, '{{名称}}：{{名称}}')
})

test('service, tutorial and Q&A layouts distinguish chapter markers and measurement units', () => {
  for (const v of [
    '２５０ 毫升热水',
    '400-501-9876',
    '1.02 倍',
    '2 MB',
    '1,280.75 万元',
    '30-50 kg',
    '1.3 GHz',
    '12.5℃',
    '30 g 白糖',
    '１０：３０ 签到',
    'A2：请带好身份证。',
    '编辑：王先生',
  ])
    assert.equal(classify(v), 'body', v)
  for (const v of [
    'Q3：出发前要做什么？',
    '第 1 课 静物写生',
    '第十二站 苏州',
    'STEP 4 探索更多',
    '周五 / 音乐鉴赏',
    'Part 1 家乡味道',
    '「一」一颗苹果',
    '02｜亲子阅读',
    '考试须知',
  ])
    assert.equal(classify(v), 'heading', v)
  for (const v of ['贴士：请留意集合时间。', '温馨提醒：注意随身物品。']) assert.equal(classify(v), 'note', v)
})
