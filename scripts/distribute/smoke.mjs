// Run the extracted package outside the checkout so missing files cannot
// quietly resolve through the repository's node_modules directory.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { randomUUID, createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { officialArchive } from '../portable.mjs'
import { platforms, version } from './model.mjs'

const target = process.argv[2]
const number = version(process.env.RELEASE_TAG)
const generic = target === 'common'
const win = process.platform === 'win32'
const darwin = target.startsWith('darwin-')
const cross = darwin && process.platform === 'linux'
const prefix = 'PaperCrane-' + number + (generic ? '' : '-' + platforms[target])
const tmp = process.env.RUNNER_TEMP
const archive = join(tmp, 'packages', prefix + '.zip')
const scratch = mkdtempSync(join(tmp, 'papercrane-smoke-'))
const root = join(scratch, prefix)
const file = (path) => readFileSync(join(root, path))
try {
  if (win) {
    // Windows tar.exe can skip UTF-8 entries on English-language runners.
    // Pass paths as data, and explicitly use the .NET UTF-8 ZIP decoder.
    execFileSync(
      'pwsh.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$ErrorActionPreference='Stop'; [System.IO.Compression.ZipFile]::ExtractToDirectory($env:PC_ARCHIVE,$env:PC_UNPACK,[System.Text.Encoding]::UTF8)",
      ],
      {
        env: { ...process.env, PC_ARCHIVE: archive, PC_UNPACK: scratch },
        stdio: 'inherit',
      },
    )
  } else if (process.platform === 'darwin') execFileSync('ditto', ['-x', '-k', archive, scratch])
  else execFileSync('unzip', ['-q', archive, '-d', scratch])
  assert.equal(JSON.parse(file('package.json')).version, number)
  for (const file of ['.env', 'data', 'node_modules']) assert.ok(!existsSync(join(root, file)))
  assert.ok(file('dist/THIRD_PARTY_NOTICES.txt').length)
  assert.ok(file('examples/城南端午.txt').length)
  assert.ok(file('docs/部署与维护.md').length)
  if (!generic) {
    assert.ok(file('启动说明.txt').toString().includes(number))
    const source = JSON.parse(file('runtime/SOURCE.json'))
    const pinned = officialArchive(target)
    assert.equal(source.target, target)
    assert.equal(source.url, pinned.url)
    assert.equal(source.archiveSha256, pinned.sha256)
    assert.equal(source.executable, win ? 'runtime/node.exe' : 'runtime/node')
    const binary = file(source.executable)
    assert.equal(createHash('sha256').update(binary).digest('hex'), source.executableSha256)
    assert.ok(file('runtime/LICENSE').length)
    if (darwin) {
      // The pinned Node distribution contains a thin, 64-bit Mach-O executable.
      assert.equal(binary.readUInt32LE(0), 0xfeedfacf)
      assert.equal(binary.readUInt32LE(4), target === 'darwin-arm64' ? 0x0100000c : 0x01000007)
      for (const path of ['start.command', source.executable]) {
        assert.ok(statSync(join(root, path)).mode & 0o111, path + ' 缺少可执行权限')
      }
      assert.deepEqual(file('start.command'), readFileSync('start.command'))
      execFileSync('/bin/sh', ['-n', join(root, 'start.command')])
    }
    if (cross) {
      console.log('已验证 macOS 运行时、架构和启动脚本。以下用 Linux Node.js 验证包内服务。')
    } else {
      const info = execFileSync(
        join(root, source.executable),
        ['-p', "[process.platform,process.arch,process.version].join(' ')"],
        { encoding: 'utf8' },
      ).trim()
      const [os, arch] = target.split('-')
      assert.equal(info, [win ? 'win32' : os, arch, pinned.version].join(' '))
      assert.equal(process.platform, os === 'win' ? 'win32' : os)
      if (process.env.RUNNER_ARCH) assert.equal(process.env.RUNNER_ARCH.toLowerCase(), arch)
      console.log('Bundled Node.js', info)
    }
  }
  const id = randomUUID()
  const draft = {
    id,
    title: '打包回归测试',
    author: '纸鹤',
    date: '',
    rev: 0,
    settings: { accent: '#996525' },
    body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '读写草稿' }] }] },
  }
  await exercise(true)
  await exercise(false)
  console.log(prefix, '启动、首页、版本号、草稿保存及重启恢复通过')
  async function exercise(write) {
    const socket = createServer().listen(0, '127.0.0.1')
    await once(socket, 'listening')
    const port = socket.address().port
    await new Promise((done) => socket.close(done))
    const base = 'http://127.0.0.1:' + port
    const command = win ? 'cmd.exe' : process.platform === 'darwin' ? './start.command' : './start.sh'
    const env = {
      HOST: '127.0.0.1',
      PORT: String(port),
      PAPERCRANE_NO_OPEN: '1',
      PAPERCRANE_OFFLINE: '1',
      DATA_DIR: join(scratch, 'data'),
    }
    for (const k of ['PATH', 'HOME', 'SystemRoot', 'ComSpec', 'USERPROFILE', 'LANG', 'TEMP', 'TMP', 'TMPDIR'])
      if (process.env[k]) env[k] = process.env[k]
    const args = cross ? ['scripts/launch.mjs'] : win ? ['/d', '/c', 'start.cmd'] : []
    const child = spawn(cross ? process.execPath : command, args, {
      cwd: root,
      env,
      stdio: ['ignore', 'inherit', 'inherit'],
    })
    const closed = once(child, 'exit')
    try {
      let status
      for (let i = 0; i < 120; i++) {
        assert.equal(child.exitCode, null, '启动器提前退出')
        status = await fetch(base + '/api/status', { signal: AbortSignal.timeout(1000) })
          .then((r) => r.json())
          .catch(() => null)
        if (status) break
        await delay(150)
      }
      assert.equal(status?.papercrane, 1)
      assert.equal(status.version, number)
      const html = await (await fetch(base)).text()
      assert.match(html, /纸鹤排版/)
      const js = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
      assert.ok(js && (await fetch(base + js)).ok)
      const url = base + '/api/drafts/' + id
      if (write) {
        const saved = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'X-Papercrane': '1' },
          body: JSON.stringify(draft),
        })
        assert.equal(saved.status, 200, await saved.text())
      }
      const data = await (await fetch(url)).json()
      assert.equal(data.title, draft.title)
      assert.equal(data.body.content[0].content[0].text, '读写草稿')
    } finally {
      if (child.pid && child.exitCode === null) {
        if (win) execFileSync('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
        else child.kill('SIGTERM')
      }
      await closed
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
