import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  candidate,
  archiveNames,
  platforms,
  compare,
  version,
  updateReadme,
  releaseNotes,
  stableTags,
} from '../scripts/distribute/model.mjs'
import { checksums, inventory } from '../scripts/distribute/manifest.mjs'
import { allowPublish, publish } from '../scripts/distribute/publish.mjs'
import { officialArchive } from '../scripts/portable.mjs'

const repo = 'owner/PaperCrane',
  sha = 'd'.repeat(40),
  tag = 'v2.0.0',
  previous = 'v1.5.3'
const source =
  '在线体验\n\n<!-- papercrane-downloads:start -->\n<!-- papercrane-downloads:end -->\n\n历史记录 v1.5.3\n'
const original = updateReadme(source, repo, previous)
const commits = [
  { sha, subject: '修复中文配图 ` 特殊字符' },
  { sha, subject: 'docs: refresh PaperCrane downloads for v1.5.3' },
]
const body = releaseNotes(repo, tag, previous, sha, commits)
const files = [...archiveNames(tag), 'SHA256SUMS.txt'].map((name, i) => ({
  name,
  path: '/test/' + name,
  size: i + 1,
  digest: 'sha256:' + createHash('sha256').update(name).digest('hex'),
}))
const plan = { tag, repo, sha, body, files }

test('release only accepts newly created stable tags, never manual runs or moved refs', () => {
  const ref = 'refs/tags/' + tag
  const push = { GITHUB_EVENT_NAME: 'push', GITHUB_REF: ref, RELEASE_TAG: tag }
  const event = { ref, created: true, deleted: false, forced: false }
  allowPublish(push, event)
  assert.throws(() => allowPublish({ ...push, GITHUB_EVENT_NAME: 'workflow_dispatch' }, event))
  for (const bad of [{ created: false }, { forced: true }, { deleted: true }, { ref: 'refs/heads/main' }]) {
    assert.throws(() => allowPublish(push, { ...event, ...bad }))
  }
  for (const bad of ['v1', 'v1.2', 'v01.2.3', '1.2.3', 'v1.2.3-rc.1', 'v1.2.3/abc', 'v1.2.3\nbad'])
    assert.throws(() => version(bad))
  assert.ok(compare('v1.10.0', 'v1.9.99') > 0)
  assert.equal(candidate(previous), 'v1.5.4')
  assert.deepEqual(
    stableTags([
      { tag_name: previous },
      { tag_name: tag, draft: true },
      { tag_name: 'v3.0.0', prerelease: true },
    ]),
    [previous],
  )
})

test('release README confines nine downloads to the marked region and notes include direct commits', () => {
  const preview = updateReadme(original, repo, tag)
  assert.ok(preview.startsWith('在线体验\n') && preview.endsWith('\n历史记录 v1.5.3\n'))
  assert.equal(updateReadme(preview, repo, tag), preview)
  assert.throws(() => updateReadme(preview, repo, previous))
  for (const bad of ['no markers', original + original]) assert.throws(() => updateReadme(bad, repo, tag))
  for (const file of files) {
    const link = 'https://github.com/' + repo + '/releases/download/' + tag + '/' + file.name
    assert.ok(body.includes(link))
    assert.equal(preview.split(link).length, 2)
  }
  assert.ok(body.includes('修复中文配图') && body.includes('/compare/' + previous + '...' + tag))
  assert.ok(!body.includes('docs: refresh'))
  assert.equal(Object.keys(platforms).length, 6)
  for (const target of Object.keys(platforms)) {
    const a = officialArchive(target)
    assert.ok(a.file.includes(target) && a.url.endsWith(a.file))
    assert.match(a.sha256, /^[a-f0-9]{64}$/)
  }
  assert.throws(() => officialArchive('linux-arm'))
})

test('release inventory fails closed for missing, extra and empty files and emits standard checksums', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pc-inventory-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await assert.rejects(inventory(dir, tag))
  for (const name of archiveNames(tag)) await writeFile(join(dir, name), 'abc')
  const hashes = checksums(await inventory(dir, tag))
  assert.equal(hashes.trim().split('\n').length, 9)
  assert.match(hashes, /^ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  PaperCrane-/)
  await writeFile(join(dir, '.env'), 'no')
  await assert.rejects(inventory(dir, tag))
  await rm(join(dir, '.env'))
  await writeFile(join(dir, archiveNames(tag)[0]), '')
  await assert.rejects(inventory(dir, tag))
})

// In-memory GitHub adapter. No test creates a tag or sends a request.
function remote() {
  const state = { tag: sha, release: null, readme: original, rev: 0, ops: [], higher: false }
  const api = async (path, { method = 'GET', json, file } = {}) => {
    if (method !== 'GET') state.ops.push(method + ' ' + path)
    if (path === '/git/ref/tags/' + tag) return { object: { type: 'tag', sha: 'b'.repeat(40) } }
    if (path === '/git/tags/' + 'b'.repeat(40)) return { object: { type: 'commit', sha: state.tag } }
    if (path.startsWith('/releases?'))
      return [
        ...(state.higher ? [{ tag_name: 'v2.1.0' }] : []),
        ...(state.release ? [structuredClone(state.release)] : []),
        { tag_name: previous },
      ]
    if (path === '/contents/README.md?ref=main')
      return { sha: String(state.rev), content: Buffer.from(state.readme).toString('base64') }
    if (path === '/contents/README.md' && method === 'PUT') {
      assert.equal(json.branch, 'main')
      assert.equal(state.release.draft, false)
      assert.equal(json.sha, String(state.rev))
      state.readme = Buffer.from(json.content, 'base64').toString('utf8')
      state.rev++
      return {}
    }
    if (path === '/releases' && method === 'POST') {
      assert.equal(state.release, null)
      assert.equal(json.draft, true)
      assert.equal(json.target_commitish, sha)
      state.release = {
        ...json,
        id: 9,
        assets: [],
        html_url: 'https://github.com/' + repo + '/releases/tag/' + tag,
      }
      return structuredClone(state.release)
    }
    if (path.startsWith('/releases/9/assets?name=') && method === 'POST') {
      assert.equal(state.release.draft, true)
      const f = files.find((f) => f.path === file)
      assert.ok(f && path.endsWith(f.name))
      const asset = { ...f, state: 'uploaded' }
      if (state.corrupt) asset.digest = 'invalid'
      state.release.assets.push(asset)
      return asset
    }
    if (path === '/releases/9' && method === 'GET') return structuredClone(state.release)
    if (path === '/releases/9' && method === 'PATCH') {
      assert.equal(state.release.assets.length, 10)
      assert.equal(json.make_latest, 'true')
      state.release = { ...state.release, ...json }
      return structuredClone(state.release)
    }
    if (path === '/releases/latest') return structuredClone(state.release)
    throw Error('Unexpected operation ' + method + ' ' + path)
  }
  return { state, api }
}

test('publish checks all ten uploads before going live, then updates the current README once', async () => {
  const { state, api } = remote()
  await publish(async (path, opt) => {
    if (path === '/releases/latest') {
      state.readme += '并发编辑\n'
      state.rev++
    }
    return api(path, opt)
  }, plan)
  assert.equal(state.release.draft, false)
  assert.ok(state.readme.endsWith('并发编辑\n'))
  assert.ok(state.readme.includes('/download/v2.0.0/'))
  assert.equal(state.ops.length, 13)
  assert.deepEqual(state.ops.slice(-2), ['PATCH /releases/9', 'PUT /contents/README.md'])
  await publish(api, plan)
  assert.equal(state.ops.length, 13)
})

test('release stops for a changed tag, an unrelated draft, a newer version or a missing README region', async () => {
  for (const defaults of [
    { tag: 'e'.repeat(40) },
    { release: { tag_name: tag, body: 'manual draft', draft: true } },
    { higher: true },
    { readme: 'missing' },
  ]) {
    const { state, api } = remote()
    Object.assign(state, defaults)
    await assert.rejects(publish(api, plan))
    assert.deepEqual(state.ops, [])
  }
})

test('a corrupt upload leaves a draft; a network retry reuses matching assets only', async () => {
  const bad = remote()
  bad.state.corrupt = true
  await assert.rejects(publish(bad.api, plan))
  assert.equal(bad.state.release.draft, true)
  assert.equal(bad.state.readme, original)
  const { state, api } = remote()
  await assert.rejects(
    publish(async (path, opt) => {
      if (state.release?.assets.length === 3) throw Error('offline')
      return api(path, opt)
    }, plan),
  )
  assert.ok(state.release.draft)
  await publish(api, plan)
  assert.equal(state.release.assets.length, 10)
  assert.equal(state.ops.filter((s) => s.includes('/assets?')).length, 10)
  assert.ok(!state.release.draft)
})

test('published assets are not overwritten when retrying just the failed README update', async () => {
  const { state, api } = remote()
  await assert.rejects(
    publish(async (path, opt) => {
      if (path === '/contents/README.md') throw Error('conflict')
      return api(path, opt)
    }, plan),
  )
  assert.ok(!state.release.draft)
  assert.equal(state.readme, original)
  const count = state.ops.length
  await publish(api, plan)
  assert.deepEqual(state.ops.slice(count), ['PUT /contents/README.md'])
})
