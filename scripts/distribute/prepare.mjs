import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { github, releases } from './github.mjs'
import { candidate, compare, stableTags, updateReadme, version } from './model.mjs'

const {
  GITHUB_REPOSITORY: repo,
  GITHUB_OUTPUT: output,
  GITHUB_EVENT_NAME: event,
  GITHUB_REF: ref,
  GH_TOKEN,
  PREVIEW_TAG,
  RELEASE_TAG: prepared,
} = process.env
if (!output || !['workflow_dispatch', 'push'].includes(event))
  throw Error('请在 Actions 的临时构建目录中运行')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
let tag = prepared
if (!tag) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  const tags = stableTags(await releases(github(repo, GH_TOKEN)))
  tag =
    event === 'push'
      ? ref.replace(/^refs\/tags\//, '')
      : PREVIEW_TAG?.trim() || candidate(tags[0], pkg.version)
  version(tag)
  if (event === 'push') {
    if (ref !== 'refs/tags/' + tag || git('rev-parse', ref + '^{commit}') !== git('rev-parse', 'HEAD'))
      throw Error('标签和检出的提交不一致')
    git('merge-base', '--is-ancestor', 'HEAD', 'refs/remotes/origin/main')
  }
  if (tags[0] && compare(tag, tags[0]) < 0) throw Error('版本低于已发布的正式版')
  const previous = tags.find((t) => compare(t, tag) < 0) || ''
  appendFileSync(output, 'tag=' + tag + '\nprevious=' + previous + '\n')
}
// Stamp only the disposable checkout. The site, API, launcher, album and ZIP
// names all read package.json, even if the tag was the only version change.
pkg.version = version(tag)
const readme = updateReadme(readFileSync('README.md', 'utf8'), repo, tag)
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n')
writeFileSync('README.md', readme)
console.log(event === 'push' ? '正式发布' : '只读演练', tag)
