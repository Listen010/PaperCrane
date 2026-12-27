// Runs only after the platform matrix and the complete archive check. This job
// installs no dependencies and runs no code from the downloaded archives.
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { github, releases } from './github.mjs'
import { checksums, fingerprint, inventory } from './manifest.mjs'
import { candidate, compare, stableTags, updateReadme, version } from './model.mjs'
import { checkOwner, ensureTag, request } from './dispatch.mjs'
import { auto, recheck } from './history.mjs'
import { superseded } from './main.mjs'

export async function publish(api, { repo, tag, sha, body, files, automatic }) {
  version(tag)
  const marker = '<!-- papercrane-release:' + sha + ' -->'
  if (!/^[a-f0-9]{40}$/.test(sha) || !body.endsWith(marker + '\n')) throw Error('更新日志与待发布提交不符')

  async function checkTag() {
    let { object } = await api('/git/ref/tags/' + tag)
    const annotation = object.type === 'tag' ? await api('/git/tags/' + object.sha) : null
    if (automatic) checkOwner(annotation, tag, automatic.runId)
    if (annotation) object = annotation.object
    if (object.type !== 'commit' || object.sha !== sha) throw Error('标签已变化，停止发布')
  }
  async function readme() {
    const info = await api('/contents/README.md?ref=main')
    const old = Buffer.from(info.content, 'base64').toString('utf8')
    return { sha: info.sha, old, next: updateReadme(old, repo, tag) }
  }
  function match(existing, complete) {
    if (complete && existing.length !== files.length) throw Error('发布文件数量不完整')
    for (const item of existing) {
      const file = files.find((f) => f.name === item.name)
      if (!file || file.digest !== item.digest || file.size !== item.size || item.state !== 'uploaded') {
        throw Error('远端文件与本次构建不符，未覆盖 ' + item.name)
      }
    }
    if (complete && !files.every((file) => existing.some((x) => x.name === file.name)))
      throw Error('发布文件缺失')
  }

  const list = await releases(api)
  const highest = stableTags(list)[0]
  if (highest && compare(highest, tag) > 0) throw Error('已有更新的正式版，停止发布')
  let release = list.find((r) => r.tag_name === tag)
  if (release && (release.prerelease || !release.body?.includes(marker)))
    throw Error('同名版本已存在，不会覆盖')
  await readme() // Validate the managed region before any public change.
  if (automatic && (await ensureTag(api, { tag, sha, release, highest, automatic })) === 'superseded')
    return null
  await checkTag()
  if (!release) {
    release = await api('/releases', {
      method: 'POST',
      json: {
        tag_name: tag,
        target_commitish: sha,
        name: '纸鹤排版 ' + tag,
        body,
        draft: true,
        prerelease: false,
      },
    })
    if (!release.draft) throw Error('未能创建发布草稿')
  }
  const id = release.id
  const route = '/releases/' + id
  if (release.draft) {
    // A retry can resume an owned draft, never clobber another upload.
    match(release.assets, false)
    for (const file of files) {
      if (release.assets.some((a) => a.name === file.name)) continue
      const asset = await api(route + '/assets?name=' + encodeURIComponent(file.name), {
        method: 'POST',
        file: file.path,
      })
      match([asset], false)
    }
    release = await api(route)
    match(release.assets, true)
    if (!release.draft || release.tag_name !== tag || !release.body.includes(marker))
      throw Error('草稿在上传期间已变化')
    await checkTag()
    const newer = stableTags(await releases(api))[0]
    if (newer && compare(newer, tag) > 0) throw Error('已有更新版本，保留草稿')
    release = await api(route, {
      method: 'PATCH',
      json: { draft: false, prerelease: false, make_latest: 'true' },
    })
  }
  // An interrupted run may already have published. Do not modify existing
  // public files, only repair the README if this is still the latest release.
  match(release.assets, true)
  if (release.draft || release.prerelease || release.tag_name !== tag) throw Error('正式版状态异常')
  const latest = await api('/releases/latest')
  if (latest.id !== id) throw Error('最新版已变化，不更新 README')
  const current = await readme()
  if (current.old !== current.next) {
    await api('/contents/README.md', {
      method: 'PUT',
      json: {
        message: 'docs: refresh PaperCrane downloads for ' + tag,
        branch: 'main',
        sha: current.sha,
        content: Buffer.from(current.next).toString('base64'),
      },
    })
  }
  const confirmed = await readme()
  if (confirmed.old !== confirmed.next) throw Error('README 下载区更新未生效')
  return release.html_url
}

export function allowPublish(env, event, fallback, history) {
  const { GITHUB_EVENT_NAME: name, GITHUB_REF: ref, RELEASE_TAG: tag } = env
  version(tag)
  if (name === 'workflow_dispatch' || (name === 'push' && ref === 'refs/heads/main')) {
    const req = request(env, event)
    if (!req.publish) throw Error('演练没有发布权限')
    if (req.fromMain && env.RELEASE_MODE !== 'main') throw Error('没有通过 main 全自动发布检查')
    const previous = env.PREVIOUS_TAG
    if (typeof previous !== 'string') throw Error('缺少基准版本')
    if (req.bump === auto) recheck(env, fallback, history)
    else if (tag !== candidate(previous, fallback, req.bump)) throw Error('目标版本不符合本次选定的升级幅度')
    return { runId: req.runId, previous, ...(req.fromMain && { fromMain: true }) }
  }
  if (
    name !== 'push' ||
    ref !== 'refs/tags/' + tag ||
    event.ref !== ref ||
    !event.created ||
    event.deleted ||
    event.forced
  ) {
    throw Error('仅新建正式标签可发布')
  }
}

if (import.meta.main) {
  const {
    GITHUB_REPOSITORY: repo,
    GITHUB_SHA: sha,
    RELEASE_TAG: tag,
    GH_TOKEN,
    RUNNER_TEMP: temp,
  } = process.env
  const automatic = allowPublish(
    process.env,
    JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')),
    JSON.parse(readFileSync('package.json', 'utf8')).version,
  )
  const files = await inventory(join(temp, 'packages'), tag)
  const sums = join(temp, 'plan', 'SHA256SUMS.txt')
  if (readFileSync(sums, 'utf8') !== checksums(files)) throw Error('待上传文件与校验清单不符')
  files.push({ name: 'SHA256SUMS.txt', path: sums, ...(await fingerprint(sums)) })
  const body = readFileSync(join(temp, 'plan', 'RELEASE_NOTES.md'), 'utf8')
  const url = await publish(github(repo, GH_TOKEN), { repo, tag, sha, body, files, automatic })
  console.log(url || superseded)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      url ? '## [' + tag + ' 已发布](' + url + ')\n\n已核验十个附件和 README 下载区。\n' : superseded + '\n',
    )
}
