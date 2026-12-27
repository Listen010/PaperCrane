import { execFileSync } from 'node:child_process'
import { candidate, isDownloadRefresh, levels, version } from './model.mjs'

export const auto = '自动判断 (auto)'
const [major, minor, patch] = levels

// Read subjects and bodies as data, including commits from merged branches.
// The full range is classified before any display limits are applied.
export function readHistory(previous, { cwd, strict = true } = {}) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  const head = git('rev-parse', 'HEAD').trim()
  if (strict && git('rev-parse', '--is-shallow-repository').trim() !== 'false')
    throw Error('自动判断需要完整的 Git 历史')
  let base = 'root'
  if (previous) {
    version(previous)
    try {
      base = git('rev-parse', '--verify', '--quiet', 'refs/tags/' + previous + '^{commit}').trim()
      if (strict) git('merge-base', '--is-ancestor', base, head)
    } catch {
      throw Error('无法从当前提交追溯正式版 ' + previous + '，请检查标签和分支')
    }
  }
  const range = previous ? base + '..' + head : head
  const fields = git(
    'log',
    '--no-merges',
    '--no-show-signature',
    '--no-notes',
    '--topo-order',
    '-z',
    '--format=%H%x00%B',
    range,
    '--',
  ).split('\0')
  if (fields.pop() !== '' || fields.length % 2) throw Error('提交记录格式异常')
  const commits = []
  for (let i = 0; i < fields.length; i += 2) {
    const [subject, ...body] = fields[i + 1].trim().split(/\r?\n/)
    commits.push({ sha: fields[i], subject, body: body.join('\n') })
  }
  return { base, head, commits }
}

const breaking = /^(?:BREAKING[ -]CHANGE|破坏性变更|不兼容变更|破坏性改动):/i
const conventional = /^([a-z][a-z0-9-]*)(?:\([^()\n]+\))?(!)?:\s*\S/i
const added =
  /^(?:新增|添加|增加|支持|引入|接入|实现|加入|提供|新功能|集成|上线|允许|开放|启用|(?:(?:add|support|implement|allow)(?:s|ed)?|(?:introduce|enable)[sd]?)\b)/i
const capability = /^(?:为|给|在|通过|让).{1,48}?(?:新增|提供|加入|引入|支持|接入|启用|自动)/
const maintenance =
  /^(?:测试|文档|说明|注释|日志|校验|断言|用例|依赖|检查|(?:unit |e2e |regression )?(?:tests?|docs?|documentation|comments?|checks?|logging|readme|ci|dependencies)\b)/i

// A marker must start its own line outside a quoted or fenced example.
function hasBreakingMarker(body) {
  let fence = ''
  for (const line of body.normalize('NFKC').split(/\r?\n/)) {
    const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})/)?.[1]
    if (marker) {
      if (!fence) fence = marker
      else if (marker.startsWith(fence)) fence = ''
    } else if (!fence && breaking.test(line)) return true
  }
  return false
}

export function classify({ subject, body = '' }) {
  const title = subject.normalize('NFKC').trim()
  const header = conventional.exec(title)
  if (header?.[2]) return { level: major, reason: '提交类型带 !' }
  if (breaking.test(title) || hasBreakingMarker(body)) return { level: major, reason: '明确标记破坏性变更' }
  if (header) {
    const type = header[1].toLowerCase()
    if (type === 'feat' || type === 'feature') return { level: minor, reason: '功能标记 ' + type }
    return { level: patch, reason: '提交类型 ' + type.slice(0, 24) }
  }
  const match = added.exec(title) || capability.exec(title)
  if (
    match &&
    !/(?:不再|无法|修复|修正|解决|禁止|移除|取消|关闭|避免)/.test(match[0]) &&
    !maintenance.test(title.slice(match[0].length).trimStart())
  )
    return { level: minor, reason: '标题表明新增能力' }
  if (/^(?:修复|修正|处理|解决|纠正|fix(?:es|ed)?\b)/i.test(title))
    return { level: patch, reason: '问题修复' }
  return { level: patch, reason: '维护或未标明类型' }
}

export function decide({ base, head, commits }) {
  const entries = []
  const undone = new Set()
  const indices = new Map(commits.map(({ sha }, i) => [sha, i]))
  let bot = 0
  for (const [i, commit] of commits.entries()) {
    const { sha, subject, body = '' } = commit
    if (undone.has(sha)) continue
    if (isDownloadRefresh(subject)) {
      bot++
      continue
    }
    const result = classify(commit)
    // Only cancel a standard Git revert and its exact, earlier in-range target.
    // Descendant-first order also handles a revert of a revert.
    if (result.level !== major && /^revert(?:\([^)]+\))?(?:\s+"|:)/i.test(subject)) {
      const target = body.match(/^This reverts commit ([a-f0-9]{40})\.\s*$/m)?.[1]
      if (indices.get(target) > i && !undone.has(target)) {
        undone.add(sha)
        undone.add(target)
        continue
      }
    }
    entries.push({ sha, subject, ...result })
  }
  const bump = levels.find((level) => entries.some((entry) => entry.level === level))
  return { base, head, bump, entries, bot, reverted: undone.size }
}

// Independently replay the decision in verification and again before writes.
export function recheck(env, fallback, history = readHistory(env.PREVIOUS_TAG)) {
  const result = decide(history)
  if (
    !result.bump ||
    result.base !== env.RELEASE_BASE ||
    result.head !== env.GITHUB_SHA ||
    candidate(env.PREVIOUS_TAG, fallback, result.bump) !== env.RELEASE_TAG
  )
    throw Error('提交范围或自动判断结果发生变化，停止发布')
  return result
}

export function decisionReport(result, repo, from, tag) {
  const { entries, bump, bot, reverted, head, base } = result
  const root = 'https://github.com/' + repo
  const url = base === 'root' ? root + '/commits/' + head : root + '/compare/' + base + '...' + head

  const groups = levels.map((level) => entries.filter((e) => e.level === level))
  const [breaking, features, fixes] = groups.map((group) => group.length)
  const limit = 30
  const rows = groups
    .flat()
    .slice(0, limit)
    .map(({ sha, level, reason, subject }) => {
      const text = subject
        .replace(/[`|\x00-\x1f\x7f]/g, ' ')
        .trim()
        .slice(0, 140)
      const link = `[${sha.slice(0, 7)}](${root}/commit/${sha})`
      return `| ${link} | ${level.split(' ')[0]} | ${reason} | \`${text || '无标题'}\` |`
    })
  return [
    '## 自动判断 · ' + (bump || '没有需要发布的变更'),
    '',
    tag ? `**${from} → ${tag}**` : '本次不打包、不创建标签，也不发布。',
    '',
    `[查看提交范围](${url})。分析 ${entries.length} 条提交，忽略 ${bot} 条下载区自动更新和 ${reverted} 条相互抵消的提交。`,
    '',
    ...(entries.length
      ? [
          `破坏性变更 ${breaking} 条，新增功能 ${features} 条，修复或维护 ${fixes} 条。按影响最大的类型升一次版本。`,
          '',
          '| 提交 | 升级幅度 | 判断依据 | 标题 |',
          '|---|---|---|---|',
          ...rows,
          '',
        ]
      : []),
    ...(entries.length > limit ? ['表中按影响范围列出前 ' + limit + ' 条，判断包含全部提交。', ''] : []),
  ].join('\n')
}
