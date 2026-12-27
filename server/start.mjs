import { createApp } from './app.mjs'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (existsSync('.env')) process.loadEnvFile('.env')
if (!existsSync('dist/index.html')) throw Error('缺少前端文件，请先运行 npm ci 和 npm run build')
const app = createApp()
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4396)
app.listen(port, host, () => console.log('纸鹤排版 http://' + host + ':' + app.address().port + '/'))
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => app.close())
