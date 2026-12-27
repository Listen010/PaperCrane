import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { zipSync } from 'fflate'
import { officialArchive } from '../portable.mjs'
import { platforms, version } from './model.mjs'

const { RELEASE_TAG: tag, RUNNER_TEMP: temp } = process.env
const target = process.argv[2]
const number = version(tag)
if (JSON.parse(readFileSync('package.json')).version !== number) throw Error('工作目录未写入对应版本号')
const out = resolve(temp, 'packages')
mkdirSync(out, { recursive: true })
// Make retries of the same source independent of the wall clock.
process.env.SOURCE_DATE_EPOCH = execFileSync('git', ['log', '-1', '--format=%ct'], {
  encoding: 'utf8',
}).trim()
process.env.TZ = 'UTC'
const node = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' })
if (target === 'common') {
  node('scripts/release.mjs', out)
  node('--import', 'tsx', 'scripts/album.ts', out)
  const files = {}
  for (const entry of readdirSync('dist-static', { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue
    const relative = join(entry.parentPath, entry.name).replaceAll('\\', '/').slice('dist-static/'.length)
    if (
      !entry.isFile() ||
      (relative !== '.nojekyll' &&
        (relative.split('/').some((c) => c.startsWith('.')) ||
          !/\.(html|css|js|txt|json|svg|jpg|woff2)$/.test(relative)))
    ) {
      throw Error('静态目录包含未知文件 ' + relative)
    }
    files[relative] = [
      readFileSync(join(entry.parentPath, entry.name)),
      { level: relative.endsWith('.jpg') ? 0 : 7 },
    ]
  }
  if (!files['index.html'] || !files['THIRD_PARTY_NOTICES.txt']) throw Error('静态站点缺少首页或许可文件')
  writeFileSync(
    join(out, 'PaperCrane-' + number + '-static.zip'),
    zipSync(files, { mtime: Number(process.env.SOURCE_DATE_EPOCH) * 1000 }),
  )
} else {
  if (!Object.hasOwn(platforms, target)) throw Error('未知平台')
  const { file, url } = officialArchive(target)
  const archive = join(temp, file)
  execFileSync(
    process.platform === 'win32' ? 'curl.exe' : 'curl',
    [
      '--fail',
      '--silent',
      '--show-error',
      '--location',
      '--proto',
      '=https',
      '--proto-redir',
      '=https',
      '--retry',
      '3',
      '--connect-timeout',
      '20',
      '--max-time',
      '240',
      '--output',
      archive,
      url,
    ],
    { stdio: 'inherit' },
  )
  // release.mjs validates the pinned hash before reading the binary and license.
  node('scripts/release.mjs', out, archive)
}
