import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'

// These are the official Node.js v24.24.0 release
// hashes from the signed https://nodejs.org/dist/v24.24.0/SHASUMS256.txt.
// Update the version and hashes together after verifying the release signature.
const version = 'v24.24.0'
const hashes = {
  'darwin-arm64': 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14',
  'darwin-x64': '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272',
  'win-x64': '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc',
  'win-arm64': 'e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f',
  'linux-x64': 'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937',
  'linux-arm64': 'b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8',
}
export function officialArchive(target) {
  if (!Object.hasOwn(hashes, target)) throw Error('不支持的便携平台')
  const file = 'node-' + version + '-' + target + (target.startsWith('win-') ? '.zip' : '.tar.gz')
  return { file, version, url: 'https://nodejs.org/dist/' + version + '/' + file, sha256: hashes[target] }
}

const sha = (b) => createHash('sha256').update(b).digest('hex')
export async function portable(path) {
  const name = basename(path)
  const target = Object.keys(hashes).find((k) => name === officialArchive(k).file)
  if (!target) throw Error('仅接受 Node.js ' + version + ' 的官方 darwin、linux .tar.gz 或 win .zip 归档。')
  const info = await stat(path)
  if (!info.isFile() || info.size > 100 * 1024 * 1024) throw Error('运行环境归档异常')
  const bytes = await readFile(path)
  if (sha(bytes) !== hashes[target]) throw Error('Node.js 归档校验失败，已停止打包')
  const windows = target.startsWith('win-')
  const root = 'node-' + version + '-' + target + '/'
  const binary = root + (windows ? 'node.exe' : 'bin/node'),
    license = root + 'LICENSE'
  // Read just these two members from the verified bytes. Never unpack the
  // source archive into the application tree. npm and toolchains are unused.
  const data = windows
    ? unzipSync(bytes, { filter: (f) => f.name === license || f.name === binary })
    : undefined
  function member(entry) {
    return data
      ? data[entry]
      : execFileSync('tar', ['-xzOf', '-', entry], { input: bytes, maxBuffer: 256 * 1024 * 1024 })
  }
  const exe = member(binary),
    terms = member(license)
  if (!exe?.length || !terms?.length) throw Error('运行环境缺少程序或许可')
  const platform = target.replace(/^darwin/, 'macOS').replace(/^win-/, 'Windows-')
  const executable = windows ? 'runtime/node.exe' : 'runtime/node'
  const launcher = windows ? 'start.cmd' : target.startsWith('darwin-') ? 'start.command' : 'start.sh'
  const evidence = {
    name: 'Node.js',
    version,
    target,
    url: officialArchive(target).url,
    archiveSha256: hashes[target],
    executable,
    executableSha256: sha(exe),
    license: 'runtime/LICENSE',
  }
  return { platform, launcher, windows, executable, exe, terms, evidence }
}
