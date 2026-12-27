import { existsSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error('纸鹤需要 Node.js 24 或更新版本，请访问 https://nodejs.org/')
  process.exit(1)
}
if (!existsSync('dist/index.html')) {
  console.error('当前目录是未构建的源码。请在项目目录运行 npm ci 与 npm run build，或下载已构建的运行包。')
  process.exit(1)
}
if (existsSync('.env')) process.loadEnvFile('.env')
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4396)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('PORT 应为 1 到 65535 之间的整数')
const endpoint = host === 'localhost' ? 'localhost' : host === '::1' ? '[::1]' : '127.0.0.1'
const url = 'http://' + endpoint + ':' + port + '/'
const local = ['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(host) && !process.env.PUBLIC_ORIGIN
function open() {
  if (!local || process.env.PAPERCRANE_NO_OPEN === '1') return
  const [exe, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['cmd.exe', '/d', '/c', 'start', '', url]
        : ['xdg-open', url]
  const child = spawn(exe, args, { stdio: 'ignore', detached: true })
  child.on('error', () => console.log('请在浏览器中打开 ' + url))
  child.unref()
}
const existing =
  local &&
  (await fetch(url + 'api/status', { redirect: 'error', signal: AbortSignal.timeout(1500) })
    .then((r) => r.json())
    .catch(() => null))
if (existing?.papercrane === 1) {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  if (existing.version !== version)
    console.warn(
      '端口 ' +
        port +
        ' 上运行的是其他版本。当前会打开已有工作区。如需升级，请先备份，停止旧服务，沿用原 DATA_DIR 后重启。',
    )
  console.log('纸鹤已经在运行 ' + url)
  open()
} else {
  const { createApp } = await import('../server/app.mjs')
  const app = createApp()
  app.once('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE'
        ? '端口已被占用，请在 .env 文件中选择其他 PORT 后重试。'
        : '服务启动失败，请检查地址和数据目录权限。',
    )
    process.exitCode = 1
  })
  app.listen(port, host, () => {
    console.log(
      '纸鹤排版已启动 ' + (process.env.PUBLIC_ORIGIN || (local ? url : 'http://' + host + ':' + port + '/')),
    )
    console.log('使用时请保留此窗口。确认稿件已保存后，按 Ctrl+C 停止。')
    open()
  })
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => app.close())
}
