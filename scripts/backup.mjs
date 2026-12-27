import { DatabaseSync, backup } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { link, mkdir, mkdtemp, rm, chmod } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, dirname, join } from 'node:path'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (existsSync('.env')) process.loadEnvFile('.env')
const source = resolve(process.env.DATA_DIR || 'data', 'papercrane.sqlite')
if (!existsSync(source)) throw Error('没有找到纸鹤数据库，请先启动服务或核实 DATA_DIR')
const name = 'papercrane-' + new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite'
const destination = resolve(process.argv[2] || join(dirname(source), 'backups', name))
if (existsSync(destination)) throw Error('目标已存在，请另选备份文件名')
await mkdir(dirname(destination), { recursive: true, mode: 0o700 })
const db = new DatabaseSync(source, { readOnly: true })
const tmp = await mkdtemp(join(dirname(destination), '.pc-backup-'))
try {
  const file = join(tmp, 'backup.sqlite')
  await backup(db, file)
  const check = new DatabaseSync(file, { readOnly: true })
  try {
    if (check.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
      throw Error('备份完整性检查未通过')
    const count = check.prepare('SELECT COUNT(*) AS n FROM drafts').get().n
    const packs = check.prepare('SELECT COUNT(*) AS n FROM materials').get().n
    const photos = check.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='web_photos'").get()
      ? check.prepare('SELECT COUNT(*) AS n FROM web_photos').get().n
      : 0
    await chmod(file, 0o600)
    await link(file, destination)
    console.log(
      '已备份 ' +
        count +
        ' 篇文章、版本历史、' +
        packs +
        ' 个工作区素材包和 ' +
        photos +
        ' 张联网配图及许可记录。',
    )
    console.log(destination)
  } finally {
    check.close()
  }
} finally {
  db.close()
  await rm(tmp, { recursive: true, force: true })
}
