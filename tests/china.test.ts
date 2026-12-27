import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parseIndex } from '../src/inspiration/china'
import { topicIndex, recommendations, classify } from '../src/inspiration/topics'
import { asIdea, compose, matchIdea } from '../src/inspiration/compose'
import { cleanCredits, pageOf, validAsset } from '../src/inspiration/sources'
import { creditFile, creditsFor } from '../src/inspiration/credits'
import { glyphList, design, cleanGraphic, graphicVersion, palettes } from '../src/inspiration/graphic'
import { artFor, artwork, graphicFor } from '../src/inspiration/illustrate'
import { atlasChecksum } from '../src/inspiration/glyphs'
import { graphicLicenses } from '../src/inspiration/legal'
import { blank, imageNode, bodyOf, fromDocument, toDocument } from '../src/content/article'
import { stamp, sampleIndex } from './china-fixture'
const today = '2026-12-26'
const boards = parseIndex(sampleIndex(), stamp)
const topics = topicIndex({ checked: stamp, boards })
test('domestic links inform original topics, with no raw title, ranking or direct link in the manuscript', () => {
  const chosen = recommendations(topics, boards, stamp)
  assert.deepEqual(
    chosen.map((r) => r.label),
    ['机器人与自动化', '高铁与春运', '阅读与写作', '篮球赛场'],
  )
  for (const t of chosen) {
    const idea = asIdea(t, today)
    const icon = artFor(idea, today)
    assert.ok(icon)
    assert.deepEqual(graphicFor(idea, today, 0), icon)
    assert.notEqual(graphicFor(idea, today, 1)?.tint, icon.tint)
    for (const f of [0, 1, 2]) {
      const article = compose(idea, today, f)
      const value = JSON.stringify(article)
      assert.ok(article.title.includes(t.label))
      assert.ok(!/weibo|baidu|douyin|zhihu|s\.weibo|平台第|rank|example.net|不得带入|榜单|热搜/.test(value))
      for (const record of topics) assert.ok(!value.includes(record.item.title))
    }
  }
  assert.equal(
    matchIdea({ ...blank(), title: '机器人与自动化在校园的应用' }, [], chosen, today)?.name,
    '机器人与自动化',
  )
})
test('unsafe or unmapped subjects, duplicate labels and delayed sources stay out of recommendations', () => {
  const science = topics[0].item
  const entry = (title: string) => classify('weibo', { ...science, title }, stamp)
  assert.equal(entry('校园篮球比赛发生事故').trend, undefined)
  assert.equal(entry('台风导致多条高铁线路受影响').trend, undefined)
  assert.equal(entry('典籍里的一个问号').trend?.category, '观察')
  const choices = [
    ...topics,
    entry('人工智能机器人将参加展览'),
    entry('不在题材范围的专有名词'),
    entry('演出时受伤'),
  ]
  assert.equal(recommendations(choices, boards, stamp).length, 4)
  assert.equal(recommendations(choices, boards, stamp + 3 * 3600000).length, 0)
})
test('all shipped graphics resolve to strictly local static shapes from the two licensed editions', async () => {
  const body = readFileSync('src/inspiration/layers.json', 'utf-8').trim()
  assert.equal(createHash('sha256').update(body).digest('hex'), atlasChecksum)
  const shapes = JSON.parse(body)
  assert.equal(glyphList.length, 774)
  assert.equal(Object.keys(shapes).length, glyphList.length)
  assert.equal(readFileSync('public/graphics/LICENSES.txt', 'utf8'), graphicLicenses)
  assert.ok(!/script|onload|<style|<image|foreignObject|href|javascript:|url\(|https?:|<use/i.test(body))
  for (const [i, g] of glyphList.entries()) {
    const img = design(g, i % palettes.length)
    assert.ok(shapes[g.provider + '-' + g.id], g.id)
    assert.ok(graphicLicenses.includes(graphicVersion(g.provider)))
    assert.ok(!validAsset(img))
    assert.equal(img.license, g.provider === 'tdesign' ? 'MIT' : 'Apache-2.0')
    assert.deepEqual(cleanGraphic(img), img)
    assert.ok(!/logo|brand|iwatch|airpods|iphone|pokemon/.test(g.id))
    assert.ok(pageOf(img).startsWith('https://'))
    const src = decodeURIComponent(await artwork(img))
    assert.ok(src.includes('width="1080"') && src.includes('height="460"'))
    assert.ok(!src.includes('undefined') && !src.includes('NaN'))
  }
})
test('graphic license and authorship are verified at save time and included in mixed credits', async () => {
  const primary = design(
    glyphList.find((g) => g.provider === 'iconpark')!,
    3,
    'divider',
  )
  const second = design(
    glyphList.find((g) => g.provider === 'tdesign')!,
    5,
    'sticker',
  )
  assert.ok(decodeURIComponent(await artwork(primary)).includes('height="114"'))
  assert.ok(decodeURIComponent(await artwork(second)).includes('width="360"'))
  for (const patch of [
    { id: '../x' },
    { maker: 'Someone else' },
    { license: 'CC0' },
    { license: 'MIT' },
    { checked: '2000-01-01' },
    { tint: 8 },
    { look: 'constructor' },
    { title: '<html>' },
  ]) {
    assert.equal(cleanCredits([{ ...primary, ...patch }]).length, 0)
  }
  assert.deepEqual(cleanCredits([primary, { ...primary, description: 'private' }, second]), [primary, second])
  const x = 'data:image/png;base64,AA==',
    y = 'data:image/png;base64,BB=='
  const a = {
    ...blank(),
    body: bodyOf([imageNode(x, '', 100, [primary]), imageNode(y, '', 100, [second])]),
    cover: y,
    coverCredits: [second],
  }
  assert.deepEqual(creditsFor(a, [y]), [second])
  assert.deepEqual(creditsFor(fromDocument(toDocument(a)), [y, x]), [second, primary])
  const file = creditFile(
    a,
    new Map([
      [x, 'images/a.png'],
      [y, 'images/b.png'],
    ]),
  )
  assert.ok(file.includes('images/a.png') && file.includes('封面 / images/b.png'))
  assert.ok(file.includes('Copyright (c) 2021-present TDesign') && file.includes('Apache License'))
  assert.ok(file.includes('图形') && file.includes('MIT') && file.includes('修改说明'))
  assert.ok(!file.includes('上游标注 CC0'))
})
