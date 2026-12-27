import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server/app.mjs'
import { openStorage } from '../server/storage.mjs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
const id = 'abcdef1234567890'
const src = 'data:image/png;base64,dGVzdA=='
const sample = () => ({
  id,
  rev: 0,
  title: '随笔',
  author: '作者',
  date: '',
  settings: { accent: '#992F11' },
  body: {
    type: 'doc',
    content: [
      { type: 'image', attrs: { src } },
      { type: 'paragraph', content: [{ type: 'text', text: '第一段' }] },
    ],
  },
})
test('disk restart, binary image reuse, limited history, revision guard and remove', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-test-'))
  const file = join(dir, 'test.db')
  let db = openStorage(file)
  try {
    const d = sample()
    for (let i = 0; i < 27; i++) {
      d.title = '第' + i + '稿'
      d.rev = db.save(d, '检查点').rev
    }
    assert.throws(() => db.save({ ...d, rev: 4 }), { status: 409 })
    db.close()
    db = openStorage(file)
    const versions = db.versions(id)
    assert.equal(versions.length, 24)
    assert.equal(db.version(id, versions[23].id).title, '第3稿')
    assert.equal(db.get(id).body.content[0].attrs.src, src)
    assert.equal(db.list()[0].words, 3)
    assert.throws(() => db.remove(id, 23), { status: 409 })
    db.remove(id, d.rev)
    assert.deepEqual(db.list(), [])
    assert.deepEqual(db.versions(id), [])
  } finally {
    db.close()
    rmSync(dir, { recursive: true })
  }
})
async function listen(server, t) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      }),
  )
  return 'http://127.0.0.1:' + server.address().port
}
async function service(t, env = {}) {
  const server = createApp({ path: ':memory:', env })
  const address = await listen(server, t)
  return (path, method = 'GET', payload, headers = {}) =>
    fetch(address + '/api/' + path, {
      headers: { 'Content-Type': 'application/json', 'X-Papercrane': '1', ...headers },
      method,
      body: payload ? JSON.stringify(payload) : undefined,
    })
}
test('API: drafts, checkpoints, stale edits and cross-origin request handling', async (t) => {
  const call = await service(t)
  const d = sample()
  assert.equal((await call('drafts', 'GET', null, { origin: 'https://invalid.test' })).status, 403)
  assert.equal((await call('drafts/' + id, 'PUT', d, { 'X-Papercrane': '' })).status, 403)
  assert.equal((await call('drafts/' + id, 'PUT', d)).status, 200)
  assert.equal((await call('drafts/' + id, 'PUT', d)).status, 409)
  const update = await call('drafts/' + id, 'PUT', { ...d, rev: 1, title: '第二稿', checkpoint: '确认' })
  assert.equal((await update.json()).rev, 2)
  assert.equal((await (await call('drafts/' + id + '/versions')).json())[0].label, '确认')
  assert.equal((await (await call('drafts/' + id + '/versions/1')).json()).title, '第二稿')
  assert.equal((await call('drafts/' + id + '?rev=2', 'DELETE')).status, 200)
  assert.equal((await call('drafts/' + id)).status, 404)
})
test('password and session required for network listening', async (t) => {
  assert.throws(() => createApp({ env: { HOST: '0.0.0.0' }, path: ':memory:' }), /PASSWORD/)
  const password = 'test-demo-only-321'
  const call = await service(t, { PAPERCRANE_PASSWORD: password })
  assert.equal((await call('drafts')).status, 401)
  assert.equal((await call('login', 'POST', { password: 'wrong' })).status, 401)
  const login = await call('login', 'POST', { password })
  const cookie = login.headers.get('set-cookie').split(';')[0]
  assert.equal((await call('drafts', 'GET', null, { cookie })).status, 200)
  await call('logout', 'POST', {}, { cookie })
  assert.equal((await call('drafts', 'GET', null, { cookie })).status, 401)
})
test('OpenAI-compatible optional layout and writing, with a local stub upstream', async (t) => {
  let called = 0
  const upstream = await listen(
    createServer(async (req, res) => {
      assert.equal(req.url, '/v1/chat/completions')
      assert.equal(req.headers.authorization, 'Bearer examplesecret')
      let raw = ''
      for await (const chunk of req) raw += chunk
      const input = JSON.parse(raw)
      called++
      const text =
        input.messages[1].content === '发稿候选'
          ? '{"titles":["徒步手记",null],"digests":["沿着小路走。"],"arbitrary":"not returned"}'
          : input.messages[1].content === '示例'
            ? '{"theme":"hill","blocks":[{"index":0,"role":"quote","html":"discard"}]}'
            : '# 标题\n\n## 第一节'
      res.end(JSON.stringify({ choices: [{ message: { content: text } }] }))
    }),
    t,
  )
  const call = await service(t, {
    AI_BASE_URL: upstream + '/v1',
    AI_API_KEY: 'examplesecret',
    AI_MODEL: 'demo',
  })
  assert.equal((await call('status')).status, 200)
  const layout = await (await call('ai', 'POST', { task: 'layout', input: '示例' })).json()
  assert.deepEqual(layout.result.blocks, [{ index: 0, role: 'quote' }])
  const outline = await (await call('ai', 'POST', { task: 'outline', input: '文章' })).json()
  assert.match(outline.result, /标题/)
  const cards = await (await call('ai', 'POST', { task: 'dispatch', input: '发稿候选' })).json()
  assert.deepEqual(cards.result, { titles: ['徒步手记'], digests: ['沿着小路走。'] })
  assert.equal((await call('ai', 'POST', { task: 'dispatch', input: 'not-json' })).status, 502)
  assert.equal(called, 4)
})

test('private material index, immutable revisions, digest checks, validation and withdrawal', async (t) => {
  const { createHash } = await import('node:crypto')
  const call = await service(t)
  const pack = {
    format: 'papercrane-pack',
    id: 'issue-1226',
    name: '编辑部模板',
    version: 1,
    license: '工作区内部',
    author: '用户',
    templates: [],
    blocks: [],
    images: [{ name: '海', src: '/art/sea.jpg' }],
  }
  const push = (pack) => call('materials', 'POST', { pack, confirm: true })
  assert.equal((await call('materials', 'POST', { pack })).status, 400)
  assert.equal(
    (await push({ ...pack, images: [{ name: '外链', src: 'https://invalid.test/image.jpg' }] })).status,
    400,
  )
  assert.equal((await push(pack)).status, 200)
  assert.equal((await push(pack)).status, 409)
  const feed = async () => (await call('materials/index.json')).json()
  const first = (await feed()).packs[0]
  const data = await (await call('materials/' + first.url)).text()
  assert.deepEqual(JSON.parse(data), pack)
  assert.equal(createHash('sha256').update(data).digest('hex'), first.sha256)
  assert.equal((await push({ ...pack, version: 2 })).status, 200)
  assert.equal((await call('materials/' + first.url)).status, 404)
  assert.equal((await call('materials/' + first.url, 'DELETE')).status, 409)
  const second = (await feed()).packs[0]
  assert.equal(second.version, 2)
  assert.equal((await call('materials/' + second.url, 'DELETE')).status, 200)
  assert.deepEqual((await feed()).packs, [])
  const locked = await service(t, { PAPERCRANE_PASSWORD: 'dummy-credentials-for-test' })
  assert.equal((await locked('materials/index.json')).status, 401)
  assert.equal((await locked('materials', 'POST', { pack, confirm: true })).status, 401)
})

test('online backup includes live WAL revisions, images, materials and prevents overwriting', async () => {
  const { execFileSync } = await import('node:child_process')
  const data = mkdtempSync(join(tmpdir(), 'pc-backup-'))
  const dest = join(data, 'one.sqlite')
  const store = openStorage(join(data, 'papercrane.sqlite'))
  const run = () =>
    execFileSync(process.execPath, ['scripts/backup.mjs', dest], {
      env: { ...process.env, DATA_DIR: data },
      stdio: 'pipe',
    })
  try {
    store.save(sample(), '保留')
    store.catalog.publish({
      confirm: true,
      pack: {
        format: 'papercrane-pack',
        id: 'team',
        name: '团队季报',
        author: '测试',
        license: '内部使用',
        version: 1,
        images: [{ name: '插图', src }],
        templates: [],
        blocks: [],
      },
    })
    run()
    assert.throws(run, /目标已存在/)
    const restored = openStorage(dest)
    try {
      assert.equal(restored.get(id).body.content[0].attrs.src, src)
      assert.equal(restored.versions(id)[0].label, '保留')
      assert.equal(restored.catalog.index().packs[0].name, '团队季报')
    } finally {
      restored.close()
    }
  } finally {
    store.close()
    rmSync(data, { recursive: true })
  }
})

test('protected single-revision reviews only return the frozen rendering, accept anchored notes and can be revoked', async (t) => {
  const password = 'papercrane-test-reader'
  const call = await service(t, { PAPERCRANE_PASSWORD: password })
  const login = await call('login', 'POST', { password })
  const auth = { cookie: login.headers.get('set-cookie').split(';')[0] }
  const route = 'reviews/' + id
  const d = { ...sample(), title: '<山野> & 露营', digest: '未定稿摘要' }
  const request = { confirm: true, hours: 1, rev: 1 }
  assert.equal((await call('drafts/' + id, 'PUT', d, auth)).status, 200)
  assert.equal((await call(route, 'POST', request)).status, 401)
  assert.equal((await call(route, 'POST', { ...request, confirm: false }, auth)).status, 400)
  assert.equal((await call(route, 'POST', { ...request, hours: 120 }, auth)).status, 400)
  assert.equal((await call(route, 'POST', { ...request, rev: 0 }, auth)).status, 409)
  const made = await call(route, 'POST', request, auth)
  assert.equal(made.status, 201)
  const { info, token } = await made.json()
  assert.equal(info.expires - info.created, 3600000)
  assert.equal((await call('drafts/' + id, 'PUT', { ...d, title: '私密的下一期', rev: 1 }, auth)).status, 200)
  assert.equal((await call('view', 'POST', { token: 'x' })).status, 404)
  assert.equal((await call('view', 'POST', { token }, { origin: 'https://other.invalid' })).status, 403)
  assert.equal((await call(route)).status, 401)
  const read = await call('view', 'POST', { token })
  assert.equal(read.headers.get('cache-control'), 'no-store')
  const snapshot = await read.json()
  assert.deepEqual(Object.keys(snapshot).sort(), ['expires', 'html', 'labels', 'page', 'title'])
  assert.match(snapshot.html, /&lt;山野&gt;/)
  assert.match(snapshot.html, /data-annotation="1"/)
  assert.doesNotMatch(snapshot.html, /未定稿摘要|私密的下一期|<山野>/)
  assert.equal(snapshot.labels[1], '第一段')
  const feedback = {
    format: 'papercrane-feedback',
    version: 1,
    title: d.title,
    name: '同事',
    notes: [{ row: 1, label: '第一段', comment: '这里补一个事实来源' }],
  }
  const send = (f) => call('feedback', 'POST', { token, feedback: f })
  assert.equal((await send({ ...feedback, title: '其他' })).status, 400)
  assert.equal(
    (await send({ ...feedback, notes: [{ row: 1, label: '改动', comment: '新内容' }] })).status,
    400,
  )
  assert.equal((await send(feedback)).status, 200)
  assert.equal((await send(feedback)).status, 200)
  assert.doesNotMatch(await (await call('view', 'POST', { token })).text(), /同事|这里补一个/)
  const list = await (await call(route, 'GET', null, auth)).json()
  assert.equal(list.length, 1)
  assert.equal(list[0].replies.length, 1)
  assert.equal(list[0].replies[0].notes[0].comment, '这里补一个事实来源')
  assert.equal(list[0].token, undefined)
  assert.equal(list[0].token_hash, undefined)
  assert.equal((await call(route + '/' + info.id, 'DELETE')).status, 401)
  assert.equal((await call(route + '/' + info.id, 'DELETE', null, auth)).status, 200)
  assert.equal((await call('view', 'POST', { token })).status, 404)
  assert.equal((await send(feedback)).status, 404)
  const off = await service(t, { PAPERCRANE_REVIEW_LINKS: '0' })
  assert.equal((await (await off('status')).json()).reviews, false)
  assert.equal((await off('view', 'POST', { token })).status, 404)
  assert.equal((await off(route, 'POST', request)).status, 404)
})
test('review expiry, restart, limited creation, deletion and exclusion of external picture URLs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-review-'))
  const file = join(dir, 'test.db')
  let db = openStorage(file)
  try {
    const d = sample(),
      request = { confirm: true, hours: 1, rev: 1 }
    db.save(d)
    const { info, token } = db.reviews.create(db.get(id), request)
    db.close()
    db = openStorage(file)
    assert.equal(db.reviews.view(token).title, d.title)
    assert.throws(() => db.reviews.view(token, info.expires), { status: 404 })
    for (let i = 0; i < 4; i++) db.reviews.create(db.get(id), request)
    assert.throws(() => db.reviews.create(db.get(id), request), { status: 409 })
    db.reviews.purge(info.expires + 60000)
    assert.deepEqual(db.reviews.list(id), [])
    const newer = db.reviews.create(db.get(id), request)
    db.remove(id, 1)
    assert.throws(() => db.reviews.view(newer.token), { status: 404 })
    d.body.content[0].attrs.src = 'https://example.org/a.jpg'
    db.save(d)
    assert.throws(() => db.reviews.create(db.get(id), request), /外链图片/)
  } finally {
    db.close()
    rmSync(dir, { recursive: true })
  }
})

test('draft storage never erases attribution when a client knows an unfamiliar rights record', () => {
  const db = openStorage(':memory:')
  try {
    const original = sample()
    const { rev } = db.save(original, '备份')
    const credits = [{ id: 'unknown-work', provider: 'studio', license: 'Apache-2.0', title: '下一版作品' }]
    const d = { ...sample(), rev }
    d.body.content[0].attrs.credits = credits
    assert.throws(() => db.save(d, '测试'), { status: 422 })
    assert.throws(() => db.save({ ...sample(), rev, cover: src, coverCredits: credits }, '测试'), {
      status: 422,
    })
    assert.equal(db.get(id).rev, rev)
    assert.equal(db.versions(id).length, 1)
  } finally {
    db.close()
  }
})

test('status identifies the running version, preventing silent reuse of an older local service', async (t) => {
  const { default: pkg } = await import('../package.json', { with: { type: 'json' } })
  const call = await service(t)
  assert.equal((await (await call('status')).json()).version, pkg.version)
})
test('portable packages reject unrecognised or modified archives before extraction', async () => {
  const { portable } = await import('../scripts/portable.mjs')
  const { writeFileSync } = await import('node:fs')
  const dir = mkdtempSync(join(tmpdir(), 'papercrane-portable-'))
  try {
    await assert.rejects(portable(join(dir, 'unexpected.tar.gz')), /仅接受/)
    const path = join(dir, 'node-v24.24.0-win-x64.zip')
    writeFileSync(path, 'test')
    await assert.rejects(portable(path), /校验失败/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
