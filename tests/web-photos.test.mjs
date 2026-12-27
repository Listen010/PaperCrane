import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import jpeg from 'jpeg-js'
import png from 'pngjs'
import { createApp } from '../server/app.mjs'
import { openStorage } from '../server/storage.mjs'
import { createPhotoLibrary, photoStore } from '../server/photoLibrary.mjs'
import { createPhotoSources } from '../server/photoSources.mjs'
import { processPhoto, samePicture } from '../server/photoCodec.mjs'
import { bitmapDimensions } from '../server/pictureCache.mjs'
import { subjectFor } from '../src/inspiration/subjects.ts'
import { DatabaseSync } from 'node:sqlite'

const cc = 'https://creativecommons.org/publicdomain/zero/1.0/'
const by = 'https://creativecommons.org/licenses/by/4.0/'
const slug = 'abc123de45'
const wp = 'https://wordpress.org/photos/'
const smart = 'https://smart.servier.com/'
const page = wp + 'photo/' + slug + '/'
const original = 'https://pd.w.org/2026/01/' + slug + '0abcde.12345678.jpg'
const reduced = original.replace('.jpg', '-960x640.jpg')
const signal = () => AbortSignal.timeout(10000)
const digest = (v) => createHash('sha256').update(v).digest('hex')
function pixels(width = 960, height = 640) {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (x + y * width) * 4
      data[i] = Math.floor((200 * x) / width)
      data[i + 1] = Math.floor((255 * y) / height)
      data[i + 2] = 150
      data[i + 3] = 255
    }
  return { data, width, height }
}
const bitmap = jpeg.encode(pixels(), 92).data
const respond = (type, body) => new Response(body, { headers: { 'Content-Type': type } })
function wpPhoto(caption = 'A meeting room with a conference table') {
  return {
    type: 'photo',
    status: 'publish',
    slug,
    link: page,
    content: { rendered: '<p>' + caption + '</p>' },
    _embedded: {
      'wp:featuredmedia': [
        {
          source_url: original,
          media_details: {
            width: 1920,
            height: 1280,
            sizes: { large: { source_url: reduced, width: 960, height: 640 } },
          },
        },
      ],
    },
  }
}
const proof = (edits = {}) =>
  '<script type="application/ld+json">' +
  JSON.stringify({
    '@type': 'ImageObject',
    contentUrl: original,
    license: cc,
    acquireLicensePage: wp + 'license/',
    creditText: '林小秋',
    creator: { '@type': 'Person', name: '林小秋' },
    ...edits,
  }) +
  '</script>'
function wiki(fields = {}, body = {}) {
  const name = 'New_Stethoscope.jpg'
  const base = 'https://upload.wikimedia.org/wikipedia/commons/'
  const meta = {
    License: 'cc0',
    LicenseShortName: 'CC0',
    LicenseUrl: cc,
    AttributionRequired: 'false',
    Restrictions: '',
    Artist: '<span>Photographer</span>',
    Credit: 'Own work',
    ...fields,
  }
  return {
    ns: 6,
    pageid: 985674321,
    title: 'File:New Stethoscope.jpg',
    imageinfo: [
      {
        mime: 'image/jpeg',
        width: 1920,
        height: 1280,
        size: 452331,
        sha1: 'a'.repeat(40),
        url: base + 'a/ab/' + name,
        thumburl: base + 'thumb/a/ab/' + name + '/1280px-' + name,
        extmetadata: Object.fromEntries(Object.entries(meta).map(([key, value]) => [key, { value }])),
        ...body,
      },
    ],
  }
}
const attributed = {
  License: 'cc-by-4.0',
  LicenseShortName: 'CC BY 4.0',
  LicenseUrl: by,
  AttributionRequired: 'true',
}
function mock({
  photo = wpPhoto(),
  evidence = proof(),
  file = bitmap,
  commons = [],
  mime = 'image/jpeg',
} = {}) {
  const calls = []
  const request = async (url, options) => {
    calls.push({ url, options })
    if (url.startsWith(wp + 'wp-json/')) return Response.json(photo ? [photo] : [])
    if (url === page) return respond('text/html', evidence)
    if (
      url === reduced ||
      url.startsWith('https://upload.wikimedia.org/') ||
      url.startsWith('https://thumb.wikimedia.org/')
    )
      return respond(mime, file)
    if (url.startsWith('https://commons.wikimedia.org/w/api.php?'))
      return Response.json({ query: { pages: commons } })
    return new Response(null, { status: 404 })
  }
  return { calls, request, sources: createPhotoSources({ request, interval: 0 }) }
}
async function server(t, source, env = {}, file = ':memory:') {
  const app = createApp({ path: file, env, photoRequest: source.request })
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  const base = 'http://127.0.0.1:' + app.address().port + '/api/'
  t.after(
    () =>
      new Promise((resolve) => {
        app.close(resolve)
        app.closeAllConnections()
      }),
  )
  const api = (path, method = 'GET', input, headers = {}) =>
    fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Papercrane': '1', ...headers },
      body: input ? JSON.stringify(input) : undefined,
    })
  const search = async (input) => (await api('photos/search', 'POST', input)).json()
  return { api, search }
}

test('a verified photo is fetched once, saved locally with a receipt, shared and restorable offline', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'papercrane-gallery-'))
  t.after(() => rmSync(root, { force: true, recursive: true }))
  const file = join(root, 'work.sqlite'),
    source = mock()
  const { api, search } = await server(t, source, {}, file)
  const first = await Promise.all([search({ topics: ['meeting'] }), search({ topics: ['meeting'] })])
  assert.deepEqual(first[0].results, first[1].results)
  assert.equal(first[0].results[0].status, 'saved')
  const listing = await (await api('photos')).json()
  assert.equal(listing.items.length, 1)
  const { id, maker, license } = listing.items[0]
  assert.equal(maker, '林小秋')
  assert.equal(license, 'CC0')
  const full = Buffer.from(await (await api('photos/' + id + '/full.jpg')).arrayBuffer())
  const thumb = Buffer.from(await (await api('photos/' + id + '/thumb.jpg')).arrayBuffer())
  assert.equal(digest(full), id)
  assert.equal(bitmapDimensions(thumb).width, 384)
  assert.equal(full.length + thumb.length, listing.bytes)
  assert.equal(full.includes(Buffer.from('Exif')), false)
  const receipt = await (await api('photos/' + id + '/proof.json')).json()
  assert.deepEqual(
    [receipt.page, receipt.licenseUrl, receipt.sha256, receipt.localSha256],
    [page, cc, digest(bitmap), id],
  )
  assert.equal(source.calls.length, 3)
  for (const { url, options } of source.calls) {
    assert.match(url, /^https:\/\/(?:pd\.w\.org|wordpress\.org)\//)
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.referrerPolicy, 'no-referrer')
  }
  assert.equal((await search({ topics: ['meeting'] })).results[0].status, 'reused')
  assert.equal(source.calls.length, 3)
  const db = openStorage(file)
  const src = 'data:image/jpeg;base64,' + full.toString('base64')
  const draft = {
    id: 'aa11bb22cc33dd44',
    rev: 0,
    title: '开会',
    author: '',
    date: '',
    settings: {},
    body: { type: 'doc', content: [{ type: 'image', attrs: { src, credits: listing.items } }] },
  }
  draft.rev = db.save(draft, '已配图').rev
  db.save({ ...draft, title: '周会' }, '修订')
  db.close()
  const offline = await server(t, mock(), { PAPERCRANE_OFFLINE: '1' }, file)
  assert.equal((await offline.api('photos/' + id + '/full.jpg')).status, 200)
  assert.equal((await offline.api('photos/' + id, 'DELETE')).status, 200)
  assert.equal((await api('photos/' + id + '/thumb.jpg')).status, 404)
  assert.equal((await search({ topics: ['meeting'], more: true })).count, 0)
  assert.equal(source.calls.filter((c) => c.url === reduced).length, 1)
  const check = openStorage(file)
  assert.equal(check.get(draft.id).body.content[0].attrs.src, src)
  assert.equal(
    check.version(draft.id, check.versions(draft.id)[0].id).body.content[0].attrs.credits[0].id,
    id,
  )
  check.close()
})

test('subject IDs are the only automatic search input; private text, URLs, extra fields and excess requests are rejected', async (t) => {
  const source = mock(),
    { api } = await server(t, source)
  for (const payload of [
    { topics: ['https://example.org/a.jpg'] },
    { topics: ['meeting'], title: '内部复盘，不得传出' },
    { topics: ['meeting'], provider: 'untrusted' },
    { topics: ['scope', 'scope'] },
    { topics: ['desk', 'meeting', 'office', 'class'] },
    { topics: ['__proto__'] },
    { topics: ['meeting'], mode: 'illustration' },
    { topics: ['scope'], mode: 'all' },
    { topics: ['meeting'], more: 1 },
  ])
    assert.equal((await api('photos/search', 'POST', payload)).status, 400)
  assert.equal(
    (await api('photos/search', 'POST', { topics: ['class'] }, { Origin: 'https://example.org' })).status,
    403,
  )
  assert.equal(source.calls.length, 0)
})

test('China-only, offline, opt-out and login all guard internet access and local assets', async (t) => {
  for (const env of [
    { PAPERCRANE_OFFLINE: '1' },
    { PAPERCRANE_CHINA_ONLY: '1' },
    { PAPERCRANE_WEB_PHOTOS: '0' },
    { PAPERCRANE_PASSWORD: 'not-a-real-password' },
  ]) {
    const source = mock(),
      { api } = await server(t, source, env)
    const status = await (await api('status')).json()
    assert.equal(status.webPhotos, false)
    assert.equal(
      (await api('photos/search', 'POST', { topics: ['meeting'] })).status,
      env.PAPERCRANE_PASSWORD ? 401 : 403,
    )
    for (const path of [
      'photos',
      'photos/' + '1'.repeat(64) + '/full.jpg',
      'photos/' + '1'.repeat(64) + '/proof.json',
    ])
      assert.equal((await api(path)).status, env.PAPERCRANE_PASSWORD ? 401 : path === 'photos' ? 200 : 404)
    assert.equal(source.calls.length, 0)
  }
})

test('WordPress requires a published work, a same-file permission record and an allowed CDN derivative before downloading', async () => {
  const topic = subjectFor('meeting')
  for (const edited of [
    { type: 'post' },
    { status: 'private' },
    { slug: 'unknown' },
    { link: 'https://example.org/' },
    { class_list: ['photo_category-people'] },
    { _embedded: {} },
    { _embedded: { 'wp:featuredmedia': [{ source_url: 'https://unexpected.example/a.jpg' }] } },
  ]) {
    const data = mock({ photo: { ...wpPhoto(), ...edited } })
    assert.equal((await data.sources.discover('wpLive', topic, signal())).length, 0)
    assert.equal(data.calls.length, 1)
  }
  for (const edited of [
    { license: by },
    { license: cc + '?not-cc0' },
    { contentUrl: original + '?x=1' },
    { acquireLicensePage: 'https://example.org' },
    { creator: {} },
    { creditText: 'Other author' },
  ]) {
    const data = mock({ evidence: proof(edited) })
    const candidates = await data.sources.discover('wpLive', topic, signal())
    assert.equal(await data.sources.download(candidates[0], signal()), undefined)
    assert.equal(data.calls.length, 2)
  }
  const bad = mock({ mime: 'text/html' })
  const [result] = await bad.sources.discover('wpLive', topic, signal())
  await assert.rejects(bad.sources.download(result, signal()))
})
test('a picture of an incidental prop, a different sense or a recognizable subject is skipped', async () => {
  for (const [key, text] of [
    ['robot', 'Warehouse aisle, robot archive in the distance.'],
    ['fruit', 'Fresh fruit grows on a tree.'],
    ['microscope', 'Optical alignment diagram for a microscope.'],
    ['microscope', 'Onion cells under the microscope.'],
    ['desk', 'Empty classroom with stacked desks.'],
    ['coffee', 'A growing plant with coffee beans on a farm.'],
    ['code', 'A printed QR code on a sign.'],
    ['board', 'Raindrops on the blackboard tree.'],
    ['robot', 'Robots welded on a rusty waste station'],
    ['parcel', 'Pizzas displayed in open cardboard boxes'],
    ['keyboard', 'A keyboard in a modern music studio.'],
    ['run', 'A small bird stands on a red running track.'],
    ['meeting', 'A group portrait of people in a meeting room'],
    ['scope', 'A stethoscope on a piggy bank.'],
    ['books', 'A dinosaur skeleton above the bookshelves.'],
    ['books', 'A bookshelf with empty shelves.'],
    ['keyboard', 'Pink eyeglasses on a smartphone next to a black keyboard.'],
    ['meds', 'A cluster of flowers spills over the edges.'],
    ['class', 'Entrance to the classroom.'],
    ['class', 'Fairfield Public School Classroom Year 5-6 classroom, May 2002 (room 4PW)'],
    ['class', 'Classroom during a group discussion.'],
    ['class', 'A pupil in an otherwise empty classroom.'],
    ['class', 'A student enters the empty classroom.'],
  ]) {
    const { sources } = mock({ photo: wpPhoto(text) })
    assert.deepEqual(await sources.discover('wpLive', subjectFor(key), signal()), [], key)
  }
})

test('Commons accepts a large image only through a resized URL for the original file', async () => {
  const large = { width: 5600, height: 4160, size: 9200000 }
  const cdn =
    wiki().imageinfo[0].thumburl.replace('upload.wikimedia.org', 'thumb.wikimedia.org') +
    '?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail'
  const source = mock({ commons: [wiki({}, { ...large, thumburl: cdn })] })
  const [chosen] = await source.sources.discover('commons', subjectFor('scope'), signal())
  assert.equal(chosen.bitmap, cdn)
  const check = await source.sources.download(chosen, signal())
  assert.equal(check.record.license, 'CC0')
  assert.equal(check.record.original, wiki().imageinfo[0].url)
  assert.deepEqual(check.bytes, bitmap)
  for (const override of [
    { url: wiki().imageinfo[0].url.replace('upload.', 'thumb.') },
    { thumburl: cdn.replace('/a/ab/', '/a/ae/') },
    { thumburl: cdn.replace('New_Stethoscope.jpg', 'Other_picture.jpg') },
    { thumburl: cdn.replace('1280px-New', '1280px-Other') },
    { thumburl: cdn.replace('thumb.wikimedia.org', 'thumb.wikimedia.org.other.example') },
    { thumburl: cdn + '&unrelated=yes' },
    { thumburl: cdn.replace('1280px-', '4096px-') },
  ]) {
    const sample = mock({ commons: [wiki({}, { ...large, thumburl: cdn, ...override })] })
    assert.deepEqual(await sample.sources.discover('commons', subjectFor('scope'), signal()), [])
    assert.equal(sample.calls.length, 1)
  }
})
test('Commons rejects misleading, restricted, unlicensed, non-original, redirected or unrelated files', async () => {
  const cases = [
    wiki({ License: 'cc-by-nc-4.0' }),
    wiki({ License: 'cc-by-sa-4.0' }),
    wiki({ License: 'pd' }),
    wiki({ LicenseUrl: by }),
    wiki({ Credit: 'By a third party' }),
    wiki({ Restrictions: 'trademark' }),
    wiki({ Attribution: 'custom text' }),
    wiki({ Artist: 'contact@example.org' }),
    wiki({ LicenseShortName: 'CC BY 4.0' }),
    wiki({ AttributionRequired: 'true' }),
    wiki({}, { url: 'https://other.example.org/f.jpg' }),
    wiki({}, { mime: 'image/svg+xml' }),
    { ...wiki(), pageid: 163317666 },
    { ...wiki(), pageid: 151279039 },
    { ...wiki(), title: 'File:Another.jpg' },
    wiki({ ...attributed, Restrictions: 'personality' }),
    wiki({ ...attributed, AttributionRequired: false }),
  ]
  const data = mock({ commons: cases })
  assert.deepEqual(await data.sources.discover('commons', subjectFor('scope'), signal()), [])
  const source = mock({ commons: [wiki({}, { thumburl: 'https://unexpected.example/img.jpg' })] })
  const [fallback] = await source.sources.discover('commons', subjectFor('scope'), signal())
  assert.match(fallback.bitmap, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/a\/ab\//)
  assert.equal(source.calls.length, 1)
  assert.equal(await source.sources.download(fallback, signal()), undefined)
  const revision = createHash('sha1').update(bitmap).digest('hex')
  const exact = mock({
    file: bitmap,
    commons: [
      wiki({}, { thumburl: wiki().imageinfo[0].url + '?utm_content=thumbnail_unscaled', sha1: revision }),
    ],
  })
  const [match] = await exact.sources.discover('commons', subjectFor('scope'), signal())
  assert.equal((await exact.sources.download(match, signal())).record.revision, revision)
})
test('CC0 has priority, CC BY needs opt-in and duplicate colors do not create another record', async (t) => {
  const hasCredit = mock({ photo: null, commons: [wiki(attributed)] })
  const db = openStorage(':memory:')
  t.after(() => db.close())
  const library = createPhotoLibrary(db.photos, { sources: hasCredit.sources })
  const search = (mode) => library.search({ topics: ['scope'], more: true, mode })
  assert.equal((await search('free')).results[0].status, 'empty')
  assert.ok(!hasCredit.calls.some((c) => c.url.startsWith('https://upload.')))
  assert.equal((await search('credit')).results[0].status, 'saved')
  const first = db.photos.list().items[0]
  assert.equal(first.license, 'CC-BY-4.0')
  assert.equal(db.photos.read(first.id, 'proof').creator, 'Photographer')
  const alternative = mock({ file: jpeg.encode(pixels(), 84).data })
  const another = createPhotoLibrary(db.photos, { sources: alternative.sources })
  assert.equal((await another.search({ topics: ['meeting'], more: true })).count, 1)
  const both = mock({ commons: [wiki(attributed)] })
  const db2 = openStorage(':memory:')
  t.after(() => db2.close())
  const fresh = createPhotoLibrary(db2.photos, { sources: both.sources })
  assert.equal((await fresh.search({ topics: ['meeting'], mode: 'credit' })).count, 1)
  assert.equal(db2.photos.list().items[0].license, 'CC0')
  assert.equal(both.calls.length, 3)
})

test('Servier drawings must have a canonical detail, downloadable matching image and explicit CC BY 4.0 permission', async (t) => {
  const src = smart + 'wp-content/uploads/2024/02/heart.png',
    link = smart + 'smart_image/heart/'
  let html =
    '<link rel="canonical" href="' +
    link +
    '"><meta property="og:image" content="' +
    src +
    '"><a href="' +
    src +
    '" download class="btn"></a>'
  let downloads = 0
  const sources = createPhotoSources({
    interval: 0,
    request: async (url) => {
      if (url.startsWith(smart + 'wp-json/'))
        return Response.json([{ title: 'Heart', type: 'post', subtype: 'smart_image', url: link }])
      if (url === link) return respond('text/html', html)
      if (url === src) {
        downloads++
        return respond('image/png', png.PNG.sync.write(pixels(510, 410)))
      }
      return new Response(null, { status: 404 })
    },
  })
  const db = openStorage(':memory:')
  t.after(() => db.close())
  const service = createPhotoLibrary(db.photos, { sources })
  const query = { topics: ['heart'], more: true, mode: 'illustration' }
  assert.equal((await service.search(query)).count, 0)
  assert.equal(downloads, 0)
  html += '<a href="' + by + '" rel="license noopener">CC BY 4.0</a>'
  assert.equal((await service.search(query)).count, 1)
  const entry = db.photos.list().items[0]
  assert.equal(entry.medium, 'art')
  assert.equal(entry.license, 'CC-BY-4.0')
  assert.equal(bitmapDimensions(Buffer.from(db.photos.read(entry.id, 'full'))).type, 'image/jpeg')
  assert.equal(downloads, 1)
})

test('image decode rejects corrupt, small and oversized inputs and compares near-duplicates', async () => {
  const valid = await processPhoto(bitmap)
  assert.equal(await processPhoto(Buffer.alloc(120)), undefined)
  assert.ok(!(await processPhoto(bitmap.subarray(0, 900))))
  const small = jpeg.encode(pixels(120, 90), 90).data
  assert.equal(await processPhoto(small), undefined)
  const huge = png.PNG.sync.write(pixels(360, 340))
  huge.writeUInt32BE(900000, 16)
  assert.equal(await processPhoto(huge, true), undefined)
  const compressed = await processPhoto(jpeg.encode(pixels(820, 560), 85).data)
  assert.ok(samePicture(valid.signature, compressed.signature))
  assert.ok(
    !samePicture(
      valid.signature,
      compressed.signature.map((i) => 255 - i),
    ),
  )
})
test('library size, provider cooldown and request limits keep network failure contained', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const limited = photoStore(db, (fn) => fn(), { maxBytes: 1000 })
  const { sources } = mock()
  const lib = createPhotoLibrary(limited, { sources })
  assert.equal((await lib.search({ topics: ['meeting'] })).results[0].status, 'full')
  assert.equal(limited.stats().count, 0)
  let calls = 0
  const busy = createPhotoSources({
    request: async () => {
      calls++
      return new Response('', { status: 429, headers: { 'Retry-After': '180' } })
    },
    interval: 0,
  })
  const throttled = createPhotoLibrary(limited, { sources: busy })
  for (let i = 0; i < 18; i++) {
    const result = await throttled.search({ topics: ['class'], more: true })
    assert.equal(result.results[0].status, 'unavailable')
  }
  assert.equal(calls, 2)
  await assert.rejects(throttled.search({ topics: ['class'] }), { status: 429 })
})

test('only an explicitly named custom scene can register an English search. It is forgotten when the last image is removed', async (t) => {
  const source = mock({ photo: wpPhoto('Fresh blueberries in a bowl.') })
  const { api, search } = await server(t, source)
  const manual = { mode: 'free', more: true }
  for (const input of [
    { topics: ['my-blueberries'] },
    { ...manual, custom: { label: '蓝莓', phrase: 'https://example.org' } },
    { ...manual, custom: { label: '蓝莓', phrase: 'blueberries', raw: 'other' } },
    { ...manual, custom: { label: '露营 13800000000', phrase: 'blueberries' } },
    { ...manual, topics: ['coffee'], custom: { label: '蓝莓', phrase: 'blueberries' } },
    { ...manual, mode: 'credit', custom: { label: '蓝莓', phrase: 'blueberries' } },
    { ...manual, more: false, custom: { label: '蓝莓', phrase: 'blueberries' } },
  ])
    assert.equal((await api('photos/search', 'POST', input)).status, 400)
  assert.equal(source.calls.length, 0)
  const result = await search({ ...manual, custom: { label: '蓝莓', phrase: 'Blueberries' } })
  assert.equal(result.count, 1)
  assert.equal(result.results[0].key, 'my-blueberries')
  assert.equal(new URL(source.calls[0].url).searchParams.get('search'), 'blueberries')
  assert.ok(!source.calls.some((row) => decodeURIComponent(row.url).includes('蓝莓')))
  assert.equal((await search({ topics: ['my-blueberries'] })).results[0].status, 'reused')
  assert.equal(source.calls.length, 3)
  await api('photos/' + result.results[0].ids[0], 'DELETE')
  assert.equal((await api('photos/search', 'POST', { topics: ['my-blueberries'] })).status, 400)
})

test('multi-topic search respects the workspace ceiling and joins a running lookup even at capacity', async (t) => {
  const db = openStorage(':memory:')
  t.after(() => db.close())
  const wait = Promise.withResolvers()
  const topics = new Set()
  const library = createPhotoLibrary(db.photos, {
    sources: {
      async discover(provider, topic) {
        topics.add(topic.key)
        await wait.promise
        return []
      },
    },
  })
  const first = library.search({ topics: ['meeting', 'coffee', 'keyboard'] })
  const second = library.search({ topics: ['office', 'scope'] })
  await assert.rejects(library.search({ topics: ['study', 'books'] }), /较频繁/)
  const third = library.search({ topics: ['study', 'office'] })
  const same = library.search({ topics: ['coffee'] })
  assert.equal(topics.size, 6)
  assert.ok(!topics.has('books'))
  wait.resolve()
  await Promise.all([first, second, third, same])
  assert.equal((await library.search({ topics: ['books'] })).results[0].status, 'empty')
})

test('a manual request can reach a verified result on a later page while automation and the source both bound pagination', async (t) => {
  const workspace = openStorage(':memory:')
  t.after(() => workspace.close())
  const calls = []
  const source = mock()
  const sources = createPhotoSources({
    interval: 0,
    request: async (url, options) => {
      if (url.startsWith(wp + 'wp-json/')) {
        const { searchParams } = new URL(url)
        const page = Number(searchParams.get('page') || '1')
        const query = searchParams.get('search')
        calls.push([query, page])
        return Response.json(page === 3 ? [wpPhoto('A bright empty classroom with rows of desks.')] : [], {
          headers: { 'x-wp-totalpages': '3' },
        })
      }
      return source.request(url, options)
    },
  })
  const library = createPhotoLibrary(workspace.photos, { sources })
  assert.equal((await library.search({ topics: ['class'] })).count, 0)
  assert.deepEqual(calls, [
    ['classroom', 1],
    ['classroom', 2],
  ])
  const first = await library.search({ topics: ['class'], more: true })
  assert.equal(first.count, 1)
  assert.equal(first.results[0].status, 'saved')
  assert.equal((await library.search({ topics: ['class'], more: true })).count, 1)
  assert.deepEqual(calls, [
    ['classroom', 1],
    ['classroom', 2],
    ['classroom', 3],
  ])
  assert.deepEqual(await sources.discover('wpLive', subjectFor('class'), signal(), 10), [])
  assert.equal(calls.length, 3)
})
