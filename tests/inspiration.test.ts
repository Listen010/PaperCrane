import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atChina, calendar, dailyMoment, shiftDate } from '../src/inspiration/calendar'
import { asIdea, compose, matchIdea, layoutFor } from '../src/inspiration/compose'
import {
  cleanAsset,
  collections,
  categories,
  sourceAgent,
  assetKey,
  parseAssets,
  collectionUrl,
  imageOf,
  pageOf,
  readLimited,
  readPhoto,
  validAsset,
} from '../src/inspiration/sources'
import {
  parseWiki,
  parseTech,
  parseSearch,
  readSearch,
  readTrends,
  recent,
  sourceOf,
  googleRSS,
} from '../src/inspiration/trends'
import { creditFile, creditsFor } from '../src/inspiration/credits'
import { blank, fromDocument, imageNode, nodeText, toDocument } from '../src/content/article'
import { themes } from '../src/content/themes'
import { render } from '../src/lib/render'
import { fieldNames, fillFields } from '../src/lib/fields'
import gallery from '../src/inspiration/selection.json'
const now = Date.parse('2026-12-26T10:00:00Z')
const today = atChina(now)
const asDate = (start: string, name: string) => calendar(start, 390).find((a) => a.name === name)?.when

test('Chinese local midnight, year boundaries and lunar holidays match the HKO calendar', () => {
  assert.equal(atChina(Date.parse('2026-12-31T15:59:59Z')), '2026-12-31')
  assert.equal(atChina(Date.parse('2026-12-31T16:00:00Z')), '2027-01-01')
  assert.equal(shiftDate('2028-02-28', 1), '2028-02-29')
  assert.equal(new Set(Array.from({ length: 7 }, (_, n) => dailyMoment(shiftDate(today, n)).name)).size, 7)
  const near = calendar('2026-12-26', 60)
  for (const [when, event] of [
    ['2026-12-31', '跨年夜'],
    ['2027-01-01', '元旦'],
    ['2027-01-05', '小寒'],
    ['2027-01-20', '大寒'],
    ['2027-02-05', '除夕'],
    ['2027-02-06', '春节'],
    ['2027-02-19', '雨水'],
    ['2027-02-20', '元宵节'],
  ])
    assert.ok(
      near.some((a) => a.name === event && a.when === when),
      event,
    )
  assert.equal(asDate('2026-01-01', '端午节'), '2026-06-19')
  assert.equal(asDate('2026-01-01', '中秋节'), '2026-09-25')
  assert.equal(asDate('2026-01-01', '母亲节'), '2026-05-10')
  assert.equal(asDate('2026-01-01', '父亲节'), '2026-06-21')
  assert.equal(asDate('2028-01-01', '小寒'), '2028-01-06')
  assert.equal(asDate('2025-01-01', '除夕'), '2025-01-28')
  for (const year of [2023, 2025, 2026, 2027, 2028, 2033]) {
    const list = calendar(year + '-01-01', year % 4 === 0 ? 366 : 365)
    assert.equal(new Set(list.filter((i) => i.tag === '节气').map((i) => i.name)).size, 24)
    for (const name of ['端午节', '春节', '七夕', '元宵节', '中秋节', '除夕'])
      assert.equal(list.filter((i) => i.name === name).length, 1, year + ' ' + name)
  }
})
test('every yearly template produces a local hero, useful structure, editable fields and distinct settings', () => {
  const dates = calendar('2027-01-01', 365)
  const titles = new Set()
  for (const i of [...dates, dailyMoment(today)]) {
    assert.ok(
      themes.some((t) => t.id === i.theme),
      i.name,
    )
    const a = compose(i, today)
    assert.deepEqual(compose(i, today), a)
    assert.ok(a.cover?.startsWith('/art/'))
    assert.ok(!a.title.includes('undefined') && !nodeText(a.body).includes('undefined'))
    assert.notDeepEqual(layoutFor(i, today, 0, 0), layoutFor(i, today, 0, 1))
    for (const form of [0, 1, 2]) {
      const finishes = [0, 1, 2].map((v) => {
        const s = layoutFor(i, today, form, v)
        return [s.titleCard, s.chapterCard, s.bodyCard, s.imageFrame, s.rule].join('/')
      })
      assert.equal(new Set(finishes).size, 3, i.name)
    }
    assert.equal(fieldNames(a).length, 0)
    if (i.tag === '节气') titles.add(a.title)
    for (const kind of [1, 2]) {
      const sample = compose(i, today, kind)
      assert.notEqual(sample.title, a.title)
      const fields = fieldNames(sample)
      assert.ok(fields.length >= 4, i.name)
      const filled = fillFields(sample, new Map(fields.map((f) => [f, '<试写>'])))
      assert.equal(fieldNames(filled).length, 0)
      const html = render(filled, { header: true })
      assert.ok(!html.includes('<试写>') && !html.includes('undefined') && !html.includes('NaN'))
      if (kind === 1 || i.tag === '节日') assert.match(html, /<table/)
    }
  }
  assert.equal(titles.size, 24)
  assert.equal(matchIdea({ ...blank(), title: '小寒来信' }, dates, [], today)?.name, '小寒')
  assert.equal(matchIdea({ ...blank(), title: '2024年小寒来信' }, dates, [], today), undefined)
  assert.equal(matchIdea({ ...blank(), title: '普通稿件' }, dates, [], today), undefined)
})
test('all calendar prompts use individual copy and distinct opening lists throughout the seasons', () => {
  const all = [
    ...calendar('2027-01-01', 365),
    ...Array.from({ length: 365 }, (_, n) => dailyMoment(shiftDate('2027-01-01', n))),
  ]
  const themes = new Map(all.map((i) => [i.name, i]))
  const titles = new Set<string>(),
    intros = new Set<string>()
  for (const i of themes.values()) {
    const a = compose(i, today)
    assert.ok(!a.title.endsWith('给今天留一页'), i.name)
    titles.add(a.title)
    intros.add(nodeText(a.body.content!.find((n) => n.type === 'bulletList')!))
  }
  assert.ok(themes.size >= 73)
  assert.equal(titles.size, themes.size)
  assert.equal(intros.size, themes.size)
})
test('only a deliberately configured public page may identify a self-hosted deployment', () => {
  const base = sourceAgent()
  assert.ok(!base.includes('https:'))
  assert.ok(sourceAgent('https://example.org/team/project').includes('https://example.org/team/project'))
  for (const url of [
    'https://example.org/?token=123',
    'https://admin:pass@example.org',
    'file:///private',
    'https://example.org/\nX: bad',
  ])
    assert.equal(sourceAgent(url), base)
})
test('licensed snapshots are present, source-resolvable, bounded and independent of upstream URLs', () => {
  const notes = readFileSync('public/open/CREDITS.txt', 'utf-8')
  assert.deepEqual([...new Set(gallery.map((a) => a.key))].sort(), [...categories].sort())
  assert.equal(new Set(gallery.map((a) => a.provider + '-' + a.id)).size, gallery.length)
  for (const a of gallery) {
    assert.ok(validAsset(a))
    const bytes = readFileSync('public/open/' + assetKey(a) + '.jpg')
    assert.equal(bytes.readUInt16BE(0), 0xffd8)
    assert.ok(bytes.length > 1000 && bytes.length < 4 * 1024 * 1024)
    assert.ok(notes.includes(pageOf(a)) && notes.includes(imageOf(a)))
  }
  assert.equal(cleanAsset({ ...gallery[0], id: '../../image' }), undefined)
  assert.equal(cleanAsset({ ...gallery[0], license: 'cc-by-nc' }), undefined)
  assert.equal(cleanAsset({ ...gallery[0], key: 'constructor' }), undefined)
  assert.throws(() => collectionUrl('nature', 'snow'))
})
const photo = {
  id: 123,
  license_code: 'cc0',
  url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/123/square.jpeg',
  original_dimensions: { width: 1850, height: 1024 },
}
const observation = {
  user: { login: 'artist', email: 'private' },
  quality_grade: 'research',
  taxon: { name: 'Prunus mume', id: 357447 },
  location: 'private location',
  license_code: 'cc0',
  photos: [photo],
}
test('only explicit file-level CC0 is eligible, not observation licenses, hidden items or foreign hosts', () => {
  const select = (patch: object) =>
    parseAssets('nature', 'plum', { results: [{ ...observation, photos: [{ ...photo, ...patch }] }] }, now)
  const a = select({})[0]
  assert.equal(a.id, '123')
  assert.equal(imageOf(a), 'https://inaturalist-open-data.s3.amazonaws.com/photos/123/large.jpeg')
  assert.ok(!JSON.stringify(a).includes('private'))
  for (const patch of [
    { license_code: 'cc-by-nc' },
    { license_code: 'cc-by' },
    { license_code: undefined },
    { hidden: true },
    { flags: [{}] },
    { moderator_actions: [{}] },
    { id: 88 },
    { url: 'https://invalid.example/photos/123/square.jpeg' },
    { original_dimensions: undefined },
  ])
    assert.equal(select(patch).length, 0)
  const art = {
    accession_number: '1998.73',
    title: 'River and Hills',
    type: 'Painting',
    share_license_status: 'CC0',
    images: {
      web: {
        width: '1200',
        height: '810',
        url: 'https://openaccess-cdn.clevelandart.org/1998.73/1998.73_web.jpg',
      },
    },
  }
  const artworks = parseAssets(
    'museum',
    'river',
    {
      data: [
        art,
        art,
        { ...art, share_license_status: 'Copyright' },
        { ...art, images: { web: { ...art.images.web, url: 'https://example.net/not-authorized.jpg' } } },
      ],
    },
    now,
  )
  assert.equal(artworks.length, 1)
  assert.equal(artworks[0].id, '1998.73')
  for (const patch of [
    { share_license_status: 'Copyright' },
    { title: 'Illustration of an unrelated topic' },
    { share_license_status: undefined },
    { images: { web: { ...art.images.web, url: 'https://example.net/fail.jpg' } } },
  ]) {
    assert.equal(parseAssets('museum', 'river', { data: [{ ...art, ...patch }] }, now).length, 0)
  }
})
test('live nature topics require verified taxa, even when names overlap across kingdoms', () => {
  const ids = new Set<string>()
  for (const key of categories) {
    if (!collections[key][1]) continue
    const query = new URL(collectionUrl('nature', key)).searchParams
    const id = query.get('taxon_id')!
    assert.match(id, /^\d+$/)
    assert.equal(query.get('taxon_name'), null)
    assert.equal(query.get('photo_license'), 'cc0')
    ids.add(id)
  }
  assert.equal(ids.size, 25)
  const iris = (taxon: object) => parseAssets('nature', 'iris', { results: [{ ...observation, taxon }] }, now)
  assert.equal(iris({ name: 'Iris', id: 67695 }).length, 0)
  assert.equal(iris({ name: 'Iris', id: 47780 }).length, 1)
  assert.equal(iris({ name: 'Iris', id: 213, ancestor_ids: [10, 47780, 213] }).length, 1)
  assert.equal(iris({ name: 'Iris' }).length, 0)
  assert.equal(
    parseAssets(
      'nature',
      'rose',
      {
        results: [
          {
            ...observation,
            taxon: { name: 'Pheucticus ludovicianus', id: 10271, ancestor_ids: [1, 3, 10271] },
          },
        ],
      },
      now,
    ).length,
    0,
  )
})
test('bounded HTTP reads reject oversized or mislabeled content before editor storage', async () => {
  await assert.rejects(() => readLimited(new Response('abcdef'), 3))
  await assert.rejects(() => readLimited(new Response('abc', { headers: { 'Content-Length': '10000' } }), 3))
  await assert.rejects(() => readPhoto('https://example.com/img', async () => new Response('html')))
  await assert.rejects(() =>
    readPhoto(
      'https://example.com/img',
      async () => new Response('invalid', { headers: { 'content-type': 'image/jpeg' } }),
    ),
  )
})
test('CC0 provenance survives draft, cover, source export and never becomes HTML metadata', () => {
  const asset = cleanAsset(gallery[0])!
  const src = 'data:image/jpeg;base64,YWJj'
  const a = compose(calendar(today)[0], today, 0, 1, imageNode(src, '配图', 100, [asset]))
  const copy = fromDocument(toDocument(a))
  assert.deepEqual(creditsFor(copy, [src]), [asset])
  const source = creditFile(copy, new Map([[src, 'images/01.jpg']]))
  assert.ok(
    source.includes('封面') &&
      source.includes('images/01.jpg') &&
      source.includes('CC0') &&
      source.includes(pageOf(asset)),
  )
  assert.ok(!render(copy).includes(pageOf(asset)))
  assert.equal(creditFile(blank(), new Map()), '')
})
const stats = (date = '25') => ({
  items: [
    {
      project: 'zh.wikipedia',
      access: 'all-access',
      year: '2026',
      month: '12',
      day: date,
      articles: [
        '圣诞节',
        'Special:Search',
        '事故',
        '北京地铁',
        '模拟_(電影)',
        '{{脚本}}',
        '<script>',
        '自然博物馆',
      ].map((article, i) => ({ article, rank: i + 1, views: 460 - i })),
    },
  ],
})
test('dated trends only use source facts, skip unsafe topics, avoid old or future reports', async () => {
  const topics = parseWiki(stats(), '2026-12-25')
  assert.deepEqual(
    topics.map((t) => t.label),
    ['圣诞节', '北京地铁', '模拟', '自然博物馆'],
  )
  assert.deepEqual(
    topics.map((t) => asIdea(t, today).image),
    ['snow', 'town', undefined, 'porcelain'],
  )
  assert.throws(() => parseWiki(stats('23'), '2026-12-25'))
  assert.ok(!recent(topics[0], Date.parse('2026-12-29')))
  const urls: string[] = []
  const data = await readTrends('wiki', now, async (url) => {
    urls.push(url)
    if (url.endsWith('25')) throw Error('上游尚未发布')
    return stats('24')
  })
  assert.equal(data[0].date, '2026-12-24')
  assert.equal(urls.length, 2)
  let hits = 0
  await assert.rejects(() =>
    readTrends('wiki', now, async () => {
      hits++
      throw Error('上游网络未连接')
    }),
  )
  assert.equal(hits, 1)
  const valid = {
    title: 'An introduction to robotics',
    _tags: ['story', 'front_page'],
    created_at_i: now / 1000 - 50,
    objectID: '45934',
    points: 61,
  }
  const tech = parseTech(
    {
      hits: [
        valid,
        valid,
        { ...valid, title: 'Linux', created_at_i: 0 },
        { ...valid, title: 'GitHub', created_at_i: now / 1000 + 5 },
        { ...valid, title: 'Open source election' },
      ],
    },
    now,
  )
  assert.equal(tech.length, 1)
  assert.equal(tech[0].label, '机器人与自动化')
  assert.equal(sourceOf(tech[0]), 'https://news.ycombinator.com/item?id=45934')
  assert.ok(!recent(tech[0], now + 48 * 3600000))
  for (const t of [...topics, ...tech]) {
    const idea = asIdea(t, today)
    assert.ok(render(compose(idea, today)).includes(sourceOf(t)))
    assert.ok(fieldNames(compose(idea, today, 1)).length > 3)
    assert.ok(!JSON.stringify(idea).includes(valid.title))
  }
})
test('regional search only derives approved keywords and avoids RSS news text or images', async () => {
  const xml =
    '<rss><channel><link>' +
    googleRSS('HK') +
    '</link>' +
    ['artificial intelligence', '人物名字', '<script>', '非法输入', '提问' + 'a'.repeat(50)]
      .map(
        (query) =>
          '<item><title>' +
          query +
          '</title><pubDate>Sat, 26 Dec 2026 01:00:00 -0800</pubDate><ht:approx_traffic>1,000+</ht:approx_traffic><ht:news_item>must not repost</ht:news_item></item>',
      )
      .join('') +
    '</channel></rss>'
  const result = parseSearch(xml, 'HK', now)
  assert.equal(result.length, 1)
  assert.equal(result[0].score, 1000)
  assert.equal(result[0].label, '人工智能')
  assert.ok(!JSON.stringify(result).includes('must not repost'))
  assert.ok(!recent(result[0], now + 86400000))
  assert.equal(parseSearch(xml, 'HK', now + 86400000).length, 0)
  assert.deepEqual(
    await readSearch(now, async (url) => {
      if (url.endsWith('TW')) throw Error('offline')
      return xml
    }),
    result,
  )
  assert.match(render(compose(asIdea(result[0], today), today)), /Google 趋势 · 香港/)
})

test('early seasonal titles prefer their festival even outside the visible calendar, amounts and weather stay literal', () => {
  const resolve = (title: string) => matchIdea({ ...blank(), title }, [], [], '2026-12-26')?.name
  assert.equal(resolve('城南端午，和一条船再出发'), '端午节')
  assert.equal(resolve('过中秋，月照千家'), '中秋节')
  assert.equal(resolve('2025年端午回忆录'), undefined)
  assert.equal(resolve('本周新增5200人'), undefined)
  assert.equal(resolve('520元可以做什么？'), undefined)
  assert.equal(resolve('给城市雨水管网做体检'), undefined)
  assert.equal(resolve('雨水节气，该怎么养护花园'), '雨水')
})
