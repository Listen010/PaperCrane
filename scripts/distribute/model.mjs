// Shared by unattended releases, dry runs and the isolated publishing job.
// Keep this module independent of npm dependencies.
export const platforms = {
  'win-x64': 'Windows-x64',
  'win-arm64': 'Windows-arm64',
  'darwin-arm64': 'macOS-arm64',
  'darwin-x64': 'macOS-x64',
  'linux-x64': 'linux-x64',
  'linux-arm64': 'linux-arm64',
}
const start = '<!-- papercrane-downloads:start -->'
const end = '<!-- papercrane-downloads:end -->'
const format = /^v(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/

export function version(tag) {
  if (!format.test(tag)) throw Error('正式标签应为 v主版本.次版本.修订号，例如 v1.5.4')
  return tag.slice(1)
}

export function compare(a, b) {
  const x = version(a).split('.').map(Number)
  const y = version(b).split('.').map(Number)
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

export function stableTags(releases) {
  return releases
    .filter((r) => !r.draft && !r.prerelease && format.test(r.tag_name))
    .map((r) => r.tag_name)
    .sort((a, b) => compare(b, a))
}

export const levels = ['大版本 (major)', '小版本 (minor)', '修订版本 (patch)']

export function candidate(latest, fallback, bump = levels[2]) {
  const index = levels.indexOf(bump)
  if (index < 0) throw Error('请选择大版本、小版本或修订版本')
  const parts = version(latest || 'v' + fallback)
    .split('.')
    .map(Number)
  parts[index]++
  parts.fill(0, index + 1)
  const next = 'v' + parts.join('.')
  version(next)
  return next
}

export function archiveNames(tag) {
  const root = 'PaperCrane-' + version(tag)
  return ['', '-static', '-gallery', ...Object.values(platforms).map((p) => '-' + p)]
    .map((s) => root + s + '.zip')
    .sort()
}

export function section(repo, tag) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('仓库名无效')
  const base = 'https://github.com/' + repo + '/releases'
  const url = base + '/download/' + tag + '/'
  const zip = (name, label) =>
    '[' + label + '](' + url + 'PaperCrane-' + version(tag) + (name ? '-' + name : '') + '.zip)'
  return [
    '[正式版 ' +
      tag +
      '](' +
      base +
      '/tag/' +
      tag +
      ') 提供以下下载。日常写稿只需选一份运行包。下载后可用 [SHA-256 校验清单](' +
      url +
      'SHA256SUMS.txt) 核对文件。',
    '',
    '| 用途 | 下载 |',
    '|---|---|',
    '| Windows 电脑 | ' +
      zip('Windows-x64', 'x64 便携包') +
      ' · ' +
      zip('Windows-arm64', 'ARM64 便携包') +
      ' |',
    '| macOS | ' +
      zip('macOS-arm64', 'Apple 芯片便携包') +
      ' · ' +
      zip('macOS-x64', 'Intel 芯片便携包') +
      ' |',
    '| Linux 电脑或服务器 | ' +
      zip('linux-x64', 'x64 便携包') +
      ' · ' +
      zip('linux-arm64', 'ARM64 便携包') +
      ' |',
    '| 已安装 Node.js 24 及以上 | ' + zip('', '通用运行包') + ' |',
    '| 已有静态网站 | ' + zip('static', '静态站点') + '，解压后通过 HTTP(S) 提供访问 |',
    '| 先看看配图和许可 | ' + zip('gallery', '离线配图样册') + '，解压后打开 `index.html` |',
  ].join('\n')
}

// Replace only the machine-owned region. Never rewrite other version examples.
export function updateReadme(text, repo, tag) {
  const i = text.indexOf(start),
    j = text.indexOf(end)
  if (i < 0 || j <= i || i !== text.lastIndexOf(start) || j !== text.lastIndexOf(end))
    throw Error('README 下载区标记缺失、重复或顺序错误')
  const old = text.slice(i, j).match(/\/releases\/tag\/(v[0-9.]+)\)/)?.[1]
  if (old && compare(old, tag) > 0 && text.slice(i, j).includes('/' + repo + '/releases/'))
    throw Error('不能回退 README 下载版本')
  const newline = text.includes('\r\n') ? '\r\n' : '\n'
  return (
    text.slice(0, i + start.length) +
    newline +
    section(repo, tag).replaceAll('\n', newline) +
    newline +
    text.slice(j)
  )
}

export function isDownloadRefresh(subject) {
  return /^docs: refresh PaperCrane downloads for v\d+\.\d+\.\d+$/.test(subject)
}

export function releaseNotes(repo, tag, previous, sha, commits) {
  const base = 'https://github.com/' + repo
  const notes = commits
    .filter((c) => !isDownloadRefresh(c.subject))
    .map(
      (c) =>
        '- `' +
        c.subject
          .replaceAll('`', "'")
          .replace(/[\x00-\x1f]/g, ' ')
          .trim()
          .slice(0, 240) +
        '` ([' +
        c.sha.slice(0, 7) +
        '](' +
        base +
        '/commit/' +
        c.sha +
        '))',
    )
  const compareURL = base + (previous ? '/compare/' + previous + '...' + tag : '/commits/' + sha)
  // Reserve room for the links and sum file even when there are many commits.
  return [
    '## 本版更新',
    '',
    ...notes.slice(0, 80),
    ...(notes.length ? [] : ['此版本没有单独的功能提交，详细差异见提交记录。']),
    '',
    '[查看完整变更](' + compareURL + ')',
    '',
    '## 下载与使用',
    '',
    section(repo, tag),
    '',
    '请先完整解压便携包。Windows 双击 `start.cmd`，macOS 双击 `start.command`，Linux 在解压目录运行 `sh start.sh`。升级前请先备份稿件。',
    '',
    '[部署说明](' +
      base +
      '/blob/' +
      tag +
      '/docs/部署与维护.md) · [素材授权](' +
      base +
      '/blob/' +
      tag +
      '/docs/文章配图.md) · [Apache-2.0](' +
      base +
      '/blob/' +
      tag +
      '/LICENSE)',
    '',
    '<!-- papercrane-release:' + sha + ' -->',
    '',
  ].join('\n')
}
