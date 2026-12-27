import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { applyPlan, localPlan, standard } from '../src/lib/auto'
import assert from 'node:assert/strict'
import { demo, blank, para, bodyOf, titleNode, imageNode } from '../src/content/article'
import {
  articleSubjects,
  matchArticle,
  buildCards,
  matchCovers,
  searchCards,
  placeImages,
} from '../src/inspiration/match'
import {
  subjects,
  subjectChoices,
  storedSubject,
  personalScene,
  suggestSubjects,
} from '../src/inspiration/subjects'
import { cleanEditorial, stockPage, type SavedPhoto } from '../src/inspiration/stock'
import { creditFile, stockFileIndex } from '../src/inspiration/credits'
import { render } from '../src/lib/render'
import { verifiedScenes } from '../src/inspiration/verifiedScenes'

const saved: SavedPhoto = {
  provider: 'wpLive',
  id: 'b'.repeat(64),
  title: '蓝莓',
  subject: 'my-blueberries',
  ref: 'abcde12345',
  maker: '测试作者',
  checked: '2026-12-26',
  medium: 'photo',
  width: 1024,
  height: 768,
  license: 'CC0',
}
const credit: SavedPhoto = {
  ...saved,
  provider: 'servier',
  id: 'f'.repeat(64),
  subject: 'heart',
  title: '心脏示意图',
  license: 'CC-BY-4.0',
  ref: 'heart-sagittal',
  medium: 'art',
  maker: 'Servier Medical Art',
}
test('controlled vocabulary covers daily scenes with distinct aliases and uses specific terms before broad ones', () => {
  assert.equal(subjects.length, new Set(subjects.map((t) => t.key)).size)
  assert.ok(subjects.length >= 120)
  const seen = new Set<string>()
  for (const t of subjects) {
    assert.match(t.key, /^[a-z]+$/)
    assert.ok(t.category && t.query && t.focus.length && t.label)
    for (const term of t.terms) {
      assert.ok(!seen.has(term), term)
      seen.add(term)
    }
  }
  const cases = [
    ['开会效率和团队会议', 'meeting'],
    ['校招面试指南', 'hire'],
    ['早餐怎么吃', 'breakfast'],
    ['家长与亲子游戏', 'kid'],
    ['教师节的课堂', 'class'],
    ['写代码时如何避免低效', 'code'],
    ['人工智能和算力', 'ai'],
    ['高血压与血压监测', 'pressure'],
    ['家庭用药指南', 'meds'],
    ['心电图怎么看', 'heart'],
    ['地铁早高峰', 'metro'],
    ['网络安全', 'security'],
    ['笔记本电脑', 'laptop'],
  ]
  for (const [title, key] of cases) assert.equal(suggestSubjects(title, [])[0]?.topic.key, key, title)
  assert.equal(suggestSubjects('chain plain brain https://example.org/AI', []).length, 0)
  assert.equal(subjectChoices('高考备考')[0].key, 'study')
  assert.equal(subjectChoices('meeting room')[0].key, 'meeting')
  assert.equal(subjectChoices('周报')[0].key, 'notes')
  const letter = suggestSubjects('给新同事的一封信', [
    { heading: '会议室里的第一场周会', text: '刚开始开会时' },
    { heading: '认识你的键盘', text: '把键盘放好' },
    { heading: '下午的咖啡时间', text: '约一杯咖啡，去楼下咖啡馆坐一会儿' },
  ])
  assert.deepEqual(new Set(letter.map((t) => t.topic.key)), new Set(['meeting', 'keyboard', 'coffee']))
  assert.equal(verifiedScenes.length, 40)
  for (const field of ['职场', '教育', '科技', '医疗', '生活'])
    assert.equal(verifiedScenes.filter((s) => storedSubject(s.subject, s.title)?.field === field).length, 8)
})
test('article detection observes section coverage and omits bylines, raw names and booking instructions', () => {
  const a = {
    ...blank(),
    title: '部门例会安排',
    body: bodyOf([
      titleNode('医生问诊', 2),
      para('医院门诊的医护安排。'),
      imageNode('data:image/jpeg;base64,aaaa', '已有照片'),
      titleNode('咖啡时间', 2),
      para('散会之后去咖啡馆喝杯拿铁。'),
      para('图片来源：服务器、牙齿'),
      titleNode('交通方式', 2),
      para('从地铁站出来换乘高铁。'),
    ]),
  }
  const hints = articleSubjects(a).map((t) => t.topic.key)
  assert.ok(hints.includes('meeting'))
  assert.ok(hints.includes('coffee'))
  assert.ok(!hints.some((k) => ['clinic', 'scope', 'server', 'dental', 'metro', 'train'].includes(k)))
})
test('custom synonyms survive reload and preserve local photo identity without ingesting markup or URLs', () => {
  const scene = personalScene('蓝莓', 'blueberries')!
  const a = { ...blank(), title: '蓝莓成熟时', body: bodyOf([para('刚刚采下来的蓝莓要怎么保存？')]) }
  assert.equal(articleSubjects(a, [scene])[0].topic.key, 'my-blueberries')
  const cards = buildCards([saved, saved])
  assert.equal(matchArticle(a, cards)[0].choices[0].card.source.id, saved.id)
  assert.equal(searchCards(cards, '蓝莓')[0].key, 'wpLive-' + saved.id)
  assert.equal(matchCovers(a, cards, { noCredit: true })[0].card.source.id, saved.id)
  assert.deepEqual(cleanEditorial({ ...saved, link: 'https://invalid.example/', note: 'internal' }), saved)
  for (const bad of [
    { ...saved, id: 'abc' },
    { ...saved, subject: 'my-http://evil.example' },
    { ...saved, ref: '../../' },
    { ...saved, license: 'CC-BY-4.0' },
    { ...credit, maker: 'other' },
    { ...credit, license: 'CC0' },
    { ...credit, ref: 'sample?test' },
  ])
    assert.equal(cleanEditorial(bad), undefined)
})
test('CC BY evidence follows the actual inserted image and cannot enter an automatic cover', () => {
  const a = { ...blank(), title: '心脏健康', body: bodyOf([para('认识心脏和心血管。')]) }
  const cards = buildCards([credit])
  const c = searchCards(cards, '心脏示意图')[0]
  assert.equal(c.source.id, credit.id)
  assert.ok(!matchCovers(a, cards, { noCredit: true }).some((x) => x.card.key === c.key))
  assert.ok(
    !matchArticle(a, cards, { cc0: true })
      .flatMap((x) => x.choices)
      .some((x) => x.card.key === c.key),
  )
  const src = 'data:image/jpeg;base64,aaaa'
  const withImage = placeImages(a, [{ after: 0, src, card: c }])
  const info = creditFile(withImage, new Map([[src, 'body.jpg']]))
  for (const field of ['Servier Medical Art', 'CC BY 4.0', stockPage(credit), '缩放或转码']) {
    assert.ok(render(withImage).includes(field))
    assert.ok(info.includes(field))
  }
  assert.ok(info.includes(credit.id))
  assert.ok(!render(a).includes('Servier'))
})

test('adding more licensed photos of the same subject keeps the match score and surfaces the latest result', () => {
  const id = (i: number) => i.toString(16).padStart(64, '0')
  const office = Array.from({ length: 125 }, (_, i) => ({
    ...saved,
    title: '键盘',
    subject: 'keyboard',
    id: id(125 - i),
    ref: String(125 - i).padStart(10, '0'),
  }))
  const article = {
    ...blank(),
    title: '给新同事的一封信',
    body: bodyOf([titleNode('认识你的键盘', 2), para('领到电脑，先调整桌椅和键盘的位置。')]),
  }
  const one = matchArticle(article, buildCards([office.at(-1)!]))[0].choices[0]
  const many = matchArticle(article, buildCards(office))[0].choices
  assert.equal(one.card.source.id, id(1))
  assert.deepEqual(
    many.slice(0, 3).map((v) => v.card.source.id),
    [id(125), id(124), id(123)],
  )
  assert.equal(many[0].score, one.score)
  const chosen = placeImages(article, [{ after: 1, src: 'data:image/jpeg;base64,AAAA', card: many[0].card }])
  assert.equal(matchArticle(chosen, buildCards(office)).length, 0)
})

test('everyday articles favor the subject over a broad audience, field or letter format', () => {
  const cases = [
    ['给新同事的一封信', ['meeting', 'coffee', 'keyboard'], /会议|讨论|工位/],
    ['周末早餐', ['breakfast', 'kitchen', 'fruit'], /早餐/],
    ['周五最后一节课', ['class', 'study', 'books'], /课桌|教室|黑板/],
    ['科技展台', ['chip', 'server', 'robot'], /电路|主板|芯片/],
    ['医疗器具开放日', ['scope', 'microscope', 'temp'], /听诊器|健康随访|显微镜|体温计/],
  ] as const
  for (const [name, wanted, cover] of cases) {
    const [title, ...paragraphs] = readFileSync('examples/' + name + '.txt', 'utf8')
      .trim()
      .split(/\n+/)
    const raw = { ...blank(), title, body: bodyOf(paragraphs.map((s) => para(s))) }
    const article = applyPlan(raw, localPlan(raw), standard).article
    const options = { noCredit: true }
    assert.deepEqual(new Set(articleSubjects(article).map((s) => s.topic.key)), new Set(wanted), name)
    assert.match(matchCovers(article, undefined, options)[0].card.label, cover, name)
    assert.equal(matchArticle(article, undefined, options).length, 3, name)
  }
})
test('publication records map both a composed cover and a resized file to the selected library source', async () => {
  const a = {
    ...blank(),
    title: '不应进入配图记录',
    cover: 'data:image/jpeg;base64,AAAA',
    coverCredits: [saved],
    body: bodyOf([para('内部编号 AX101'), imageNode('data:image/jpeg;base64,AAAA', '蓝莓', 100, [saved])]),
  }
  const rows = await stockFileIndex(a, new Map([[a.cover, 'images/01.jpg']]), 'cover.jpg', {
    'cover.jpg': new Uint8Array([1, 2, 3]),
    'images/01.jpg': new Uint8Array([4, 5, 6]),
  })
  assert.deepEqual(
    rows.map((r) => r.file),
    ['cover.jpg', 'images/01.jpg'],
  )
  assert.ok(
    rows.every((r) => r.sources[0].librarySha256 === saved.id && r.sources[0].page === stockPage(saved)),
  )
  assert.equal(rows[0].fileSha256?.length, 64)
  assert.notEqual(rows[0].fileSha256, rows[1].fileSha256)
  assert.doesNotMatch(JSON.stringify(rows), /AX101|不应进入|base64/)
})

test('fees, robot sensors and route markers do not trigger unrelated library illustrations', () => {
  for (const [title, section, text, illustration] of [
    ['给家人扎一束花', '费用说明', '99 元一位，含全部花材', '计算器按键'],
    ['移动机器人研发周报', '后续改进', '货物挡住识别标记时，摄像头会丢掉位置信息。', '镜头排排坐'],
    ['越野赛手册', '路线与补给', '三公里补给点，七公里救护点，十公里终点。', '便携急救箱'],
  ]) {
    const article = { ...blank(), title, body: bodyOf([titleNode(section, 2), para(text)]) }
    assert.ok(
      matchArticle(article).every((s) => s.choices.every((c) => c.card.label !== illustration)),
      title,
    )
  }
})

test('places and objects in headings outrank incidental objects and publication formats', () => {
  assert.deepEqual(
    articleSubjects(demo()).map((h) => h.topic.key),
    ['mountain'],
  )
  const cases = [
    ['研发周报｜仓库里的机器人', '机器人搬运货物', '同事们记录电梯门前的等待时间。', ['robot', 'warehouse']],
    ['春天的山野旅行', '徒步清单', '手机只剩一格信号。在山里我把手机放回口袋。', ['mountain', 'trip']],
    ['如何选择智能手机', '手机摄影', '春游时手机相机怎么拍夜景。', ['phone']],
    ['一页工作笔记', '会议纪要', '记录交流的关键词，整理到笔记本里。', ['notes']],
    ['清明节的一碗青团', '食材清单', '糯米粉、艾草和一小份糖。', []],
  ] as const
  for (const [title, heading, text, expected] of cases) {
    const actual = suggestSubjects(title, [{ heading, text }]).map((t) => t.topic.key)
    assert.deepEqual(new Set(actual), new Set(expected), title)
  }
})
