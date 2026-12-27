import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server/app.mjs'
import { createInspiration } from '../server/inspiration.mjs'
import { feedTTL } from '../src/inspiration/sources.ts'
import { readFileSync } from 'node:fs'
const photo = {
  id: 876,
  license_code: 'cc0',
  url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/876/square.jpg',
  original_dimensions: { width: 1800, height: 1024 },
}
const sample = {
  results: [
    {
      user: { login: 'author' },
      quality_grade: 'research',
      taxon: { name: 'Prunus mume', id: 357447 },
      location: 'private',
      photos: [photo],
    },
  ],
}
const endpoint = '/api/inspiration/nature/plum'
const json = (_res, value) => value
const route = (service, path = endpoint) => service(path, {}, json)
test('workspaces share a bounded feed and recheck licenses when the source cache expires', async () => {
  let time = Date.parse('2026-12-26T03:00Z')
  let calls = 0,
    retrievals = 0
  const service = createInspiration({
    now: () => time,
    read: async (url) => {
      assert.equal(new URL(url).origin, 'https://api.inaturalist.org')
      assert.equal(new URL(url).searchParams.get('photo_license'), 'cc0')
      calls++
      return calls === 1 ? sample : { results: [] }
    },
    request: async (url, params) => {
      retrievals++
      assert.equal(url, 'https://inaturalist-open-data.s3.amazonaws.com/photos/876/large.jpg')
      assert.equal(params.redirect, 'error')
      assert.equal(params.credentials, 'omit')
      return new Response(readFileSync('public/art/data.jpg'), { headers: { 'Content-Type': 'image/jpeg' } })
    },
  })
  const many = await Promise.all(Array.from({ length: 12 }, () => route(service)))
  assert.equal(calls, 1)
  assert.equal(many[0].items.length, 1)
  assert.equal(JSON.stringify(many).includes('location'), false)
  await assert.rejects(route(service, endpoint + '/456/full.jpg'), { status: 404 })
  assert.equal(retrievals, 0)
  let body
  const jpg = () =>
    service(
      endpoint + '/876/full.jpg',
      {
        writeHead(code, headers) {
          assert.equal(code, 200)
          assert.equal(headers['Content-Type'], 'image/jpeg')
        },
        end(data) {
          body = data
        },
      },
      json,
    )
  await Promise.all([jpg(), jpg()])
  assert.ok(body.byteLength > 4096)
  assert.equal(retrievals, 1)
  time += feedTTL - 1
  await jpg()
  assert.equal(retrievals, 1)
  time += 100
  await assert.rejects(jpg(), { status: 404 })
  assert.equal(calls, 2)
  assert.equal(retrievals, 1)
})
test('unknown providers, external paths and offline requests do not fetch data', async () => {
  let calls = 0
  const read = async () => {
    calls++
    throw Error('offline')
  }
  const service = createInspiration({ read })
  for (const path of [
    'nature/moon',
    'unknown/plum',
    'nature/constructor',
    'museum/invalid',
    'wiki/snow',
    'nature/plum/https://example.org/x',
    'proxy?url=https://example.org',
    'nature/%2E%2E',
  ])
    await assert.rejects(route(service, '/api/inspiration/' + path), { status: 404 })
  await assert.rejects(route(createInspiration({ enabled: false, read })), { status: 403 })
  assert.equal(calls, 0)
  await assert.rejects(route(service), { status: 503 })
  await assert.rejects(route(service), { status: 503 })
  assert.equal(calls, 1)
})
test('API requires workspace access and a host can disable every inspiration endpoint', async (t) => {
  for (const env of [{ PAPERCRANE_PASSWORD: 'a-long-password' }, { PAPERCRANE_OFFLINE: '1' }]) {
    const server = createApp({ path: ':memory:', env })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    t.after(() => {
      server.close()
      server.closeAllConnections()
    })
    const base = 'http://127.0.0.1:' + server.address().port
    const state = await (await fetch(base + '/api/status')).json()
    assert.equal(state.inspiration, false)
    for (const slug of [
      'china',
      'wiki',
      'tech',
      'search',
      'nature/lotus',
      'museum/tea',
      'nature/lotus/34/full.jpg',
    ]) {
      const r = await fetch(base + '/api/inspiration/' + slug)
      assert.equal(r.status, env.PAPERCRANE_OFFLINE ? 403 : 401)
    }
  }
})
