import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { checksums, inventory } from './manifest.mjs'
import { decisionReport, readHistory, recheck } from './history.mjs'
import { platforms, releaseNotes, updateReadme, version } from './model.mjs'

const { GITHUB_REPOSITORY: repo, RELEASE_TAG: tag, PREVIOUS_TAG: previous, RUNNER_TEMP: temp } = process.env
const files = await inventory(join(temp, 'packages'), tag)
const number = version(tag)
const plan = join(temp, 'plan')
mkdirSync(plan, { recursive: true })
const history = readHistory(previous, { strict: Boolean(process.env.RELEASE_BASE) })
const { head: sha, commits } = history
if (process.env.RELEASE_BASE) {
  const fallback = JSON.parse(readFileSync('package.json', 'utf8')).version
  const result = recheck(process.env, fallback, history)
  writeFileSync(
    join(plan, 'VERSION_DECISION.md'),
    decisionReport(result, repo, previous || 'v' + fallback, tag),
  )
}
const input = readFileSync('README.md', 'utf8')
const preview = updateReadme(input, repo, tag)
for (const file of files) {
  const unpack = (...args) =>
    execFileSync('unzip', [args[0], file.path, ...args.slice(1)], { maxBuffer: 32 * 1024 * 1024 })
  unpack('-tq')
  // System unzip can display UTF-8 names using the local code page.
  const items = []
  unzipSync(readFileSync(file.path), {
    filter: (entry) => {
      items.push(entry.name)
      return false
    },
  })
  const has = (name) => assert.ok(items.includes(name), file.name + ' 缺少 ' + name)
  const root = file.name.slice(0, -4) + '/'
  assert.ok(preview.includes('/download/' + tag + '/' + file.name + ')'))
  assert.equal(new Set(items.map((name) => name.toLowerCase())).size, items.length)
  for (const p of items) {
    assert.ok(
      !/^[\\/]|[\\:]|(?:^|\/)(?:\.{1,2}|\.git|node_modules|data|\.env|__MACOSX)(?:\/|$)|\.(?:sqlite\d*|db|key|pem|log)(?:-wal|-shm)?$/i.test(
        p,
      ),
      p,
    )
    if (!file.name.endsWith('-static.zip')) assert.ok(p.startsWith(root), p)
  }
  if (file.name.endsWith('-static.zip')) {
    for (const path of [
      'index.html',
      'LICENSE.txt',
      'NOTICE.txt',
      'THIRD_PARTY_NOTICES.txt',
      'packs/index.json',
      'art/hill.jpg',
    ])
      has(path)
    const html = unpack('-p', 'index.html').toString()
    const js = html.match(/src="\.\/(assets\/[^"]+\.js)"/)?.[1]
    assert.ok(js)
    has(js)
  } else if (file.name.endsWith('-gallery.zip')) {
    has(root + 'index.html')
    has(root + 'editorial/CREDITS.txt')
    assert.ok(
      unpack('-p', root + 'index.html')
        .toString()
        .includes('"version":"' + number + '"'),
    )
  } else {
    for (const path of [
      'scripts/launch.mjs',
      'server/app.mjs',
      'dist/index.html',
      'dist/THIRD_PARTY_NOTICES.txt',
      'src/lib/assets.ts',
      'LICENSE',
      'NOTICE',
    ])
      has(root + path)
    assert.equal(JSON.parse(unpack('-p', root + 'package.json')).version, number)
    const platform = Object.entries(platforms).find(([, name]) => file.name.endsWith('-' + name + '.zip'))
    if (platform) {
      const meta = JSON.parse(unpack('-p', root + 'runtime/SOURCE.json'))
      assert.equal(meta.target, platform[0])
      has(root + meta.executable)
      has(root + 'runtime/LICENSE')
      has(root + '启动说明.txt')
    } else assert.ok(!items.some((n) => n.startsWith(root + 'runtime/')))
  }
  console.log(file.name, items.length, 'entries', file.digest)
}
const body = releaseNotes(repo, tag, previous, sha, commits)
writeFileSync(join(plan, 'RELEASE_NOTES.md'), body)
writeFileSync(join(plan, 'README.preview.md'), preview)
writeFileSync(join(plan, 'SHA256SUMS.txt'), checksums(files))
const dry = process.env.RELEASE_MODE === 'preview'
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    (dry
      ? '## 演练通过 · 未发布 ' + tag + '\n\n预览文件中的新链接仅在未来正式发布后可访问。'
      : '## 发布包校验通过 · ' + tag) +
      '\n\n| 文件 | 大小 |\n|---|---|\n' +
      files.map((f) => '| ' + f.name + ' | ' + (f.size / 1048576).toFixed(1) + ' MiB |').join('\n') +
      '\n',
  )
