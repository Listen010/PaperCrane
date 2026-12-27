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
import { planDispatch, planSummary, request } from '../scripts/distribute/dispatch.mjs'
import { currentMain, mainMode } from '../scripts/distribute/main.mjs'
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

test('tag push requires a newly created stable tag, never moved or deleted refs', () => {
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

const main = {
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_RUN_ID: '1234',
  PREVIOUS_TAG: previous,
  RELEASE_TAG: tag,
}
const selected = { ref: 'main', inputs: { bump: '大版本 (major)', publish: 'true', version: '' } }
const automatic = allowPublish(main, selected)

const pushEnv = {
  ...main,
  GITHUB_EVENT_NAME: 'push',
  GITHUB_SHA: sha,
  GITHUB_REPOSITORY: repo,
  GITHUB_WORKFLOW_REF: repo + '/.github/workflows/pages.yml@refs/heads/main',
  GITHUB_ACTOR: 'maintainer',
  PAPERCRANE_AUTO_RELEASE: 'true',
  MAIN_MODE: 'publish',
  TESTED_SHA: sha,
  RELEASE_MODE: 'main',
  RELEASE_BASE: 'a'.repeat(40),
}
const event = {
  ref: 'refs/heads/main',
  after: sha,
  head_commit: { id: sha, message: 'feat!: replace the old draft format' },
  created: false,
  forced: false,
  deleted: false,
}
const history = {
  base: pushEnv.RELEASE_BASE,
  head: sha,
  commits: [{ sha, subject: event.head_commit.message }],
}

test('main release is off unless the exact repository switch is set for a real update', () => {
  for (const setting of [undefined, '', 'false', '0', '1', 'on', 'True', 'true ', 'preview ', 'publish']) {
    const env = { ...pushEnv, PAPERCRANE_AUTO_RELEASE: setting }
    assert.equal(mainMode(env, event), 'off')
    assert.throws(() => allowPublish(env, event, '1.5.3', history))
  }
  for (const change of [
    { ref: 'refs/heads/other' },
    { after: 'e'.repeat(40) },
    { created: true },
    { forced: true },
    { deleted: true },
    { head_commit: null },
    { head_commit: { id: 'b'.repeat(40) } },
    { head_commit: { id: sha, message: 'docs: refresh PaperCrane downloads for v1.5.3\n' } },
  ]) {
    const invalid = { ...event, ...change }
    assert.equal(mainMode(pushEnv, invalid), 'off')
    assert.throws(() => allowPublish(pushEnv, invalid, '1.5.3', history))
  }
  assert.equal(mainMode({ ...pushEnv, GITHUB_ACTOR: 'github-actions[bot]' }, event), 'off')
})

test('main preview always infers the version, without permission to publish or override the tag', () => {
  const env = { ...pushEnv, PAPERCRANE_AUTO_RELEASE: 'preview', MAIN_MODE: 'preview' }
  const extra = { ...event, inputs: { version: 'v5.0.0', publish: true, bump: '修订版本 (patch)' } }
  assert.equal(mainMode(env, extra), 'preview')
  const req = request(env, extra)
  assert.equal(req.publish, false)
  const result = planDispatch(req, [previous], '1.5.3', '', () => history)
  assert.equal(result.tag, tag)
  assert.equal(result.mode, 'preview')
  assert.throws(() => allowPublish(env, extra, '1.5.3', history), /演练/)
  assert.throws(() => allowPublish({ ...env, MAIN_MODE: 'publish' }, extra, '1.5.3', history))
  assert.equal(
    planDispatch(req, [previous], '1.5.3', '', () => ({ ...history, commits: [] })).mode,
    'unchanged',
  )
})

test('main publication revalidates the tested SHA, caller, switch, selected mode, base and inferred version', () => {
  for (const change of [
    { GITHUB_EVENT_NAME: 'pull_request' },
    { GITHUB_REF: 'refs/heads/work' },
    { GITHUB_WORKFLOW_REF: 'another' },
    { GITHUB_RUN_ID: '' },
    { GITHUB_ACTOR: 'github-actions[bot]' },
    { TESTED_SHA: undefined },
    { TESTED_SHA: 'b'.repeat(40) },
    { MAIN_MODE: 'preview' },
    { MAIN_MODE: undefined },
    { RELEASE_MODE: 'automatic' },
    { RELEASE_MODE: 'preview' },
    { RELEASE_BASE: '' },
    { RELEASE_TAG: 'v1.5.4' },
    { GITHUB_SHA: 'e'.repeat(40) },
  ]) {
    assert.throws(() => allowPublish({ ...pushEnv, ...change }, event, '1.5.3', history))
  }
  assert.throws(() => allowPublish(pushEnv, event, '1.5.3', { ...history, commits: [] }))
})

test('the three choices compute numeric upgrades, with a read-only preview by default', () => {
  const releases = stableTags([
    { tag_name: 'v1.2.9' },
    { tag_name: 'v1.5.3' },
    { tag_name: 'v2.0.0', draft: true },
    { tag_name: 'v3.0.0', prerelease: true },
    { tag_name: 'v5.2.1-beta' },
  ])
  for (const [bump, next] of [
    ['修订版本 (patch)', 'v1.5.4'],
    ['小版本 (minor)', 'v1.6.0'],
    ['大版本 (major)', 'v2.0.0'],
  ]) {
    const req = request(main, { inputs: { bump, publish: 'false' } })
    const dry = planDispatch(req, releases, '0.0.1')
    assert.deepEqual(dry, { tag: next, previous, mode: 'preview' })
    const summary = planSummary(req, dry, '0.0.1')
    assert.ok(summary.includes('只读演练') && summary.includes(bump + ' | v1.5.3 | ' + next + ' | ✓'))
    assert.equal(planDispatch({ ...req, publish: true }, releases).mode, 'automatic')
    assert.deepEqual(allowPublish({ ...main, RELEASE_TAG: next }, { inputs: { bump, publish: true } }), {
      runId: '1234',
      previous,
    })
  }
  assert.equal(planDispatch(request(main, {}), [], '0.9.9').tag, 'v0.9.10')
  assert.equal(candidate('v1.19.99', '', '小版本 (minor)'), 'v1.20.0')
  assert.throws(() => candidate('v1.0.999999999'))
  const custom = request(main, { inputs: { version: 'v3.4.5' } })
  assert.equal(planDispatch(custom, releases).tag, 'v3.4.5')
})

test('the publisher independently checks the event, branch, explicit consent and selected upgrade', () => {
  for (const inputs of [
    {},
    { publish: 'true' },
    { ...selected.inputs, publish: 'false' },
    { ...selected.inputs, publish: false },
    { ...selected.inputs, publish: '1' },
    { ...selected.inputs, version: 'v2.0.0' },
    { ...selected.inputs, bump: 'custom' },
    { ...selected.inputs, bump: '小版本 (minor)' },
  ])
    assert.throws(() => allowPublish(main, { inputs }))
  for (const env of [
    { GITHUB_REF: 'refs/heads/work' },
    { GITHUB_REF: 'refs/tags/v1.5.3' },
    { GITHUB_RUN_ID: '' },
    { RELEASE_TAG: 'v2.0.1' },
    { PREVIOUS_TAG: undefined },
    { GITHUB_EVENT_NAME: 'workflow_call' },
  ])
    assert.throws(() => allowPublish({ ...main, ...env }, selected))
  assert.throws(() => allowPublish(main, { ...selected, ref: 'work' }))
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
function remote({ createTag = false } = {}) {
  const state = {
    tag: createTag ? null : sha,
    head: sha,
    annotation: null,
    release: null,
    readme: original,
    rev: 0,
    ops: [],
    higher: false,
  }
  const tagSha = 'b'.repeat(40)
  const api = async (path, { method = 'GET', json, file } = {}) => {
    if (method !== 'GET') state.ops.push(method + ' ' + path)
    if (path === '/git/ref/heads/main') return { object: { type: 'commit', sha: state.head } }
    if (path === '/commits/' + state.head) return state.tip || { sha: state.head }
    if (path === '/git/matching-refs/tags/' + tag)
      return [{ ref: 'refs/tags/' + tag + '-rc.1' }, ...(state.tag ? [{ ref: 'refs/tags/' + tag }] : [])]
    if (path === '/git/tags' && method === 'POST') {
      assert.equal(json.tag, tag)
      assert.equal(json.type, 'commit')
      assert.equal(json.object, sha)
      state.annotation = { tag, message: json.message + '\n', sha: tagSha, object: { type: 'commit', sha } }
      return state.annotation
    }
    if (path === '/git/refs' && method === 'POST') {
      assert.equal(state.tag, null)
      assert.deepEqual(json, { ref: 'refs/tags/' + tag, sha: tagSha })
      state.tag = sha
      return {}
    }
    if (path === '/git/ref/tags/' + tag) {
      assert.ok(state.tag)
      return { object: { type: 'tag', sha: tagSha } }
    }
    if (path === '/git/tags/' + tagSha)
      return state.annotation || { object: { type: 'commit', sha: state.tag } }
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

test('tested main push uses one annotated tag and publishes once, while superseded pushes make no writes', async () => {
  assert.equal(mainMode(pushEnv, event), 'publish')
  const result = planDispatch(request(pushEnv, event), [previous], '1.5.3', '', () => history)
  assert.equal(result.mode, 'main')
  assert.equal(result.tag, tag)
  const intent = allowPublish(pushEnv, event, '1.5.3', history)
  assert.deepEqual(intent, { runId: '1234', previous, fromMain: true })
  const { state, api } = remote({ createTag: true })
  const cmd = { ...plan, automatic: intent }
  state.head = 'f'.repeat(40)
  assert.equal(await publish(api, cmd), null)
  assert.deepEqual(state.ops, [])
  state.head = sha
  assert.equal(await publish(api, cmd), 'https://github.com/' + repo + '/releases/tag/' + tag)
  assert.equal(state.tag, sha)
  assert.deepEqual(state.ops.slice(0, 3), ['POST /git/tags', 'POST /git/refs', 'POST /releases'])
  assert.equal(state.release.assets.length, 10)
  assert.equal(state.release.draft, false)
  assert.equal(state.rev, 1)
  assert.ok(state.readme.includes('/download/' + tag + '/'))
  state.head = 'e'.repeat(40)
  await publish(api, cmd)
  assert.equal(state.ops.length, 15)
})

test('a preceding release refreshing only README on top of a tested push cannot hide that push', async () => {
  const { api, state } = remote({ createTag: true })
  state.head = 'f'.repeat(40)
  const tip = {
    sha: state.head,
    parents: [{ sha }],
    committer: { login: 'github-actions[bot]' },
    files: [{ filename: 'README.md', status: 'modified' }],
    commit: { message: 'docs: refresh PaperCrane downloads for v1.5.3' },
  }
  for (const extra of [
    { parents: [{ sha: 'c'.repeat(40) }] },
    { parents: [{ sha }, { sha }] },
    { committer: { login: 'someone' } },
    { files: [...tip.files, { filename: 'script.mjs' }] },
    { files: [{ filename: 'README.md', status: 'renamed' }] },
    { commit: { message: 'other change' } },
  ]) {
    state.tip = { ...tip, ...extra }
    assert.equal(await currentMain(api, sha), false)
  }
  state.tip = tip
  assert.equal(await currentMain(api, sha), true)
  assert.equal(await currentMain(api, sha, false), false)
  await publish(api, { ...plan, automatic: allowPublish(pushEnv, event, '1.5.3', history) })
  assert.equal(state.tag, sha)
  assert.equal(state.rev, 1)
})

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

test('one dispatch creates one annotated tag, one public Release and one README change even on reruns', async () => {
  const { state, api } = remote({ createTag: true })
  await publish(api, { ...plan, automatic })
  assert.deepEqual(state.ops.slice(0, 3), ['POST /git/tags', 'POST /git/refs', 'POST /releases'])
  assert.equal(state.tag, sha)
  assert.equal(state.release.assets.length, 10)
  assert.equal(state.release.draft, false)
  assert.equal(state.rev, 1)
  assert.equal(state.ops.length, 15)
  const refs = 'tag\t' + tag + '\t' + state.annotation.message.trimEnd()
  const req = request(main, selected)
  const again = planDispatch(req, [tag, previous], '1.5.3', refs)
  assert.deepEqual(again, { tag, previous, mode: 'automatic' })
  assert.throws(() => planDispatch(req, ['v3.0.0', tag, previous], '1.5.3', refs))
  state.head = 'f'.repeat(40) // The README update moved main.
  await publish(api, { ...plan, automatic })
  assert.equal(state.ops.length, 15)
  await assert.rejects(publish(api, { ...plan, automatic: { ...automatic, runId: '1235' } }), /不属于/)
  assert.equal(state.ops.length, 15)
})

test('dispatch stops before writes on a stale base, changed main, occupied tag or invalid README', async () => {
  const req = request(main, selected)
  for (const ref of ['tag\tv2.0.0\tother', 'commit\tv2.0.0\tlightweight'])
    assert.throws(() => planDispatch(req, [previous], '1.5.3', ref), /已存在/)
  for (const defaults of [{ head: 'c'.repeat(40) }, { tag: sha }, { readme: 'invalid' }, { higher: true }]) {
    const { state, api } = remote({ createTag: true })
    Object.assign(state, defaults)
    await assert.rejects(publish(api, { ...plan, automatic }))
    assert.deepEqual(state.ops, [])
  }
  const { state, api } = remote({ createTag: true })
  await assert.rejects(publish(api, { ...plan, automatic: { ...automatic, previous: 'v1.4.0' } }), /基准/)
  assert.deepEqual(state.ops, [])
})

test('a concurrent ref creation never triggers overwrite or publication, interrupted owned tags are reusable', async () => {
  const race = remote({ createTag: true })
  await assert.rejects(
    publish(
      async (path, opts) => {
        if (path === '/git/refs') {
          assert.equal(opts.method, 'POST')
          throw Error('422 Reference already exists')
        }
        return race.api(path, opts)
      },
      { ...plan, automatic },
    ),
    /422/,
  )
  assert.deepEqual(race.state.ops, ['POST /git/tags'])
  const { state, api } = remote({ createTag: true })
  await assert.rejects(
    publish(
      async (path, opts) => {
        if (path === '/releases') throw Error('offline')
        return api(path, opts)
      },
      { ...plan, automatic },
    ),
    /offline/,
  )
  assert.deepEqual(state.ops, ['POST /git/tags', 'POST /git/refs'])
  await publish(api, { ...plan, automatic })
  assert.equal(state.ops.length, 15)
  assert.equal(state.release.draft, false)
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
