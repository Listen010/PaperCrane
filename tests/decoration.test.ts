import test from 'node:test'
import assert from 'node:assert/strict'
import { getSchema } from '@tiptap/core'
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
  type Article,
  type Node,
} from '../src/content/article'
import {
  bodyCards,
  byTheme,
  cleanSettings,
  defaults,
  frames,
  rules,
  themes,
  titleCards,
  type Layout,
} from '../src/content/themes'
import { extensions } from '../src/lib/editor'
import {
  bodyStyle,
  blockSummary,
  flowFor,
  frameOf,
  inSuite,
  titlePaint,
  transitionMarkup,
} from '../src/lib/decoration'
import { applyEdition, captureEdition, readEdition } from '../src/lib/editions'
import { applyPlan, localPlan, standard } from '../src/lib/auto'
import { cleanTree } from '../src/lib/import'
import { makePhotos, photoOptions, splitPhotos } from '../src/lib/photos'
import { htmlDocument, plain, render } from '../src/lib/render'
import { nodeStyle, titleCss } from '../src/lib/styles'

const schema = getSchema(extensions())
test('light accents retain readable title text, and a local badge works on an unnumbered template', () => {
  for (const c of ['#ffffff', '#ffff00', '#aaffef', '#ec823b']) {
    assert.notEqual(titlePaint('tab', c, false).color, c)
    assert.equal(titlePaint('band', c).color, '#111820')
  }
  assert.equal(titlePaint('band', '#132030').color, '#ffffff')
  const settings = byTheme('ink').settings
  assert.equal(settings.numbering, 'none')
  assert.equal(nodeStyle(titleNode('章节', 2, 'badge'), settings).before?.text, '01')
  assert.equal(nodeStyle(titleNode('第一章 原标题', 2, 'badge'), settings).before, undefined)
  assert.match(transitionMarkup(defaults, 'below', titleNode('居中', 2, 'bracket')), /margin:0 auto 13px/)
  assert.match(transitionMarkup(settings, 'below', titleNode('小标题', 3)), /margin:0 0 13px/)
})
const positions = (nodes: Node[], settings = defaults) => flowFor(nodes.map(blockSummary), settings)
const photo = imageNode('/art/sea.jpg', '海边', 74)
const a: Article = {
  ...blank(),
  title: '日常笔记',
  body: bodyOf([
    para('序言'),
    titleNode('第一章'),
    para('春天'),
    para('夏天'),
    photo,
    titleNode('第二章'),
    para('秋天'),
  ]),
}

test('16 suites change the treatment of the same text and image independently of the accent', () => {
  const combinations = new Set<string>()
  const titles = new Set<string>(),
    chapters = new Set<string>(),
    cards = new Set<string>(),
    photos = new Set<string>()
  for (const { settings } of themes) {
    const fixed = { ...settings, accent: defaults.accent }
    combinations.add(
      [fixed.titleCard, fixed.chapterCard, fixed.bodyCard, fixed.imageFrame, fixed.rule].join('/'),
    )
    titles.add(titleCss(fixed))
    chapters.add(nodeStyle(titleNode('小节'), fixed).css)
    assert.equal(bodyStyle(para('普通文本'), fixed), 'none')
    cards.add(bodyStyle(para('结论：值得关注'), fixed, { feature: 'summary' }))
    photos.add(nodeStyle(photo, fixed).css)
    const legacy = cleanSettings({ theme: settings.theme })
    for (const key of ['titleCard', 'chapterCard', 'imageFrame', 'bodyCard', 'transition'] as const)
      assert.equal(legacy[key], settings[key])
    const b = { ...a, settings }
    assert.equal(plain(b, true), plain(a, true))
    const html = render(b, { header: true })
    assert.match(html, /<h1 style="[^"]*background-color:/)
    assert.match(html, /<h2 style="[^"]*font-weight:700;/)
    assert.match(html, /<img [^>]*width:74%;[^>]*border:/)
    assert.doesNotMatch(html, /undefined|NaN|data-position|data-transition|ProseMirror/)
  }
  assert.equal(combinations.size, 16)
  assert.equal(titles.size, 16)
  assert.ok(chapters.size >= 14 && cards.size >= 8 && photos.size >= 8)
})

test('card joins omit only inner edges and do not group captions, empty lines or independent overrides', () => {
  const rows = [
    para('首段'),
    para('次段'),
    para('末段'),
    para('图片说明', 'caption'),
    para('单段'),
    para(''),
    para('空白后'),
  ]
  const full = { ...defaults, bodyMode: 'all' as const }
  const state = positions(rows, full)
  assert.deepEqual(
    state.map((r) => [r.previous, r.next]),
    [[false, true], [true, true], [true, false], ...[0, 1, 2, 3].map(() => [false, false])],
  )
  const css = rows.map((node, i) => nodeStyle(node, full, { flow: state[i] }).css)
  assert.match(css[0], /border-bottom-width:0/)
  assert.doesNotMatch(css[0], /border-top-width:0/)
  assert.match(css[1], /border-top-width:0/)
  assert.match(css[1], /border-bottom-width:0/)
  assert.doesNotMatch(css[2], /border-bottom-width:0/)
  assert.doesNotMatch(css[3], /border:/)
  assert.doesNotMatch(nodeStyle(rows[0], defaults, { depth: 1, inside: 'tableCell' }).css, /border:/)
  rows[1].attrs = { card: 'outline' }
  assert.equal(positions(rows, full)[1].previous, false)
  rows[1].attrs = { card: 'none' }
  assert.doesNotMatch(nodeStyle(rows[1], full).css, /border:/)
})

test('automatic ornaments bridge levels and body without duplicating manual rules or moving review anchors', () => {
  const rows = [
    para('序言'),
    titleNode('章节'),
    titleNode('小标题', 3),
    para('正文'),
    divider('knot'),
    titleNode('下一章'),
    divider('hair'),
    para('落款'),
  ]
  const flow = positions(rows)
  assert.deepEqual(
    flow.flatMap((v, i) => (v.above ? [i] : [])),
    [1],
  )
  assert.deepEqual(
    flow.flatMap((v, i) => (v.below ? [i] : [])),
    [1, 2],
  )
  assert.ok(positions(rows, { ...defaults, transition: 'none' }).every((v) => !v.above && !v.below))
  assert.ok(positions(rows, { ...defaults, transition: 'chapters' }).every((v) => !v.below))
  assert.ok(positions(rows, { ...defaults, transition: 'titles' }).every((v) => !v.above))
  const article = { ...a, body: bodyOf(rows) }
  const snapshot = JSON.stringify(article)
  const output = render(article, { header: true, review: true })
  assert.equal((output.match(/data-annotation=/g) ?? []).length, rows.length)
  assert.equal(render(article, { header: true, review: true }), output)
  assert.equal(JSON.stringify(article), snapshot)
  const editable = render(article, { editable: new Map([[rows[2], 42]]) })
  assert.equal((editable.match(/data-pc-row=/g) ?? []).length, 1)
  assert.match(editable, /data-pc-row="42"/)
  assert.doesNotMatch(render(article), /data-pc-|data-annotation/)
  assert.equal(plain(article), nodeText(article.body))
  assert.ok(!render(article).includes('日常笔记'))
  assert.ok(htmlDocument(article, new Map()).includes('日常笔记'))
  for (const kind of ['above', 'below', 'title'] as const)
    assert.equal(transitionMarkup(defaults, kind).replace(/<[^>]+>/g, ''), '')
})

test('legacy, manual and malicious decoration values are constrained across import, editions and copy', () => {
  const payload = 'red;background:url(javascript:alert(1))'
  const settings = cleanSettings(
    Object.fromEntries(
      ['titleCard', 'chapterCard', 'imageFrame', 'bodyCard', 'rule', 'transition'].map((k) => [k, payload]),
    ) as Partial<Layout>,
  )
  assert.deepEqual(settings, defaults)
  const nodes = [
    { ...titleNode('章'), attrs: { card: payload, level: 2 } },
    { ...para('正文'), attrs: { card: 'constructor' } },
    { ...photo, attrs: { ...photo.attrs, frame: '__proto__' } },
  ]
  const clean = cleanTree(schema, bodyOf(nodes))
  assert.ok(clean.content?.every((n) => n.attrs?.card == null && n.attrs?.frame == null))
  const edition = readEdition(schema, {
    styles: { heading: { card: payload }, photo: { frame: 'toString' }, body: { card: 'constructor' } },
  })
  assert.deepEqual(edition?.styles, { heading: {}, body: {}, photo: {} })
  const html = render({ ...a, settings, body: bodyOf(nodes) }, { header: true })
  assert.doesNotMatch(html, /javascript|background:url|undefined|__proto__|constructor/)
})

test('local decorations round trip through an editable document and a captured edition; suite replacement preserves content', () => {
  const h = titleNode('第一章', 2, 'flag')
  h.attrs = { ...h.attrs, card: 'poster', paper: '#aa6644' }
  const p = { ...para(''), attrs: { card: 'letter', pad: 12 }, content: [text('原文', true)] }
  const img = { ...photo, attrs: { ...photo.attrs, frame: 'film', corner: 5, focusX: 17 } }
  const nodes = [h, p, img, divider('knot'), quoteNode('引用', 'bold'), divider('end')]
  const body = cleanTree(schema, bodyOf(nodes))
  const edition = readEdition(schema, captureEdition(nodes, 0, 0))!
  assert.equal(edition.styles.heading?.card, 'poster')
  assert.equal(edition.styles.body?.card, 'letter')
  assert.equal(edition.styles.photo?.frame, 'film')
  const applied = applyEdition({ ...a, body }, byTheme('tower').settings).article
  assert.equal(nodeText(applied.body), nodeText(body))
  assert.equal(applied.body.content?.[1].content?.[0].marks?.[0].type, 'bold')
  assert.equal(applied.body.content?.[0].attrs?.level, 2)
  assert.equal(applied.body.content?.[2].attrs?.percent, 74)
  assert.equal(applied.body.content?.[2].attrs?.focusX, 17)
  assert.equal(applied.body.content?.[5].attrs?.variant, 'end')
  assert.ok(applied.body.content?.every((n) => !n.attrs?.card && !n.attrs?.frame))
  assert.deepEqual(
    applyEdition({ ...a, body }, defaults, undefined, { keepLocal: true }).article.body.content,
    body.content,
  )
  const old = JSON.stringify(body)
  const result = applyPlan({ ...a, body }, localPlan({ ...a, body }), standard, byTheme('tower').settings)
  assert.equal(result.article.body.content?.[2].attrs?.frame, undefined)
  assert.equal(JSON.stringify(body), old)
  const pasted = applyEdition(
    { ...a, body: bodyOf([titleNode('新标题'), para('新段'), photo]) },
    defaults,
    edition,
  )
  assert.equal(pasted.article.body.content?.[0].attrs?.card, 'poster')
  assert.equal(pasted.article.body.content?.[1].attrs?.card, 'letter')
  assert.equal(pasted.article.body.content?.[2].attrs?.frame, 'film')
})

test('photo sets follow a selected frame through crop and expansion, split and full style changes', () => {
  const pictures = [photo, imageNode('/art/hill.jpg', '山野')]
  const group = makePhotos(pictures, photoOptions({ frame: 'film', layout: 'swipe' }))
  const input = cleanTree(schema, bodyOf([group]))
  const local = render({ ...a, body: input }, { expandSwipe: true })
  assert.equal((local.match(/background-color:#252933/g) ?? []).length, 2)
  assert.doesNotMatch(local, /scroll-snap/)
  assert.equal(splitPhotos(group)[0].attrs?.frame, 'film')
  assert.equal(frameOf(inSuite(group), defaults), defaults.imageFrame)
  const normal = render({ ...a, body: bodyOf([inSuite(group)]) })
  assert.ok(normal.includes('scroll-snap'))
  assert.doesNotMatch(normal, /#252933/)
})

test('all card and frame choices render as distinct inline styles and opt-out remains unframed', () => {
  const unique = (values: object, paint: (key: string) => string) =>
    assert.equal(new Set(Object.keys(values).map(paint)).size, Object.keys(values).length)
  unique(titleCards, (card) => nodeStyle({ ...titleNode('小节'), attrs: { level: 2, card } }, defaults).css)
  unique(bodyCards, (card) => nodeStyle({ ...para('段落'), attrs: { card } }, defaults).css)
  unique(frames, (frame) => nodeStyle({ ...photo, attrs: { ...photo.attrs, frame } }, defaults).css)
  unique(rules, (variant) => render({ ...blank(), body: bodyOf([divider(variant)]) }))
  const clean = render(
    {
      ...demo(),
      settings: {
        ...defaults,
        bodyCard: 'none',
        titleCard: 'none',
        chapterCard: 'none',
        imageFrame: 'none',
        transition: 'none',
      },
    },
    { header: true },
  )
  assert.doesNotMatch(clean, /<(?:img|p|h[12]) [^>]*(?:box-sizing:border-box|background-color:)[^>]*>/)
})

test('eight two-paragraph chapters fit the draft HTML check in every built-in suite', () => {
  const body = bodyOf(
    Array.from({ length: 8 }, (_, i) => [
      titleNode('标题' + i),
      para('正文内容'.repeat(28)),
      para('下一个段落。'.repeat(16)),
    ]).flat(),
  )
  for (const { name, settings } of themes) {
    const html = render({ ...a, body, settings })
    assert.ok(Array.from(html).length < 20000, name + ' ' + html.length)
  }
})
