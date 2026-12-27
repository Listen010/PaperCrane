import test from 'node:test'
import assert from 'node:assert/strict'
import { getSchema } from '@tiptap/core'
import {
  blank,
  bodyOf,
  demo,
  fromDocument,
  imageNode,
  measure,
  nodeText,
  para,
  quoteNode,
  text,
  titleNode,
  toDocument,
  type Article,
  type Node,
} from '../src/content/article'
import { originals } from '../src/content/editions'
import { extensions } from '../src/lib/editor'
import { captureEdition, applyEdition, readEdition, exemplars } from '../src/lib/editions'
import { cleanTree } from '../src/lib/import'
import { makePhotos, splitPhotos, photoLayouts, photoOptions, hasSwipe, withPhotos } from '../src/lib/photos'
import { render, imagesOf } from '../src/lib/render'
import { applyFixes, parseRules, scanArticle } from '../src/lib/proof'
import { stockIndex } from '../src/inspiration/stock'
import { applyPlan, localPlan, standard } from '../src/lib/auto'
import { fillFields, fieldNames } from '../src/lib/fields'

const schema = getSchema(extensions())
const round = (a: Article) => {
  const doc = schema.nodeFromJSON(toDocument(a))
  doc.check()
  return fromDocument(doc.toJSON())
}
const example = (nodes: Node[]) => ({ ...blank(), body: bodyOf(nodes) })

test('style capture contains no sample words, links, media or extra attributes', () => {
  const nodes = [
    para('private-lead'),
    titleNode('private-heading'),
    { ...para('private-first'), attrs: { ink: '#558877' } },
    {
      ...para('private-second'),
      attrs: { fontPx: 22, gap: 17, src: 'private', css: 'background:red' },
      content: [{ ...text('private-text'), marks: [{ type: 'textStyle', attrs: { color: '#af5467' } }] }],
    },
    imageNode('https://example.net/private.jpg', 'private', 78),
    quoteNode('private-quote', 'card'),
  ]
  const e = captureEdition(nodes, 0, 0, { body: 3, quote: -1 })
  assert.doesNotMatch(JSON.stringify(e), /private|src|https|css/)
  assert.deepEqual(e.styles.body, { ink: '#af5467', gap: 17, fontPx: 22 })
  assert.equal(e.styles.quote, undefined)
  assert.equal(e.styles.photo?.percent, 78)
  const original = round(
    example([
      para('导语'),
      titleNode('一、基本情况'),
      {
        ...para('正文'),
        attrs: { fontPx: 18 },
        content: [
          {
            ...text('正文', true),
            marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'https://example.org/path' } }],
          },
        ],
      },
      imageNode('/art/hill.jpg', '原图'),
    ]),
  )
  const snapshot = JSON.stringify(original)
  const result = round(applyEdition(original, demo().settings, e).article)
  assert.equal(JSON.stringify(original), snapshot)
  assert.equal(nodeText(result.body), nodeText(original.body))
  assert.equal(result.body.content![2].attrs?.fontPx, 22)
  assert.deepEqual(result.body.content![2].content, original.body.content![2].content)
  assert.equal(result.body.content![3].attrs?.src, '/art/hill.jpg')
  assert.equal(result.body.content![3].attrs?.percent, 78)
  const kept = applyEdition(original, demo().settings, e, { keepLocal: true }).article
  assert.equal(kept.body.content![2].attrs?.fontPx, 18)
})

test('all editions round-trip, refresh instead of stacking and leave manual edits untouched', () => {
  const a = demo()
  for (const t of originals) {
    const first = round(applyEdition(a, t.settings, t.edition).article)
    const again = applyEdition(first, t.settings, t.edition)
    assert.deepEqual(again.alerts, [])
    assert.deepEqual(round(again.article), first, t.id)
    assert.equal(exemplars(first.body.content!, 0, 0)[0].key, 'photo')
    const changed = structuredClone(first)
    changed.body.content![0].content![0].text = '特别手写开头'
    const safe = applyEdition(changed, t.settings, t.edition)
    assert.equal(nodeText(safe.article.body.content![0]), '特别手写开头')
    assert.equal(safe.alerts.length, 1)
    const clear = applyEdition(first, a.settings, t.edition, { removeBands: true })
    assert.equal(nodeText(clear.article.body), nodeText(a.body))
    const edited = applyEdition(changed, a.settings, t.edition, { removeBands: true })
    assert.equal(nodeText(edited.article.body.content![0]), '特别手写开头')
    assert.equal(edited.alerts.length, 1)
    const next = applyPlan(first, localPlan(first), standard)
    assert.deepEqual(next.article.body.content![0], first.body.content![0])
  }
  const [p, q] = originals
  const source = applyEdition(a, p.settings, p.edition).article
  const changed = applyEdition(round(source), q.settings, q.edition)
  assert.equal(nodeText(changed.article.body), nodeText(applyEdition(a, q.settings, q.edition).article.body))
})
test('fixed edges are explicit, resolve metadata once and refuse unsafe pack content', () => {
  const nodes = [para('本期 {{作者}} · {{标题}}'), para('仅保留格式'), para('联系 {{邮箱}}')]
  const e = captureEdition(nodes, 1, 1)
  assert.doesNotMatch(JSON.stringify(e), /仅保留格式/)
  const model = readEdition(schema, e)
  const a = { ...example([para('今日新闻')]), title: '现场', author: '小明' }
  const applied = applyEdition(a, a.settings, model).article
  assert.equal(nodeText(applied.body), '本期 小明 · 现场\n今日新闻\n联系 {{邮箱}}')
  assert.deepEqual(fieldNames(applied), ['邮箱'])
  const personalized = fillFields(applied, new Map([['邮箱', 'paper@example.org']]))
  assert.match(nodeText(personalized.body), /paper@example/)
  assert.equal(
    nodeText(applyEdition(a, a.settings, model, { header: false, footer: false }).article.body),
    '今日新闻',
  )
  assert.throws(() => captureEdition(nodes, 2, 2))
  assert.throws(() => readEdition(schema, { styles: {}, header: [imageNode('https://example.org/a.jpg')] }))
  assert.throws(() => readEdition(schema, { styles: {}, footer: Array(9).fill(para('x')) }))
  assert.deepEqual(
    readEdition(schema, {
      styles: { heading: { onclick: 'x', ink: 'magenta', variant: '<svg>', fontPx: 190 } },
    })?.styles.heading,
    { fontPx: 60 },
  )
})
test('the original captured article is not given duplicate headers or footers', () => {
  const a = round(example([para('标题头'), para('正文段落'), para('签名栏')]))
  const model = captureEdition(a.body.content!, 1, 1)
  const applied = applyEdition(a, a.settings, model)
  assert.equal(nodeText(applied.article.body), nodeText(a.body))
  assert.equal(
    nodeText(applyEdition(round(applied.article), a.settings, model).article.body),
    nodeText(a.body),
  )
})

const credited = [...stockIndex.values()].find((c) => c.license.startsWith('CC-BY-'))!
const pictures = [
  {
    ...imageNode('data:image/jpeg;base64,AA==', '原图', 86, [credited]),
    attrs: {
      ...imageNode('data:image/jpeg;base64,AA==', '原图', 86, [credited]).attrs,
      caption: '第一张 <script> 旅行',
      focusX: 8,
    },
  },
  { ...imageNode('/art/hill.jpg'), attrs: { ...imageNode('/art/hill.jpg').attrs, caption: '第二张' } },
  imageNode('/art/sea.jpg', '海岸'),
]
test('each gallery is one editable atom with separate valid images, captions and required attribution', () => {
  for (const [layout] of photoLayouts) {
    const group = makePhotos(pictures, photoOptions({ layout }))
    const draft = round(example([group]))
    const html = render(draft)
    assert.equal((html.match(/<img /g) ?? []).length, 3)
    assert.equal(measure(draft.body).images, 3)
    assert.deepEqual(
      imagesOf(draft.body),
      pictures.map((p) => p.attrs!.src),
    )
    assert.equal(hasSwipe(draft.body), layout === 'swipe')
    assert.equal(html.includes('overflow-x:auto'), layout === 'swipe')
    assert.doesNotMatch(html, /<script>|position:absolute|data-pc-/)
    assert.match(html, /第一张 &lt;script&gt; 旅行/)
    assert.ok(html.includes(credited.maker))
    assert.ok(html.includes('CC BY'))
    assert.equal(nodeText(draft.body), '第一张 <script> 旅行\n第二张')
    const imported = cleanTree(schema, draft.body)
    assert.equal(imported.content![0].content![0].attrs!.focusX, 8)
    assert.equal(imported.content![0].content![0].attrs!.credits[0].provider, credited.provider)
    const split = splitPhotos(imported.content![0])
    assert.equal(split.length, 5)
    assert.equal(split[0].attrs?.percent, 86)
    assert.equal(split[1].attrs?.variant, 'caption')
    assert.deepEqual(imagesOf(bodyOf(split)), imagesOf(draft.body))
  }
})
test('export fallback exposes every photo, keeps captions, maps URLs and blocks arbitrary CSS', () => {
  const opts = photoOptions({ layout: 'swipe', ratio: '16:9', gutter: 999, radius: -4 })
  const group = makePhotos(pictures, opts)
  const a = withPhotos(blank(), 0, 1, [group])
  const html = render(a, { expandSwipe: true, images: new Map([['/art/hill.jpg', 'images/02.jpg']]) })
  assert.match(html, /images\/02\.jpg/)
  assert.doesNotMatch(html, /overflow-x|scroll-snap|aspect-ratio|左右滑动/)
  assert.equal((html.match(/<img /g) ?? []).length, 3)
  assert.equal(group.attrs?.gutter, 24)
  assert.equal(group.attrs?.radius, 0)
  group.attrs!.ratio = '1/1;position:fixed'
  group.content![0].attrs!.focusY = '100%;color:red'
  assert.doesNotMatch(render(a), /position:fixed|color:red/)
  assert.throws(() => makePhotos([pictures[0]], opts))
  assert.throws(() => makePhotos(Array(13).fill(pictures[0]), opts))
  assert.throws(() => cleanTree(schema, bodyOf([{ type: 'photoSet', content: [para('x'), pictures[1]] }])))
  assert.throws(() => makePhotos([imageNode('javascript:alert(1)'), pictures[1]], opts))
})

test('proof fixes keep formatting across text runs and protect links, code, emails, tokens and URLs', () => {
  const immutables = [
    { ...text('保留链接,不动'), marks: [{ type: 'link', attrs: { href: 'https://example.net' } }] },
    text(' '),
    { ...text('代码,保留'), marks: [{ type: 'code' }] },
  ]
  const a = example([
    {
      type: 'paragraph',
      content: [text('中Ａ', true), text('Ｂ  '), text('，', true), text('你好吗? '), ...immutables],
    },
    para('https://example.com/?a=1&b=2 user@example.net 3.14 10:30 {{保留}}'),
    { type: 'codeBlock', content: [text('源代码,保留  。')] },
    quoteNode('应该 ，检查一下。'),
  ])
  const original = structuredClone(a)
  const { issues } = scanArticle(a, parseRules('保留 => 丢失\nuser => other\n应该 => 需要'))
  const result = applyFixes(a, issues, new Set(issues.map((s) => s.id)))
  assert.deepEqual(a, original)
  assert.equal(result.body.content![0].content![0].text, '中A')
  assert.equal(result.body.content![0].content![0].marks![0].type, 'bold')
  assert.deepEqual(result.body.content![0].content!.slice(-3), immutables)
  assert.equal(nodeText(result.body.content![0]), '中AB，你好吗？ 保留链接,不动 代码,保留')
  assert.deepEqual(result.body.content![1], a.body.content![1])
  assert.deepEqual(result.body.content![2], a.body.content![2])
  assert.equal(nodeText(result.body.content![3]), '需要，检查一下。')
  assert.ok(issues.some((i) => i.rule === 'placeholder'))
})
test('dates, promotional wording and possible duplicates are warnings, only chosen spacing is changed', () => {
  const a = {
    ...example([
      para('发布于 2026 年 12 月 26 日（周五）'),
      para('本月 2026-02-29'),
      para('号称全网第一 。'),
      para('号称全网第一 。'),
      para(''),
      para(''),
      para(''),
      para('中AI文'),
    ]),
    title: '你好,编辑',
    digest: '今天 。',
  }
  const { issues } = scanArticle(a)
  assert.equal(issues.filter((i) => i.rule === 'date').length, 2)
  assert.equal(issues.filter((i) => i.rule === 'date')[0].message.includes('周六'), true)
  assert.equal(issues.filter((i) => i.rule === 'duplicate').length, 1)
  assert.ok(
    issues.filter((i) => ['date', 'claim', 'duplicate'].includes(i.rule)).every((i) => i.to === undefined),
  )
  const safe = applyFixes(a, issues, new Set(issues.filter((i) => i.recommended).map((i) => i.id)))
  assert.equal(safe.title, a.title)
  assert.equal(safe.digest, '今天。')
  assert.match(nodeText(safe.body), /号称全网第一。\n号称全网第一。\n\n中AI文/)
  const all = applyFixes(a, issues, new Set(issues.map((i) => i.id)))
  assert.equal(all.title, '你好，编辑')
  assert.match(nodeText(all.body), /中 AI 文/)
  assert.equal(
    scanArticle(example([para('2024年2月29日星期四')])).issues.filter((i) => i.rule === 'date').length,
    0,
  )
})
test('literal dictionary changes do not recurse or cross style boundaries, malformed and duplicate rules fail', () => {
  assert.throws(() => parseRules('文字 =>'))
  assert.throws(() => parseRules('纸鹤\n纸鹤'))
  const a = example([
    para('试用甲方发布'),
    { type: 'paragraph', content: [text('试用甲'), text('方发布', true)] },
  ])
  const { issues } = scanArticle(a, parseRules('甲方 => 乙方\n乙方 => 丙方'))
  assert.equal(issues[1].to, undefined)
  assert.equal(
    nodeText(applyFixes(a, issues, new Set(issues.map((i) => i.id))).body),
    '试用乙方发布\n试用甲方发布',
  )
})

import { createLayer, readCover, styleCover, personalize, designFile, coverCredits } from '../src/lib/cover'
import { suggestDispatch, parseSuggestions } from '../src/lib/dispatch'
test('cover recipes bind text on reuse, preserve fixed layers, and reject external or executable sources', () => {
  const article = demo()
  const recipe = {
    ...styleCover(article, 'journal'),
    choice: '235',
    bg: '/art/hill.jpg',
    credits: [credited],
    focusX: 35,
    focusY: 40,
  }
  recipe.layers.push(createLayer('text', '不变的标签'))
  const restored = readCover(designFile('周报', recipe))
  assert.equal(restored.design.layers.length, recipe.layers.length)
  assert.equal(coverCredits(restored.design)[0].id, credited.id)
  const other = personalize(restored.design, { ...article, title: '换一组', author: '编辑部' })
  assert.equal(other.layers.find((l) => l.bind === 'title')?.value, '换一组')
  assert.equal(other.layers.at(-1)?.value, '不变的标签')
  assert.throws(() => readCover(designFile('unsafe', { ...recipe, bg: 'https://cdn.example.org/test.jpg' })))
  assert.throws(() =>
    readCover(designFile('unsafe', { ...recipe, layers: [createLayer('photo', 'javascript:bad')] })),
  )
  assert.throws(() =>
    readCover(designFile('many', { ...recipe, layers: Array(81).fill(createLayer('box', '')) })),
  )
})
test('sharing candidates respect the article, skip boilerplate and refuse unsupported numbers or markup from models', () => {
  const a = demo()
  const extra = { ...para('不应引用的栏目广告'), attrs: { pcBand: 'header:1:known' } }
  const value = suggestDispatch({ ...a, body: bodyOf([extra, ...a.body.content!]) })
  assert.equal(value.titles.length, 3)
  assert.ok(new Set(value.titles.map((t) => t.label)).size >= 2)
  assert.ok(value.digests.every((d) => !d.value.includes('栏目广告') && d.value.length <= 120))
  assert.throws(() =>
    parseSuggestions(
      { titles: ['<script>bad</script>', '增长98%'], digests: ['点击 https://bad.example'] },
      nodeText(a.body),
    ),
  )
  const parsed = parseSuggestions(
    { titles: ['一条山路', '一条山路'], digests: ['沿着小路出发。'] },
    nodeText(a.body),
  )
  assert.equal(parsed.titles.length, 1)
  assert.equal(parsed.digests[0].value, '沿着小路出发。')
})

test('model candidates must not invent a smaller number by taking a substring', () => {
  assert.throws(() =>
    parseSuggestions({ titles: ['节省8元', '节省８元', '有0.5%增长', '下降5%'] }, '节省18元，有10.5%增长'),
  )
  assert.equal(parseSuggestions({ titles: ['可节省１８元'] }, '节省18元').titles[0].value, '可节省１８元')
})

import { differences, restoreChanges } from '../src/lib/changes'
import { readFeedback, locateNote, reviewSnapshot } from '../src/lib/review'

test('version differences preserve adjacent insert order, managed edges and image provenance', () => {
  const earlier = {
    ...example([
      { ...para('栏目'), attrs: { pcBand: 'header:2:ok' } },
      { ...para('刊首语'), attrs: { pcBand: 'header:2:ok' } },
      para('删除了这一段'),
      para('仍在，格式变了'),
      para('新的观点'),
      para('重复'),
      para('重复'),
    ]),
    title: '原标题',
    cover: '/art/hill.jpg',
    coverCredits: [credited],
  }
  const current = {
    ...example([titleNode('仍在，格式变了'), para('现在的观点'), para('重复'), para('重复')]),
    title: '新标题',
    cover: '/art/sea.jpg',
  }
  assert.deepEqual(differences(demo(), round(demo())), [])
  const delta = differences(earlier, current)
  assert.equal(delta.find((d) => d.label === '固定开头')?.old.length, 2)
  const one = restoreChanges(
    earlier,
    current,
    delta,
    new Set([delta.findIndex((d) => d.label === '已删内容')]),
  )
  assert.equal(nodeText(one.body.content![0]), '删除了这一段')
  assert.equal(delta.find((d) => d.label === '固定开头')?.old.filter((n) => n.attrs?.pcBand).length, 2)
  const pick = (key: string) => delta.findIndex((d) => d.field === key)
  assert.equal(restoreChanges(earlier, current, delta, new Set()), current)
  const two = restoreChanges(earlier, current, delta, new Set([pick('title'), pick('cover')]))
  assert.deepEqual(two.body, current.body)
  assert.equal(two.title, earlier.title)
  assert.deepEqual(two.coverCredits, [credited])
  const all = restoreChanges(earlier, current, delta, new Set(delta.keys()))
  assert.deepEqual(all, earlier)
  assert.equal(current.title, '新标题')
  const layout = differences(current, {
    ...current,
    settings: { ...current.settings, indent: !current.settings.indent },
  })
  assert.match(layout[0].after, /首行缩进 开/)
})
test('recovering all edits round trips repeated, reordered and reformatted paragraphs at both size limits', () => {
  let state = 11
  const rand = (max: number) => (state = (state * 48271) % 2147483647) % max
  const generate = () =>
    example(
      Array.from({ length: 1 + rand(22) }, () => {
        const value = '文章' + rand(4)
        return rand(5) ? para(value) : titleNode(value)
      }),
    )
  for (let t = 0; t < 150; t++) {
    const old = generate(),
      now = generate()
    const changes = differences(old, now)
    assert.deepEqual(restoreChanges(old, now, changes, new Set(changes.keys())), old)
  }
  const long = (s: string) => example(Array.from({ length: 4200 }, (_, i) => para(s + i)))
  const a = long('旧'),
    b = long('新')
  const changes = differences(a, b)
  assert.equal(changes.length, 1)
  assert.deepEqual(restoreChanges(a, b, changes, new Set([0])), a)
  const src = 'data:image/jpeg;base64,' + 'A'.repeat(300)
  const same = (s: string) => example([imageNode(s)])
  assert.equal(differences(same(src), same(src)).length, 0)
  assert.equal(differences(same(src), same(src + 'AA==')).length, 1)
})
test('reader snapshots and note imports hide unrelated fields and only jump to unique current rows', () => {
  const sample = { ...demo(), digest: '私下讨论', cover: 'private-cover' }
  const snap = reviewSnapshot(sample)
  assert.doesNotMatch(JSON.stringify(snap), /私下讨论|private-cover/)
  assert.throws(() => reviewSnapshot(example([imageNode('https://example.org/test.jpg')])), /外链/)
  const note = { row: 2, label: '一段文字', comment: '请补充来源' }
  const reply = { format: 'papercrane-feedback', version: 1, title: '早报', name: '小林', notes: [note] }
  assert.deepEqual(readFeedback(reply).notes, [note])
  assert.throws(() => readFeedback({ ...reply, notes: [{ ...note, row: 5000 }] }), /编号无效/)
  assert.throws(() => readFeedback({ ...reply, notes: [{ ...note, comment: '长'.repeat(501) }] }), /过长/)
  assert.throws(() => readFeedback({ ...reply, notes: Array(41).fill(note) }), /40/)
  assert.equal(locateNote(['一段文字', '别的'], note), 0)
  assert.equal(locateNote(['一段文字', '一段文字'], note), undefined)
  assert.equal(locateNote(['相似', '别的', '新文本'], note), undefined)
  assert.equal(locateNote([], { ...note, row: -1 }), -1)
})

import { headlineLines } from '../src/lib/headline'
test('cover line balancing keeps Chinese punctuation, emoji, Latin words and explicit breaks together', () => {
  const size = (v: string) =>
    Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(v)).length
  const title = '城南端午，跟着鼓点去看一场龙舟赛'
  const result = headlineLines(title, 12, size)
  assert.equal(result.join(''), title)
  assert.equal(result.length, 2)
  assert.ok(result.every((line) => line.length >= 5 && line.length <= 12))
  const s = '一二三四五六，七八九十。'
  assert.ok(headlineLines(s, 6, size).every((s) => !s.match(/^[，。]/)))
  assert.deepEqual(headlineLines('来信\n\n下期见', 5, size), ['来信', '', '下期见'])
  assert.ok(headlineLines('今天体验Studio编辑器', 9, size).some((s) => s.includes('Studio')))
  assert.ok(headlineLines('妈妈和👨‍👩‍👦在一起', 3, size).some((s) => s.includes('👨‍👩‍👦')))
})

test('parallel section typography, nested counts and administrative labels remain distinct', () => {
  const roles = (lines: string[]) => {
    const a = example(lines.map((s) => para(s)))
    const p = localPlan(a)
    assert.equal(nodeText(applyPlan(a, p, standard).article.body), nodeText(a.body))
    return p.blocks.map((b) => b.role)
  }
  const body = '沿着小河向前走，就到了村口。'
  assert.deepEqual(roles(['清晨｜峡谷里的回声', body, '傍晚 | 奔向灯火', body]), [
    'heading',
    'body',
    'heading',
    'body',
  ])
  assert.deepEqual(roles(['本周的两个问题', '1. 整理采访笔记', body, '2. 核查纸质底稿', body]), [
    'heading',
    'subheading',
    'body',
    'subheading',
    'body',
  ])
  assert.deepEqual(roles(['撰文｜小鱼', body, '编辑｜小刘', body, '55 元', body]), Array(6).fill('body'))
  assert.deepEqual(roles(['哪些场馆开放', body, '入场时段', '15:45 调整座位']), [
    'heading',
    'body',
    'heading',
    'body',
  ])
  assert.deepEqual(roles(['本季度的两项指标', '３６ 台新设备', '1,000 人参观', '一段难忘的经历', body]), [
    'heading',
    'body',
    'body',
    'heading',
    'body',
  ])
  assert.deepEqual(roles(['本周的两组数据', '20 位居民', '6 个社区', '4 家机构']), Array(4).fill('body'))
  assert.deepEqual(roles(['签到时间有变', '本周六上午 08:15 在南门办理签到。']), ['heading', 'body'])
  assert.deepEqual(roles(['分别之际', '等一下']), ['body', 'body'])
  assert.deepEqual(roles([body, '重逢之后', '沿河的柳树已经长高了，路边的小店也开门了。']), [
    'body',
    'heading',
    'body',
  ])
  const fixed = example([
    { ...para('清晨｜早安'), attrs: { pcBand: 'fixed' } },
    para(body),
    para('摄影｜小王'),
    para(body),
  ])
  assert.equal(
    localPlan(fixed).blocks.some((b) => b.index === 0),
    false,
  )
})
