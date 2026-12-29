import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  blank,
  bodyOf,
  para,
  titleNode,
  imageNode,
  fromDocument,
  toDocument,
  quoteNode,
  type Article,
  type Node,
} from '../src/content/article'
import { render } from '../src/lib/render'
import { creditFile, creditsFor } from '../src/inspiration/credits'
import { cleanCredits } from '../src/inspiration/sources'
import {
  cardOf,
  buildCards,
  matchArticle,
  matchCovers,
  searchCards,
  placeImages,
  localCards,
} from '../src/inspiration/match'
import {
  cleanEditorial,
  isEditorial,
  stockIndex,
  stockLicenses,
  stockPage,
  type Submission,
} from '../src/inspiration/stock'
import { calendar } from '../src/inspiration/calendar'
import { drawScene } from '../src/inspiration/scenes'
import { sceneCatalog } from '../src/inspiration/sceneCatalog'

const article = (title: string, ...nodes: Node[]): Article => ({ ...blank(), title, body: bodyOf(nodes) })
const story = () =>
  article(
    '新媒体人的普通一天',
    titleNode('用人工智能辅助编程'),
    para('用电脑打开编辑器，写下大模型的第一段代码。'),
    titleNode('午间喝杯咖啡'),
    para('把刚刚烘焙的咖啡豆研磨好，给自己冲一杯拿铁。'),
    titleNode('下班去跑步'),
    para('今晚沿着江边跑步，开始马拉松的训练。'),
  )
const picture = 'data:image/jpeg;base64,SGVsbG8='
const forum: Submission = {
  provider: 'forum',
  id: 'd'.repeat(40),
  maker: '摄影者',
  title: '山间的咖啡',
  medium: 'photo',
  checked: '2026-12-26',
  published: '2026-12-20',
  license: 'CC-BY-SA-4.0',
  topic: 862,
  post: 34,
  width: 1920,
  height: 1200,
}

test('photography counts original works only and excludes icon renderings, sizes and palettes', () => {
  assert.ok(localCards.length >= 600)
  assert.ok(localCards.filter((c) => c.medium === 'photo').length >= 460)
  assert.ok(localCards.filter((c) => c.medium === 'art').length >= 140)
  assert.ok(localCards.filter((c) => ['aosc', 'kylin'].includes(c.source.provider)).length >= 200)
  assert.ok(localCards.filter((c) => c.source.license === 'CC0').length >= 329)
  assert.equal(localCards.length, new Set(localCards.map((c) => c.key)).size)
  assert.ok(localCards.every((c) => !['tdesign', 'iconpark'].includes(c.source.provider)))
  for (const c of localCards) {
    assert.ok(c.tags.length)
    assert.equal(cleanCredits([c.source])[0].id, c.source.id)
  }
  assert.equal(buildCards([forum, forum]).length, localCards.length + 1)
  assert.equal(searchCards(localCards, '机器人', { medium: 'art' })[0].label, '机器人实验台')
  assert.ok(searchCards(localCards, '拿铁 咖啡', { cc0: true }).length)
  assert.ok(searchCards(localCards, '', { provider: 'kylin' }).every((c) => c.source.provider === 'kylin'))
  assert.ok(searchCards(localCards, '咖啡', { cc0: true }).every((c) => c.source.license === 'CC0'))
  assert.deepEqual(searchCards(localCards, '书架 马拉松'), [])
})

test('local section matching chooses different subjects, limits output and skips weak associations', () => {
  const doc = story()
  const plan = matchArticle(doc)
  assert.deepEqual(
    plan.map((s) => s.after),
    [1, 3, 5],
  )
  assert.equal(plan[0].choices[0].card.key, 'studio-code')
  assert.match(plan[1].choices[0].card.label, /咖啡|拿铁/)
  assert.ok(plan[2].choices[0].matches.includes('跑步'))
  assert.equal(new Set(plan.map((p) => p.choices[0].card.key)).size, 3)
  assert.equal(matchArticle(doc, localCards, { limit: 2 }).length, 2)
  const restricted = matchArticle(doc, localCards, { cc0: true, medium: 'photo' })
  assert.ok(restricted.length >= 1)
  assert.ok(
    restricted.every((s) =>
      s.choices.every((c) => c.card.medium === 'photo' && c.card.source.license === 'CC0'),
    ),
  )
  assert.deepEqual(
    matchArticle(article('关于分号的用法', titleNode('语序与省略'), para('将这段内容放到下一行。'))),
    [],
  )
  assert.deepEqual(matchArticle(article('生活', para('我们有了新的选择，希望未来会更好。'))), [])
  assert.deepEqual(matchArticle(article('Email', para('https://example.org/coffee ai@example.com'))), [])
  assert.deepEqual(matchArticle(blank()), [])
  const terms = ['人工智能', '具身智能', '端午节', '亲子共读', '大语言模型', '机器人操作系统', '中秋节']
  for (const word of terms) assert.ok(matchArticle(article(word, para(word + '的故事。'))).length, word)
})

test('images attach after the relevant paragraph, preserve structure and do not double illustrate sections', () => {
  const doc = article(
    '周末散步',
    titleNode('所见所闻'),
    para('第一件事很普通。'),
    quoteNode('我们在咖啡店里喝咖啡，试了新口味的拿铁。'),
    para('后来在街角停了一会儿。'),
    titleNode('教室'),
    para('开学后同学们开始上课。'),
    {
      type: 'table',
      content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [imageNode(picture)] }] }],
    },
  )
  const plan = matchArticle(doc)
  assert.equal(plan.length, 1)
  assert.equal(plan[0].after, 2)
  assert.match(plan[0].caption, /咖啡/)
  const placement = { after: plan[0].after, card: plan[0].choices[0].card, src: picture }
  const result = placeImages(doc, [placement], true)
  assert.equal(result.cover, picture)
  assert.equal(result.body.content![3].type, 'image')
  assert.deepEqual(
    result.body.content!.filter((n) => n.type !== 'image'),
    doc.body.content,
  )
  assert.deepEqual(result.coverCredits, [placement.card.source])
  assert.deepEqual(matchArticle(result), [])
  assert.equal(placeImages({ ...doc, cover: picture + 'A' }, [placement], true).cover, picture + 'A')
  assert.throws(() => placeImages(doc, [placement, placement]))
  assert.throws(() => placeImages(doc, [{ ...placement, after: 0 }]))
  assert.throws(() => placeImages(doc, [{ ...placement, src: 'https://example.org/1.jpg' }]))
  assert.throws(() => placeImages(result, [placement]))
  assert.deepEqual(creditsFor(fromDocument(toDocument(result)), [picture]), [placement.card.source])
})

test('body, cover and archive have per-work credits, tied to the actual photo rather than copied text', () => {
  const source = [...stockIndex.values()].find((s) => s.provider === 'kylin')!
  const doc = placeImages(
    article('档案', para('原有段落')),
    [{ after: 0, card: cardOf(source), src: picture }],
    true,
  )
  const html = render(doc)
  assert.ok(html.includes(stockPage(source)) && html.includes(stockLicenses[source.license]))
  assert.equal((html.match(/CC BY-SA 3\.0/g) ?? []).length, 1)
  assert.ok(html.includes('改编图同许可'))
  assert.ok(!html.includes('credits='))
  const txt = creditFile(doc, new Map([[picture, 'images/01.jpg']]))
  assert.ok(txt.includes('images/01.jpg') && txt.includes(source.maker) && txt.includes(source.record!))
  const coverOnly = { ...doc, body: bodyOf([para('原有段落')]) }
  assert.ok(render(coverOnly).includes('封面图 / '))
  assert.ok(!render({ ...coverOnly, cover: '' }).includes('CC BY-SA'))
  const first = localCards.find((c) => c.source.license === 'CC0')!
  assert.ok(
    !render(placeImages(article('例', para('文')), [{ after: 0, card: first, src: picture }])).includes(
      '配图 / ',
    ),
  )
  const si = placeImages(article('例', para('文')), [
    { after: 0, card: cardOf(sceneCatalog[0]), src: picture },
  ])
  assert.match(creditFile(si, new Map()), /本地绘制/)
  assert.doesNotMatch(creditFile(si, new Map()), /IconPark|TDesign/)
  const forged = { ...source, link: 'https://example.org', dummy: 'private' }
  assert.deepEqual(cleanEditorial(forged), source)
  assert.equal(cleanEditorial({ ...forged, maker: 'assumed' }), undefined)
})

test('community photo records retain no arbitrary links or contact fields and require specific licenses', () => {
  assert.deepEqual(
    cleanEditorial({ ...forum, url: 'https://example.org/hello', email: 'secret@a.example', cooked: 'x' }),
    forum,
  )
  for (const patch of [
    { maker: '<script>' },
    { title: '联系电话 123456' },
    { maker: '私信@example.org' },
    { license: 'CC-BY-NC-SA-4.0' },
    { license: 'Apache-2.0' },
    { id: '../etc' },
    { topic: 0 },
    { height: 3 },
  ])
    assert.equal(cleanEditorial({ ...forum, ...patch }), undefined)
  assert.ok(isEditorial(forum))
  assert.equal(stockPage(forum), 'https://bbs.aosc.io/t/topic/862/34')
  const plan = matchArticle(article('咖啡', para('咖啡')), [cardOf(forum)])
  assert.ok(plan.length)
  assert.deepEqual(matchArticle(article('咖啡', para('咖啡')), [cardOf(forum)], { cc0: true }), [])
})
test('original scenes draw offline without a network, remote fonts, external pictures or embedded code', () => {
  const drawings = sceneCatalog.map((s) => drawScene(s.id))
  assert.equal(new Set(drawings).size, sceneCatalog.length)
  for (const svg of drawings) {
    assert.match(svg, /^<svg .*width="1440" height="864"/)
    assert.doesNotMatch(svg, /<image|<script|href=|foreignObject|NaN|undefined|Infinity|onload=|<text/i)
  }
  assert.throws(() => drawScene('toString'))
})
test('every named day on the local annual calendar has a visual subject and longer festival names win', () => {
  const year = calendar('2026-12-26', 370)
  assert.ok(year.length > 60)
  const pick = (name: string) => matchArticle(article(name, para(name)))[0]?.choices[0].card
  for (const { name } of year) assert.ok(pick(name), name)
  for (const name of ['北方小年', '南方小年']) assert.match(pick(name)!.label, /灯/)
  assert.match(pick('中秋节')!.label, /月|团圆/)
  assert.equal(pick('端午节')!.key, 'studio-duanwu')
  assert.equal(pick('腊八节')!.key, 'studio-porridge')
  assert.equal(pick('毕业季')!.key, 'studio-campus')
  assert.equal(pick('预付520元'), undefined)
})
test('specific subjects outrank passing references to management, weekends, scenery and generic verbs', () => {
  const cases = [
    ['慢病管理科普', '高血压、糖尿病患者应该怎样做好日常管理？', 'clinic'],
    ['杭州社区活动通知', '居民朋友们，周末请到社区服务中心领取纪念品。', 'community'],
    ['企业联合招聘', '这次招聘请带好简历，安排到场面试。', 'recruitment'],
    ['中国古典文学', '诗词歌赋一直是文化传承的重要组成部分。', 'calligraphy'],
    ['重庆火锅', '晚餐是热气腾腾的麻辣火锅。', 'hotpot'],
    ['直播带货怎么做', '从短视频到直播，电商店铺有了更多玩法。', 'liveShop'],
    ['关注养老保险', '退休以后，养老金每月发多少？', 'retired'],
    ['防范电信诈骗', '诈骗短信再出新套路，转账前务必核实身份。', 'scam'],
    ['北京故宫', '雪落紫禁城，红墙白雪。', 'palace'],
    ['AI芯片', '芯片产业加速升级。', 'silicon'],
    ['中考指南', '记得核对准考证和考场信息。', 'exam'],
    ['辞职之后', '告别内卷，重新找回自己的节奏。', 'recruitment'],
  ]
  const weather = article('社区天气提醒', para('今早气象台发布了暴雨预警。'))
  assert.match(matchArticle(weather)[0]?.choices[0].card.label, /雨|预警/)
  assert.equal(matchArticle(weather, localCards, { medium: 'art' })[0]?.choices[0].card.key, 'studio-storm')
  for (const [title, paragraph, expected] of cases) {
    const a = article(title, para(paragraph))
    assert.equal(matchArticle(a)[0]?.choices[0].card.key, 'studio-' + expected, title)
  }
  for (const body of [
    '周末来领取纪念品。',
    '跟上团队的节奏。',
    '看完点个在看，关注公众号，和我们一起成长。',
    '本文来源：咖啡馆，转载请关注。',
  ])
    assert.deepEqual(matchArticle(article('文末小结', para(body))), [], body)
  const post = article(
    '读书',
    titleNode('成长'),
    para('喜欢在清晨读书。'),
    para('文章到此就结束了。'),
    titleNode('推荐阅读'),
    para('欢迎关注我们的公众号。'),
  )
  assert.deepEqual(
    matchArticle(post).map((v) => v.after),
    [1],
  )
})

test('cover suggestions use the headline when logistics cannot support inline photos', () => {
  const a = article(
    '社区端午龙舟赛',
    titleNode('交通路线'),
    para('从地铁站出来后步行五分钟。'),
    titleNode('预约通道'),
    para('点开海报下方的链接。'),
  )
  assert.deepEqual(matchArticle(a), [])
  assert.equal(matchCovers(a)[0].card.key, 'studio-boatRace')
  assert.equal(matchCovers(article('一家人过端午节，一起包粽子'))[0].card.key, 'studio-duanwu')
  assert.ok(matchCovers(a, localCards, { cc0: true }).every((c) => c.card.source.license === 'CC0'))
  const report = article('公司一季度财务报告', para('截至三月末，各项数据未发生明显变化。'))
  const suggestions = matchArticle(report)
  assert.ok(suggestions.length)
  assert.doesNotMatch(suggestions.map((s) => s.choices[0].card.label).join(' '), /桃花|鲜花/)
  assert.doesNotMatch(
    matchArticle(article('校园里的一天', para('大家在操场上跑步，准备迎接接力跑。')))[0].choices[0].card
      .label,
    /遛狗/,
  )
  assert.ok(
    matchCovers(article('春季越野赛参赛手册', titleNode('领物须知'), para('请携带身份证件。'))).length,
  )
})

test('a kitchen experiment, contact instructions and a queue cannot turn into unrelated stock imagery', () => {
  const picks = (title: string, ...parts: Node[]) =>
    matchArticle(article(title, ...parts), localCards, { noCredit: true }).map((s) => s.choices[0].card.label)
  assert.deepEqual(picks('快递柜使用说明', titleNode('取件'), para('扫描短信里的取件码，等待几秒。')), [])
  assert.deepEqual(
    picks('领取福利', titleNode('如何参加'), para('点击文章最下面的阅读原文，打开直播间。')),
    [],
  )
  const food = picks(
    '番茄鸡蛋面怎么做',
    para('我们今天在厨房做一个小实验。'),
    titleNode('早餐｜番茄鸡蛋面'),
    para('煮好挂面，放入一个鸡蛋。'),
  ).join(' ')
  assert.match(food, /蔬果|早|面|蔬菜/)
  assert.doesNotMatch(food, /显微镜|实验台/)
  assert.match(picks('上山采新茶', para('这里的茶农会带着竹篮去采茶芽。')).join(' '), /茶园/)
  assert.doesNotMatch(picks('摄影课的准备工作', para('先拿起相机练习取景。')).join(' '), /无人机/)
  assert.match(
    picks('科技节里的生物实验室', para('用显微镜观察洋葱表皮，做个科学实验。')).join(' '),
    /显微镜/,
  )
  assert.match(picks('山顶航拍', para('我们让无人机飞到山顶。')).join(' '), /无人机/)
})

test('CC0 training photos follow the subject and do not drift to unrelated fallbacks on later trials', () => {
  const filter = { cc0: true, noCredit: true }
  const doc = article(
    '一台智能机器人怎样学会抓取',
    titleNode('01 采集训练数据'),
    para('实验室里，工程师用相机记录机械臂抓取水杯的过程，为机器人采集训练数据。'),
    titleNode('02 训练人工智能模型'),
    para('程序员在电脑上编写 Python 代码，训练机器学习模型，并在服务器上验证推理速度。'),
    titleNode('03 从仿真到机械臂'),
    para('让机器人重复抓取动作。机械臂根据视觉反馈调整轨迹，再将水杯放回桌上。'),
  )
  const picks = matchArticle(doc, localCards, filter)
  assert.deepEqual(
    picks.map((p) => p.after),
    [3, 5],
  )
  assert.match(picks[0].choices[0].card.label, /主板|代码|编程/)
  assert.match(picks[1].choices[0].card.label, /机械|机器人/)
  for (const p of picks)
    for (const c of p.choices) {
      assert.equal(c.card.source.license, 'CC0')
      assert.doesNotMatch(c.card.label, /网球|篮球|舞蹈|屏幕旁的模型/)
    }
  const placed = placeImages(
    doc,
    picks.map((p) => ({ after: p.after, card: p.choices[0].card, src: 'data:image/jpeg;base64,AAAA' })),
  )
  assert.deepEqual(matchArticle(placed, localCards, filter), [])
  assert.deepEqual(
    matchArticle(article('训练与练习', para('今天的训练已经结束，明天继续训练。')), localCards, filter),
    [],
  )
  for (const line of ['同学们每天完成一道练习题，训练解题能力。', '在康复师帮助下完成康复训练。']) {
    const plan = matchArticle(article('训练计划', para(line)), localCards, filter)
    for (const p of plan) for (const c of p.choices) assert.doesNotMatch(c.card.label, /网球|篮球|舞蹈/)
  }
})

test('named sports, performing arts, animal subjects and physical models retain concrete matches', () => {
  const cases = [
    ['田径训练计划', '运动员争取在田径场完成两组接力跑训练。', /跑道|跑步|终点/],
    ['游泳训练', '教练和同学在泳池训练换气。', /泳池/],
    ['篮球训练', '教练带着队员们进行篮球传球训练。', /篮球/],
    ['网球训练', '今晚在球场训练，记得带球拍。', /网球/],
    ['舞蹈训练', '舞蹈老师带着同学练习芭蕾动作。', /舞蹈/],
    ['企鹅如何游泳', '小企鹅在水中游泳。', /企鹅/],
    ['模型展示', '学生们带来自己设计的手工飞机模型。', /模型/],
  ] as const
  for (const [heading, body, expected] of cases) {
    const plan = matchArticle(article('本周见闻', titleNode(heading), para(body)), localCards, {
      cc0: true,
      noCredit: true,
    })
    assert.match(plan[0]?.choices[0].card.label ?? '', expected, heading)
    if (heading === '游泳训练') assert.ok(plan[0].choices.every((c) => !c.card.tags.includes('企鹅')))
  }
})

test('reopening a short unheaded article does not fill the paragraphs either side of an existing photo', () => {
  const doc = article(
    '我的第一天上班',
    para('今天是第一次到公司报到。我走进办公室，碰到一群戴着工牌的同事。'),
    para('上午的人事培训结束后，我们在会议室讨论下周活动的准备工作。'),
    para('中午和同事在食堂吃完午饭，到公司旁边的咖啡馆坐了一会儿。'),
    para('回到工位，打开电脑查看邮件，整理工作材料。'),
  )
  const filter = { cc0: true, noCredit: true }
  const plan = matchArticle(doc, localCards, filter)
  assert.deepEqual(
    plan.map((p) => p.after),
    [1],
  )
  const placed = placeImages(doc, [
    { after: 1, card: plan[0].choices[0].card, src: 'data:image/jpeg;base64,AAAA' },
  ])
  assert.deepEqual(matchArticle(placed, localCards, filter), [])
  const next = article(
    doc.title,
    ...placed.body.content!,
    titleNode('下班后去跑步'),
    para('参加跑团的马拉松训练。'),
  )
  assert.deepEqual(
    matchArticle(next, localCards, filter).map((p) => p.after),
    [6],
  )
})
