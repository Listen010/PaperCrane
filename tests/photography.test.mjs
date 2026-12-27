import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { zstdCompressSync } from 'node:zlib'
import { createInspiration } from '../server/inspiration.mjs'
import { readSubmission, duplicateImages } from '../server/photography.mjs'
import { bitmapDimensions } from '../server/pictureCache.mjs'
import { kylinAuthors, kylinReleases, readKylinPackage } from '../server/kylin.mjs'
import { kylinSite, kylinMirror } from '../src/inspiration/stock.ts'
import { day } from '../src/inspiration/sources.ts'
const photo = readFileSync('public/art/hill.jpg')
const now = Date.parse('2026-12-26T08:09:00Z')
const root = 'https://bbs.aosc.io'
const base = '/api/inspiration/editorial',
  ky = '/api/inspiration/kylin'
const id = 'b'.repeat(40)
const title = '安同 OS 壁纸征集公告（2027 年上半年）'
const first = { id: 9101, title, posts_count: 1, last_posted_at: '2026-12-25T01:00:00Z' }
const shot = (hash = id) =>
  `<div class="lightbox-wrapper"><a class="lightbox" href="https://bbs.aosc.io/uploads/default/original/1X/${hash}.jpeg"><img src="https://bbs.aosc.io/uploads/default/optimized/1X/${hash}_2_1200x750.jpeg"><div class="meta"><span class="informations">1920×1200 888 KB</span></div></a></div>`
const label = (license = 'CC BY-SA 4.0') =>
  `<p>壁纸标题：山间咖啡<br>作者名称：示例摄影师<br>邮箱地址：test@example.org<br>壁纸许可：${license}</p>`
const post = (cooked = shot() + label()) => ({
  post_number: 2,
  post_type: 1,
  created_at: '2026-12-24T12:34:00Z',
  cooked,
})
const parse = (...args) => readSubmission(first.id, post(...args), now)
const go = (service, route = base) => service(route, {}, (_, payload) => payload)
const image = async (service, route) => {
  let data, status, headers
  await service(route, {
    writeHead(n, h) {
      status = n
      headers = h
    },
    end(bytes) {
      data = Buffer.from(bytes)
    },
  })
  assert.equal(status, 200)
  assert.equal(headers['X-Content-Type-Options'], 'nosniff')
  assert.equal(headers['Content-Type'], 'image/jpeg')
  assert.equal(headers['Content-Length'], data.length)
  return data
}
const code = (n) => (e) => e.status === n
const cacheDir = async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'papercrane-photo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}
const privateRequest = (opts) => {
  assert.equal(opts.redirect, 'error')
  assert.equal(opts.credentials, 'omit')
  assert.equal(opts.referrerPolicy, 'no-referrer')
  assert.deepEqual(Object.keys(opts.headers), ['User-Agent'])
  assert.ok(!opts.body)
}

test('only explicit permissions with matching individual titles, authors and fixed-origin images pass', () => {
  const [entry] = parse()
  assert.deepEqual(entry.item, {
    id,
    provider: 'forum',
    topic: first.id,
    post: 2,
    license: 'CC-BY-SA-4.0',
    maker: '示例摄影师',
    title: '山间咖啡',
    medium: 'photo',
    checked: '2026-12-26',
    published: '2026-12-24',
    width: 1920,
    height: 1200,
  })
  assert.equal(entry.full, 'optimized/1X/' + id + '_2_1200x750.jpeg')
  assert.equal(parse(shot() + label('CC BY 4.0'))[0].item.license, 'CC-BY-4.0')
  assert.equal(parse(shot() + label('CC0 1.0'))[0].item.license, 'CC0')
  for (const bad of [
    '免费',
    '可商用',
    'CC',
    'CC BY',
    'CC BY-SA',
    'CC BY-SA 3.0',
    'CC-BY-NC-SA-4.0',
    'CC BY-ND 4.0',
    'CC BY 4.0 仅供参考',
    'CC0 或 CC BY-NC',
    'CC0（仅供安同使用）',
  ]) {
    assert.deepEqual(parse(shot() + label(bad)), [], bad)
  }
  for (const broken of [
    shot(),
    shot() + label().replace('作者名称', '联系投稿人'),
    shot() + label().replace('山间咖啡', '无题'),
    shot() + label().replace('示例摄影师', 'someone@example.org'),
    shot() + label() + '<p>作者：另一位</p>',
    shot() + label() + '<p>不可商用</p>',
    shot() + label() + '<p>限制于壁纸</p>',
    shot() + label() + '<p>水印</p>',
    shot() + label() + shot('c'.repeat(40)) + label('CC BY 4.0'),
    shot() + label() + '<p>图片来自 Unsplash</p>',
    shot() + label() + '<p>AI 生成</p>',
    '<blockquote>' + shot() + label() + '</blockquote>',
    shot().replaceAll(root, 'https://example.org') + label(),
    shot().replace('1920×1200', '200×125') + label(),
    shot('bad') + label(),
  ])
    assert.deepEqual(parse(broken), [])
  for (const patch of [
    { hidden: true },
    { deleted_at: 'yesterday' },
    { user_deleted: true },
    { post_number: 1 },
    { post_type: 3 },
  ])
    assert.deepEqual(readSubmission(first.id, { ...post(), ...patch }, now), [])
})
test('a daily shared index persists, never leaks contacts, rejects withdrawn posts, isolates cache misses and retries outages', async (t) => {
  const dir = await cacheDir(t)
  let clock = now,
    failing = false,
    withdrawn = false
  const urls = []
  const request = async (url, opts) => {
    urls.push(url)
    privateRequest(opts)
    if (failing) throw Error('no connection')
    if (url === root + '/c/announcements/8.json')
      return Response.json({
        topic_list: {
          topics: [
            { ...first, last_posted_at: String(clock) },
            { id: 525, title: '摄影交流' },
          ],
        },
      })
    if (url === root + '/t/9101.json')
      return Response.json({
        id: first.id,
        title,
        post_stream: {
          posts: [
            { ...post(), hidden: withdrawn },
            post(shot([...duplicateImages()][0]) + label()),
            post(shot('c'.repeat(40)) + label('CC BY-NC 4.0')),
            post(shot('e'.repeat(40)) + label('CC0')),
          ],
        },
      })
    if (url === root + '/uploads/default/optimized/1X/' + id + '_2_1200x750.jpeg')
      return new Response(photo, { headers: { 'Content-Type': 'image/jpeg' } })
    if (url.includes('/' + 'e'.repeat(40)))
      return new Response('<svg/>', { headers: { 'Content-Type': 'image/jpeg' } })
    throw Error('unexpected URL')
  }
  const app = () => createInspiration({ request, now: () => clock, chinaOnly: true, cacheDir: dir })
  let serve = app()
  const [a, b] = await Promise.all([go(serve), go(serve)])
  assert.equal(urls.length, 2)
  assert.deepEqual(a, b)
  assert.deepEqual(
    a.items.map((i) => i.id),
    [id, 'e'.repeat(40)],
  )
  assert.doesNotMatch(
    JSON.stringify(a) + (await readFile(join(dir, 'forum'), 'utf8')),
    /@|cooked|email|test\.example|example\.org/i,
  )
  await assert.rejects(() => go(serve, base + '/' + 'c'.repeat(40) + '/thumb'), code(404))
  await assert.rejects(() => go(serve, base + '/https://example.org'), code(404))
  assert.equal(urls.length, 2)
  const path = base + '/' + id + '/full'
  const shots = await Promise.all([image(serve, path), image(serve, path)])
  assert.ok(shots.every((s) => s.equals(photo)))
  assert.equal(urls.length, 3)
  await assert.rejects(() => image(serve, base + '/' + 'e'.repeat(40) + '/full'), code(502))
  serve = app()
  assert.deepEqual((await go(serve)).items, a.items)
  assert.ok((await image(serve, path)).equals(photo))
  assert.equal(urls.length, 4)
  failing = true
  clock += day
  assert.ok((await go(serve)).stale)
  assert.ok((await go(serve)).stale)
  assert.equal(urls.length, 5)
  clock += 16 * 60000
  failing = false
  withdrawn = true
  assert.deepEqual(
    (await go(serve)).items.map((i) => i.id),
    ['e'.repeat(40)],
  )
  await assert.rejects(() => image(serve, path), code(404))
  clock += 8 * day
  failing = true
  await assert.rejects(() => go(serve), code(503))
  assert.ok(urls.every((url) => new URL(url).origin === root))
})

test('a corrupt cache cannot supply a freeform upstream URL or stale caller-provided image', async (t) => {
  const dir = await cacheDir(t)
  const entry = parse()[0]
  await writeFile(
    join(dir, 'forum'),
    JSON.stringify({ time: now, entries: [{ ...entry, full: 'https://example.org/1.jpeg' }] }),
  )
  let requests = 0
  const app = createInspiration({
    cacheDir: dir,
    now: () => now,
    request: async () => {
      requests++
      throw Error()
    },
  })
  assert.equal((await go(app)).items.length, 0)
  await assert.rejects(() => image(app, base + '/' + id + '/full'), code(404))
  assert.equal(requests, 0)
})

test('network and domestic-only switches guard the new routes before fetching', async () => {
  let requests = 0
  const request = () => {
    requests++
    throw Error()
  }
  for (const path of [base, base + '/' + id + '/full', ky, ky + '/' + id + '/thumb']) {
    await assert.rejects(() => go(createInspiration({ enabled: false, request }), path), code(403))
  }
  await assert.rejects(() => go(createInspiration({ kylin: false, request }), ky), code(403))
  await assert.rejects(
    () => go(createInspiration({ chinaOnly: true, request }), '/api/inspiration/nature/rose'),
    code(403),
  )
  assert.equal(requests, 0)
})

const site = (name = '摄影示例') =>
  `<div class="msg" id="msg-1"><h2>《晚霞》</h2><h4>作者：${name}</h4><a href="https://www.ubuntukylin.com/assets/zip/sunset.jpg.zip">作品</a></div>`
const terms =
  'Upstream-Name: ubuntukylin-wallpapers\n\nFiles: *\nCopyright: 2013-2020 Ubuntu Kylin community contributors\nLicense: CC-BY-SA-3.0\n\nFiles: warty-final-ubuntukylin.jpg\nLicense: GPL\n\nFiles: debian/*\nLicense: GPL\n'
const newRelease = { distro: 'testing', version: '27.04' }
const pack = 'ubuntukylin-wallpapers-testing_27.04_all.deb'
const listing = '<a href="ubuntukylin-wallpapers-artful_26.10_all.deb">1</a><a href="' + pack + '">2</a>'
// A tiny, synthetic ar + zstd data archive. These bytes are never installed.
function archive(policy = terms, file = 'sunset.jpg', badChecksum = false) {
  const blocks = []
  for (const [path, value] of [
    ['usr/share/doc/ubuntukylin-wallpapers-testing/copyright', policy],
    [
      'usr/share/gnome-background-properties/testing-ubuntukylin-wallpapers.xml',
      '<filename>/usr/share/backgrounds/' + file + '</filename>',
    ],
    ['usr/share/backgrounds/' + file, photo],
  ]) {
    const b = Buffer.from(value)
    const header = Buffer.alloc(512)
    header.write(path)
    header.write(b.length.toString(8).padStart(11, '0'), 124)
    header.fill(32, 148, 156)
    header[156] = 48
    header.write(
      (header.reduce((a, b) => a + b, 0) + (badChecksum ? 1 : 0)).toString(8).padStart(6, '0') + '\0 ',
      148,
    )
    blocks.push(header, b, Buffer.alloc((512 - (b.length % 512)) % 512))
  }
  const data = zstdCompressSync(Buffer.concat([...blocks, Buffer.alloc(1024)]))
  return Buffer.concat([
    Buffer.from('!<arch>\n' + 'data.tar.zst/'.padEnd(48) + String(data.length).padEnd(10) + '`\n'),
    data,
  ])
}

test('a Kylin community photo needs both the exact package grant and a unique matching author in the gallery', async () => {
  const authors = kylinAuthors(site())
  assert.equal(authors.get('sunset.jpg').title, '晚霞')
  for (const by of ['社区', '未署名', '未知', 'anonymous']) assert.equal(kylinAuthors(site(by)).size, 0)
  assert.equal(kylinAuthors(site() + site('其他作者')).get('sunset.jpg'), null)
  assert.deepEqual(kylinReleases(listing + '<a href="https://example.org/evil.deb">'), [
    newRelease,
    { distro: 'artful', version: '26.10' },
  ])
  const [accepted] = await readKylinPackage(archive(), newRelease, authors, now)
  assert.equal(accepted.item.maker, '摄影示例')
  assert.equal(accepted.item.license, 'CC-BY-SA-3.0')
  assert.equal(accepted.item.record, 'testing/sunset.jpg')
  assert.equal(accepted.item.width, bitmapDimensions(photo).width)
  for (const data of [
    archive(terms.replace('BY-SA', 'BY-NC')),
    archive(terms + '\nFiles: sunset.jpg\nLicense: CC-BY-ND-4.0'),
    archive(terms, '../other.jpg'),
  ]) {
    assert.deepEqual(await readKylinPackage(data, newRelease, authors, now), [])
  }
  assert.deepEqual(await readKylinPackage(archive(), newRelease, new Map(), now), [])
  await assert.rejects(() => readKylinPackage(archive(terms, 'sunset.jpg', true), newRelease, authors, now))
  await assert.rejects(() => readKylinPackage(Buffer.from('invalid'), newRelease, authors, now))
})

test('the Kylin updater limits downloads, checks weekly, restores disk and caches outages for a bounded time', async (t) => {
  let time = now,
    offline = false
  const urls = [],
    dir = await cacheDir(t)
  const request = async (url, opts) => {
    urls.push(url)
    privateRequest(opts)
    if (offline) throw Error('timeout')
    if (url === kylinMirror) return new Response(listing)
    if (url === kylinSite) return new Response(site())
    if (url === kylinMirror + pack) return new Response(archive())
    throw Error('unexpected')
  }
  const serve = () => createInspiration({ cacheDir: dir, chinaOnly: true, request, now: () => time })
  let app = serve()
  const [one, two] = await Promise.all([go(app, ky), go(app, ky)])
  assert.equal(one.items.length, 1)
  assert.deepEqual(one, two)
  assert.deepEqual(urls, [kylinMirror, kylinSite, kylinMirror + pack])
  const path = ky + '/' + one.items[0].id + '/full'
  assert.ok((await image(app, path)).equals(photo))
  app = serve()
  assert.deepEqual((await go(app, ky)).items, one.items)
  time += day * 6
  assert.ok((await image(app, path)).equals(photo))
  assert.equal(urls.length, 3)
  time += day
  assert.equal((await go(app, ky)).items.length, 1)
  assert.equal(urls.length, 4)
  offline = true
  time += day * 8
  assert.ok((await go(app, ky)).stale)
  time += day * 36
  await assert.rejects(() => go(app, ky), code(503))
})
