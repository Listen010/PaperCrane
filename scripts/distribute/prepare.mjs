import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { github, releases } from './github.mjs'
import { compare, stableTags, updateReadme, version } from './model.mjs'
import { planDispatch, planSummary, request } from './dispatch.mjs'
import { currentMain } from './main.mjs'

const {
  GITHUB_REPOSITORY: repo,
  GITHUB_OUTPUT: output,
  GITHUB_EVENT_NAME: event,
  GITHUB_REF: ref,
  GH_TOKEN,
  GITHUB_EVENT_PATH: eventPath,
  GITHUB_STEP_SUMMARY: summary,
  RELEASE_TAG: prepared,
} = process.env
if (!output || !['workflow_dispatch', 'push'].includes(event))
  throw Error('请在 Actions 的临时构建目录中运行')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
let tag = prepared
if (!tag) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  const api = github(repo, GH_TOKEN)
  const tags = stableTags(await releases(api))
  let plan
  if (event === 'push' && ref.startsWith('refs/tags/')) {
    tag = ref.replace(/^refs\/tags\//, '')
    version(tag)
    if (ref !== 'refs/tags/' + tag || git('rev-parse', ref + '^{commit}') !== git('rev-parse', 'HEAD'))
      throw Error('标签和检出的提交不一致')
    git('merge-base', '--is-ancestor', 'HEAD', 'refs/remotes/origin/main')
    if (tags[0] && compare(tag, tags[0]) < 0) throw Error('版本低于已发布的正式版')
    plan = { tag, previous: tags.find((t) => compare(t, tag) < 0) || '', mode: 'tag' }
  } else {
    const req = request(process.env, JSON.parse(readFileSync(eventPath, 'utf8')))
    if (req.fromMain && git('rev-parse', 'HEAD') !== process.env.TESTED_SHA)
      throw Error('检出的提交与已测试的提交不一致')
    const refs = req.publish
      ? git('tag', '--list', 'v*', '--format=%(objecttype)%09%(refname:strip=2)%09%(contents:subject)')
      : ''
    plan =
      req.fromMain && !(await currentMain(api, process.env.TESTED_SHA))
        ? { tag: '', previous: tags[0] || '', mode: 'superseded' }
        : planDispatch(req, tags, pkg.version, refs)
    tag = plan.tag
    if (summary) appendFileSync(summary, planSummary(req, plan, pkg.version, repo))
  }
  const { previous, mode, decision } = plan
  appendFileSync(output, `tag=${tag}\nprevious=${previous}\nmode=${mode}\nbase=${decision?.base || ''}\n`)
  console.log('版本计划', { tag, previous, mode })
  if (decision) console.log('自动判断', decision.bump || '没有变更', '有效提交', decision.entries.length)
} else {
  // Only stamp disposable build checkouts, never the planning checkout.
  pkg.version = version(tag)
  const readme = updateReadme(readFileSync('README.md', 'utf8'), repo, tag)
  writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n')
  writeFileSync('README.md', readme)
  console.log('构建版本', tag)
}
