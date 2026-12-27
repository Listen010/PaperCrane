import { candidate, compare, levels, version } from './model.mjs'
import { auto, decide, decisionReport, readHistory } from './history.mjs'
import { currentMain, mainRequest, superseded } from './main.mjs'

// Read GitHub's original event in both the read-only build and the isolated
// publisher. An artifact or a job output alone can never opt in to publishing.
export function request(env, event) {
  if (env.GITHUB_EVENT_NAME === 'push') return mainRequest(env, event)
  const { inputs = {} } = event
  const publish = inputs.publish === 'true' || inputs.publish === true
  const bump = inputs.bump ?? (publish ? undefined : levels[2])
  if (bump !== auto && !levels.includes(bump)) throw Error('请选择自动判断、大版本、小版本或修订版本')
  const preview = inputs.version || ''
  if (publish) {
    if (
      env.GITHUB_REF !== 'refs/heads/main' ||
      (event.ref && !['main', 'refs/heads/main'].includes(event.ref))
    )
      throw Error('网页正式发布只能选择 main 分支')
    if (preview) throw Error('正式发布请留空自定义演练版本号')
    if (!/^[1-9]\d*$/.test(env.GITHUB_RUN_ID)) throw Error('缺少 Actions 运行编号')
  }
  return { publish, bump, preview: preview.trim(), runId: env.GITHUB_RUN_ID }
}

function tagSubject(tag, runId) {
  return 'PaperCrane ' + tag + ' (Actions run ' + runId + ')'
}

// git tag --format uses the object type, short name and annotation subject.
// A full rerun keeps the original version even after that Release went live.
export function planDispatch(req, stable, fallback, tagLines = '', history = readHistory) {
  const { publish, bump, preview, runId } = req
  const refs = tagLines.split('\n').map((line) => line.split('\t'))
  const owned = publish
    ? refs.filter(([type, name, subject]) => type === 'tag' && subject === tagSubject(name, runId))
    : []
  if (owned.length > 1) throw Error('同一次运行对应多个标签，请检查仓库')
  const pinned = owned[0]?.[1] || preview
  if (pinned) {
    version(pinned)
    if (stable[0] && compare(pinned, stable[0]) < 0) throw Error('已有更新的正式版，停止本次运行')
  }
  const previous = stable.find((t) => !pinned || compare(t, pinned) < 0) || ''
  const decision = bump === auto && !preview ? decide(history(previous)) : null
  if (decision && !decision.bump) return { tag: '', previous, mode: 'unchanged', decision }
  const selected = decision?.bump || bump
  const tag = pinned || candidate(previous, fallback, selected)
  if (publish) {
    if (!owned.length && (stable.includes(tag) || refs.some(([, name]) => name === tag)))
      throw Error('标签 ' + tag + ' 已存在，请检查之前的发布记录。不会移动或覆盖已有标签')
    if (tag !== candidate(previous, fallback, selected)) throw Error('本次运行的版本与升级幅度不匹配')
  }
  const mode = !publish ? 'preview' : req.fromMain ? 'main' : 'automatic'
  return { tag, previous, mode, ...(decision && { decision }) }
}

export function planSummary(req, plan, fallback, repo) {
  if (plan.mode === 'superseded') return superseded + '\n'
  const base = plan.previous || 'v' + fallback
  const selected = plan.decision?.bump || req.bump
  const report = plan.decision ? decisionReport(plan.decision, repo, base, plan.tag) : ''
  if (plan.mode === 'unchanged') return report
  const title = req.publish ? '正式发布计划' : '只读演练'
  return [
    '## ' + title + ' · ' + plan.tag,
    '',
    req.publish
      ? '所有构建和校验通过后，才会创建标签、发布 Release 并更新下载区。'
      : '不会创建标签、发布 Release 或写入 README。预览中的新下载链接尚未启用。',
    '',
    ...(req.preview
      ? ['本次使用自定义演练版本，忽略升级幅度。']
      : [
          '| 升级幅度 | 基准版本 | 目标版本 | 本次选择 |',
          '|---|---|---|---|',
          ...levels.map((level, i) => {
            const next =
              version(base).split('.')[i] === '999999999' ? '已达上限' : candidate(base, fallback, level)
            return `| ${level} | ${base} | ${next} | ${level === selected ? '✓' : ''} |`
          }),
        ]),
    '',
    report,
  ].join('\n')
}

// This is called under the shared publish lock, after archive validation.
// The Git reference is create-only. Even a racing push can never be replaced.
export async function ensureTag(api, { tag, sha, release, highest, automatic }) {
  const { runId, previous } = automatic
  if ((highest || '') !== (release && !release.draft ? tag : previous))
    throw Error('构建期间基准正式版发生变化，请重新选择升级幅度')
  const ref = 'refs/tags/' + tag
  const refs = await api('/git/matching-refs/tags/' + tag)
  if (refs.some((item) => item.ref === ref)) return
  if (release) throw Error('关联的版本标签已丢失，不会重建')
  if (!(await currentMain(api, sha, Boolean(automatic.fromMain)))) {
    if (automatic.fromMain) return 'superseded'
    throw Error('main 已更新，请从最新的 main 重新运行')
  }
  const message = tagSubject(tag, runId)
  const object = await api('/git/tags', {
    method: 'POST',
    json: { tag, message, object: sha, type: 'commit' },
  })
  if (
    !/^[a-f0-9]{40}$/.test(object.sha) ||
    object.object.type !== 'commit' ||
    object.object.sha !== sha ||
    object.tag !== tag ||
    object.message.trimEnd() !== message
  )
    throw Error('GitHub 返回的标签对象与发布计划不符')
  await api('/git/refs', { method: 'POST', json: { ref, sha: object.sha } })
}

export function checkOwner(annotation, tag, runId) {
  if (annotation?.tag !== tag || annotation.message.trimEnd() !== tagSubject(tag, runId))
    throw Error('同名标签不属于本次运行，停止发布')
}
