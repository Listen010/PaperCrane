import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { auto, classify, decide, readHistory } from '../scripts/distribute/history.mjs'
import { planDispatch, planSummary, request } from '../scripts/distribute/dispatch.mjs'
import { allowPublish } from '../scripts/distribute/publish.mjs'

const previous = 'v1.5.3'
const base = 'a'.repeat(40),
  head = 'b'.repeat(40)
const env = {
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_SHA: head,
  GITHUB_RUN_ID: '42',
  PREVIOUS_TAG: previous,
  RELEASE_BASE: base,
}
const event = { ref: 'main', inputs: { bump: '自动判断 (auto)', publish: 'true' } }
const live = request(env, event)
const preview = request(env, { inputs: { bump: auto, publish: 'false' } })
const commit = (n, subject, body = '') => ({ sha: n.toString(16).padStart(40, '0'), subject, body })
const history = (...commits) => ({ base, head, commits })
const fix = commit(1, 'fix: correct punctuation')
const feat = commit(2, 'feat(editor): add template preview')
const breaking = commit(3, 'chore: change API', 'Migration guide\n\nBREAKING CHANGE: remove the old endpoint')
const bot = commit(4, 'docs: refresh PaperCrane downloads for v1.5.3')

test('automatic version uses explicit markers before natural language in Chinese and English', () => {
  for (const subject of [
    'feat!: remove API',
    'refactor(parser)!: change output',
    'fix(api)！：更换字段',
    'BREAKING CHANGE: drop v1',
    '破坏性变更：修改草稿格式',
    '不兼容变更: 更换接口',
  ])
    assert.equal(classify({ subject }).level, '大版本 (major)', subject)
  for (const body of [
    'BREAKING CHANGE:\nremove v1',
    'BREAKING-CHANGE: removed',
    'notes\r\n\r\nBREAKING CHANGE: incompatible',
    '破坏性变更：删除接口',
  ])
    assert.equal(classify({ subject: 'fix: parser', body }).level, '大版本 (major)', body)
  for (const subject of [
    'feat: 新增功能',
    'FEAT(排版): 导出',
    '新增配图',
    '支持多图导出',
    '为编辑器增加支持的主题',
    '在编辑器中新增目录',
    'Support relative paths',
    'Add a theme',
    'Introduced automatic backups',
  ])
    assert.equal(classify({ subject }).level, '小版本 (minor)', subject)
  for (const subject of [
    'fix: add missing heading',
    'fix(api): support invalid paths',
    'docs: 新增发布说明',
    '修复新增样式',
    '添加测试',
    '新增文档',
    'Add tests for export',
    'README',
    '不再支持的格式提示',
    'refactor: async calls',
  ])
    assert.equal(classify({ subject }).level, '修订版本 (patch)', subject)
  const body =
    'Use BREAKING CHANGE: to mark removals.\n\n```text\nBREAKING CHANGE: example\n```\n> BREAKING CHANGE: example'
  assert.equal(classify({ subject: 'docs: convention', body }).level, '修订版本 (patch)')
  assert.equal(
    classify({ subject: 'docs: notes', body: '  ~~~\nBREAKING CHANGE: example' }).level,
    '修订版本 (patch)',
  )
})

test('auto picks the highest level once, with the same calculation on preview and publication', () => {
  for (const [commits, expected] of [
    [[fix, bot], 'v1.5.4'],
    [[commit(8, 'chore: update scripts')], 'v1.5.4'],
    [[fix, feat, bot], 'v1.6.0'],
    [[feat, fix, breaking, bot], 'v2.0.0'],
  ]) {
    const input = history(...commits)
    for (const req of [live, preview]) {
      const result = planDispatch(req, [previous], '1.0.0', '', (from) => {
        assert.equal(from, previous)
        return input
      })
      assert.equal(result.tag, expected)
      assert.equal(result.mode, req.publish ? 'automatic' : 'preview')
      assert.ok(planSummary(req, result, '1.0.0', 'owner/repo').includes('v1.5.3 → ' + expected))
    }
    const checked = { ...env, RELEASE_TAG: expected }
    assert.deepEqual(allowPublish(checked, event, '1.0.0', input), { runId: '42', previous })
    assert.throws(
      () => allowPublish(checked, { inputs: { bump: auto, publish: 'false' } }, '1.0.0', input),
      /演练/,
    )
  }
})

test('automated README changes, no commits and a reverted feature do not trigger publication', () => {
  const undo = commit(
    5,
    'Revert "feat(editor): add template preview"',
    'This reverts commit ' + feat.sha + '.',
  )
  for (const input of [history(), history(bot), history(undo, feat, bot)]) {
    const plan = planDispatch(live, [previous], '1.5.3', '', () => input)
    assert.equal(plan.mode, 'unchanged')
    assert.equal(plan.tag, '')
    assert.match(planSummary(live, plan, '1.5.3', 'owner/repo'), /不创建标签/)
    assert.throws(() => allowPublish({ ...env, RELEASE_TAG: 'v1.5.4' }, event, '1.5.3', input))
  }
  assert.equal(decide(history(undo, feat, fix)).bump, '修订版本 (patch)')
  assert.equal(decide(history(undo)).bump, '修订版本 (patch)')
  const redo = commit(6, 'Revert "Revert feature"', 'This reverts commit ' + undo.sha + '.')
  assert.equal(decide(history(redo, undo, feat)).bump, '小版本 (minor)')
})

test('auto reruns pin the prior range and reject moved or substituted inputs before writing', () => {
  const tag = 'v1.6.0'
  const refs = 'tag\t' + tag + '\tPaperCrane ' + tag + ' (Actions run 42)'
  const again = planDispatch(live, [tag, previous], '1.0.0', refs, (from) => {
    assert.equal(from, previous)
    return history(feat)
  })
  assert.equal(again.tag, tag)
  assert.throws(
    () => planDispatch(live, [previous], '1.0.0', 'commit\t' + tag + '\tother', () => history(feat)),
    /已存在/,
  )
  for (const change of [
    { RELEASE_TAG: 'v2.0.0' },
    { RELEASE_BASE: 'c'.repeat(40) },
    { GITHUB_SHA: base },
    { RELEASE_BASE: '' },
  ])
    assert.throws(
      () => allowPublish({ ...env, RELEASE_TAG: tag, ...change }, event, '1.0.0', history(feat)),
      /发生变化/,
    )
  assert.throws(
    () => allowPublish({ ...env, RELEASE_TAG: tag }, event, '1.0.0', history(breaking)),
    /发生变化/,
  )
  const custom = request(env, { inputs: { bump: auto, version: 'v9.0.0' } })
  assert.equal(planDispatch(custom, [previous], '1.0.0', '', () => assert.fail()).tag, 'v9.0.0')
  assert.equal(planDispatch(preview, [], '0.8.9', '', () => history(feat)).tag, 'v0.9.0')
})

test('all commits count even beyond the report size, without interpolating Markdown or body text', () => {
  const tail = commit(100, 'feat!: a | ` [label](link)', 'BODY-MUST-NOT-APPEAR')
  const commits = Array.from({ length: 95 }, (_, i) => commit(i, 'fix: maintenance'))
  const result = planDispatch(preview, [previous], '1.5.3', '', () => history(...commits, tail, bot))
  assert.equal(result.tag, 'v2.0.0')
  const summary = planSummary(preview, result, '1.5.3', 'owner/repo')
  assert.equal(summary.match(/\/commit\//g).length, 30)
  assert.ok(summary.includes(tail.sha) && summary.includes('分析 96 条'))
  assert.doesNotMatch(summary, /BODY-MUST-NOT-APPEAR|refresh PaperCrane|a \| `/)
})

test('Git reader preserves multiline breaking footers and never uses an incomplete range', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'papercrane-git-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgSign=false', ...args],
      {
        cwd,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, HOME: cwd, USERPROFILE: cwd, SystemRoot: process.env.SystemRoot },
      },
    )
  git('init', '--quiet')
  git('commit', '--allow-empty', '-m', 'feat: editor')
  git('commit', '--allow-empty', '-m', 'fix: change API', '-m', 'BREAKING CHANGE: remove an option')
  const input = readHistory('', { cwd })
  assert.equal(input.commits.length, 2)
  assert.equal(input.commits[0].subject, 'fix: change API')
  assert.equal(decide(input).bump, '大版本 (major)')
  assert.throws(() => readHistory('v9.9.9', { cwd }), /无法从当前提交追溯/)
  assert.throws(() => readHistory('--all', { cwd }), /正式标签/)
})
