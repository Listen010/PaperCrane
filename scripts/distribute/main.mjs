import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { auto } from './history.mjs'
import { isDownloadRefresh } from './model.mjs'

const branch = 'refs/heads/main'

// Missing, misspelled and non-literal values are all off. A preview must
// never become a release through string truthiness or a workflow input.
export function mainMode(env, event) {
  const { PAPERCRANE_AUTO_RELEASE: setting, GITHUB_SHA: sha } = env
  if (setting !== 'true' && setting !== 'preview') return 'off'
  if (
    env.GITHUB_EVENT_NAME !== 'push' ||
    env.GITHUB_REF !== branch ||
    event.ref !== branch ||
    event.created !== false ||
    event.deleted !== false ||
    event.forced !== false ||
    !/^[a-f0-9]{40}$/.test(sha) ||
    event.after !== sha ||
    event.head_commit?.id !== sha ||
    env.GITHUB_ACTOR === 'github-actions[bot]' ||
    isDownloadRefresh(event.head_commit.message?.split('\n')[0] || '')
  )
    return 'off'
  return setting === 'true' ? 'publish' : 'preview'
}

// Re-evaluate the original push in the planning and writing jobs. The
// workflow inputs must agree with the repository setting and tested commit.
export function mainRequest(env, event) {
  const mode = mainMode(env, event)
  if (
    mode === 'off' ||
    mode !== env.MAIN_MODE ||
    env.TESTED_SHA !== env.GITHUB_SHA ||
    env.GITHUB_WORKFLOW_REF !== env.GITHUB_REPOSITORY + '/.github/workflows/pages.yml@' + branch ||
    !/^[1-9]\d*$/.test(env.GITHUB_RUN_ID)
  )
    throw Error('main 自动发布开关、推送事件或测试提交不匹配')
  return { publish: mode === 'publish', bump: auto, preview: '', runId: env.GITHUB_RUN_ID, fromMain: true }
}

export const superseded = 'main 已有更新的提交，跳过旧提交的版本发布。'

export async function currentMain(api, sha, allowRefresh = true) {
  const { object } = await api('/git/ref/heads/main')
  if (object.type !== 'commit' || !/^[a-f0-9]{40}$/.test(object.sha)) throw Error('无法确认 main 的最新提交')
  if (object.sha === sha) return true
  if (!allowRefresh) return false
  // A previous release can finish uploading after a new push. Its README
  // commit doesn't trigger another test run. Accept only this direct child.
  const tip = await api('/commits/' + object.sha)
  return (
    tip.sha === object.sha &&
    tip.committer?.login === 'github-actions[bot]' &&
    tip.parents?.length === 1 &&
    tip.parents[0].sha === sha &&
    tip.files?.length === 1 &&
    tip.files[0].filename === 'README.md' &&
    tip.files[0].status === 'modified' &&
    isDownloadRefresh(tip.commit.message)
  )
}

if (import.meta.main) {
  const env = process.env
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
  const mode = mainMode(env, event)
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (sha !== env.GITHUB_SHA) throw Error('已测试的代码与推送提交不一致')
  appendFileSync(env.GITHUB_OUTPUT, `mode=${mode}\ntested_sha=${sha}\n`)
  const message = {
    off: '本次未启用自动发布。在线版仍按原流程部署。',
    preview: '仅演练。自动判断版本并验证下载包，跳过标签、Release 和 README 写入。',
    publish: '已启用。自动判断版本，所有发布包验证通过后才允许创建标签并发布。',
  }[mode]
  console.log('main', sha, mode, message)
  appendFileSync(env.GITHUB_STEP_SUMMARY, '## main 全自动发布\n\n' + message + '\n')
}
