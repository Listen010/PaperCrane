import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createBulletin,
  indexUrl,
  beijing,
  delayed,
  parseBackup,
  parseIndex,
  sanitizeBulletin,
  checkInterval,
} from '../src/inspiration/china.ts'
import { createInspiration } from '../server/inspiration.mjs'
import { createApp } from '../server/app.mjs'
import { stamp, sampleIndex, backupSample } from './china-fixture.ts'
const min = 60000
const index = Response.json
const noWait = async () => {}
test('mainland index uses the source timestamp in Beijing and yields a title index only', () => {
  const rows = parseIndex(sampleIndex(), stamp)
  assert.equal(beijing(rows.weibo.updated), '2026-12-26 17:52')
  assert.equal(rows.weibo.updated, Date.parse('2026-12-26T09:52:05Z'))
  assert.deepEqual(Object.keys(rows), ['weibo', 'baidu', 'zhihu', 'douyin'])
  assert.deepEqual(Object.keys(rows.baidu.items[0]), ['rank', 'title', 'url'])
  assert.ok(!/removed|example.net|unlicensed|不得带入/.test(JSON.stringify(rows)))
  assert.equal(new URL(rows.weibo.items[0].url).searchParams.get('q'), '#机器人体验日#')
  assert.equal(rows.zhihu.items[0].url, 'https://www.zhihu.com/question/1234567890123456789')
  for (const last_update of [
    '2026-12-24 08:00:00',
    '2026-12-26 23:00:00',
    '2026-02-30 12:00:00',
    '今天',
    '2026-04-01 10:00:00Z',
  ]) {
    assert.throws(() => parseIndex({ ...sampleIndex(), last_update }, stamp))
  }
})
test('bad links, platform errors, stale results and duplicates are isolated', () => {
  const sample = sampleIndex()
  const [weibo, baidu, zhihu, douyin] = sample.platforms
  weibo.stale = true
  baidu.status = 'failed'
  const zh = zhihu.items[0]
  zhihu.items.push(
    zh,
    { ...zh, rank: 2 },
    ...[
      'javascript:alert(1)',
      'https://www.zhihu.com.example.org/question/123',
      'https://user@www.zhihu.com/question/456',
      'https://zhihu.com/redirect?url=test',
      'http://www.zhihu.com/question/23',
      'https://www.zhihu.com:8443/question/13',
      'https://www.zhihu.com/question/33#test',
      'https://www.baidu.com/s?wd=sample',
    ].map((url, i) => ({ url, rank: i + 3, title: '读书' + i })),
  )
  douyin.items.push(
    { title: '<img src=x>', rank: 2, url: 'https://www.douyin.com/hot/2' },
    { title: '清单\u202e', rank: 3, url: 'https://www.douyin.com/hot/3' },
    { title: '多余路径', rank: 4, url: 'https://www.douyin.com/search/%2Ftest.com' },
    { title: '多余链接', rank: 11, url: 'https://www.douyin.com/redirect' },
  )
  const rows = parseIndex(sample, stamp)
  assert.deepEqual(Object.keys(rows), ['zhihu', 'douyin'])
  assert.equal(rows.zhihu.items.length, 1)
  assert.equal(rows.douyin.items.length, 1)
  rows.douyin.items[0].url = 'https://example.net/'
  assert.deepEqual(Object.keys(sanitizeBulletin({ checked: stamp, boards: rows }, stamp).boards), ['zhihu'])
})
test('one request across sessions, 30 minute memory cache and ETag/304 without changing snapshot time', async () => {
  const requests = []
  let time = stamp
  const request = async (url, options) => {
    requests.push({ url, options })
    if (requests.length === 1) return index(sampleIndex(), { headers: { etag: 'W/"example"' } })
    return new Response(null, { status: 304 })
  }
  const service = createInspiration({ backup: false, now: () => time, request })
  const get = () => service('/api/inspiration/china', {}, (_res, row) => row)
  const first = await Promise.all(Array.from({ length: 14 }, get))
  assert.equal(requests.length, 1)
  const { url, options } = requests[0]
  assert.equal(url, indexUrl)
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.equal(options.cache, 'no-store')
  assert.equal(options.referrerPolicy, 'no-referrer')
  time += checkInterval - 1
  await get()
  assert.equal(requests.length, 1)
  time += 1
  const next = await get()
  assert.equal(requests.length, 2)
  assert.equal(requests[1].options.headers['If-None-Match'], 'W/"example"')
  assert.equal(next.checked, time)
  assert.deepEqual(next.boards, first[0].boards)
  time += 121 * min
  assert.ok(delayed((await get()).boards.baidu, time))
  time += 12 * 60 * min
  assert.deepEqual((await get()).boards, {})
})
test('anonymous backup fills only missing boards, with fixed endpoints and quota backoff', async () => {
  const sample = sampleIndex()
  sample.platforms.pop()
  const calls = []
  let time = stamp
  const get = createBulletin({
    backup: true,
    pause: noWait,
    now: () => time,
    request: async (url, options) => {
      calls.push([url, options])
      return index(url === indexUrl ? sample : backupSample())
    },
  })
  const row = await get()
  assert.equal(calls.length, 2)
  assert.equal(calls[1][0], 'https://uapis.cn/api/v1/misc/hotboard?type=douyin')
  assert.equal(calls[1][1].headers.Authorization, undefined)
  assert.equal(calls[1][1].credentials, 'omit')
  assert.equal(row.boards.douyin.source, 'backup')
  assert.equal(row.boards.weibo.source, 'index')
  assert.equal(row.boards.douyin.updated, Date.parse(backupSample().update_time))
  assert.equal(
    row.boards.douyin.items[0].url,
    'https://www.douyin.com/search/' + encodeURIComponent('篮球赛'),
  )
  assert.equal(JSON.stringify(row).includes('must-be-ignored'), false)
  time += checkInterval
  assert.equal((await get()).boards.douyin.source, 'backup')
  assert.equal(calls.length, 3)
  assert.equal(parseBackup('zhihu', backupSample(), stamp), undefined)
  assert.equal(parseBackup('douyin', backupSample(), stamp + 12 * 60 * min), undefined)
  assert.equal(
    parseBackup('douyin', { ...backupSample(), update_time: '2026-12-26 17:00:00' }, stamp),
    undefined,
  )
})
test('no polling retry or paid escalation after quota errors and no backup queries in static mode', async () => {
  let time = stamp
  for (const backup of [false, true]) {
    let anonymous = 0
    const get = createBulletin({
      backup,
      now: () => time,
      pause: noWait,
      request: async (url) => {
        if (url === indexUrl) throw Error('offline')
        anonymous++
        return new Response('limited', { status: 429, headers: { 'Retry-After': '43200' } })
      },
    })
    assert.deepEqual((await get()).boards, {})
    time += 4 * 60 * min
    assert.deepEqual((await get()).boards, {})
    assert.equal(anonymous, backup ? 1 : 0)
  }
})
test('invalid responses and oversized payloads fail closed', async () => {
  for (const response of [
    new Response('<html/>'),
    new Response('not JSON', { headers: { 'content-type': 'application/json' } }),
    new Response(JSON.stringify(sampleIndex()), {
      headers: { 'content-type': 'application/json', 'content-length': String(999999) },
    }),
    index({ ...sampleIndex(), padding: 'x'.repeat(400000) }),
  ]) {
    const get = createBulletin({ now: () => stamp, request: async () => response })
    assert.deepEqual((await get()).boards, {})
  }
})
test('an administrator can allow mainland sources exclusively, including rejecting direct international requests', async (t) => {
  const app = createApp({ path: ':memory:', env: { PAPERCRANE_CHINA_ONLY: '1' } })
  await new Promise((r) => app.listen(0, '127.0.0.1', r))
  t.after(() => {
    app.close()
    app.closeAllConnections()
  })
  const base = 'http://127.0.0.1:' + app.address().port
  const state = await (await fetch(base + '/api/status')).json()
  assert.equal(state.chinaOnly, true)
  assert.equal(state.inspiration, true)
  for (const name of ['wiki', 'search', 'tech', 'nature/lotus', 'museum/clouds', 'nature/plum/12/full.jpg']) {
    const response = await fetch(base + '/api/inspiration/' + name)
    assert.equal(response.status, 403)
  }
  let calls = 0
  const serve = createInspiration({
    now: () => stamp,
    chinaOnly: true,
    backup: false,
    request: async () => {
      calls++
      return index(sampleIndex())
    },
  })
  const result = await serve('/api/inspiration/china', {}, (_res, record) => record)
  assert.equal(Object.keys(result.boards).length, 4)
  await assert.rejects(
    serve('/api/inspiration/china/http://example.org', {}, () => {}),
    { status: 403 },
  )
  assert.equal(calls, 1)
})
