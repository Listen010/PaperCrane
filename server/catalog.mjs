// Private workspace feed. Only a signed-in workspace client can change it.
// Every browser also parses downloaded entries using the editor schema before installation.
import { createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { safeImage } from '../src/content/article.ts'
import { HttpError } from './errors.mjs'
export const maxPack = 16 * 1024 * 1024
const idPattern = /^[a-z0-9][a-z0-9.-]{1,60}$/
const label = (s, max = 80) => typeof s === 'string' && s.trim() && s.length <= max
function validate(p) {
  const fail = () => {
    throw new HttpError(400, '素材包的内容、版本或授权信息无效')
  }
  if (
    !p ||
    p.format !== 'papercrane-pack' ||
    !label(p.id) ||
    !idPattern.test(p.id) ||
    !Number.isSafeInteger(p.version) ||
    p.version < 1 ||
    !label(p.name) ||
    !label(p.author) ||
    !label(p.license, 180)
  )
    fail()
  if (![p.templates, p.images, p.blocks].every(Array.isArray)) fail()
  const items = [...p.templates, ...p.images, ...p.blocks]
  if (items.length < 1 || items.length > 160 || !items.every((item) => label(item?.name))) fail()
  const checkImage = (s) => {
    if (!safeImage(s) || /^https?:/i.test(s)) fail()
  }
  let nodes = 0
  function visit(n, depth = 0) {
    if (
      ++nodes > 90000 ||
      depth > 36 ||
      !label(n?.type, 40) ||
      (n.content !== undefined && !Array.isArray(n.content))
    )
      fail()
    if (n.type === 'image') checkImage(n.attrs?.src)
    n.content?.forEach((child) => visit(child, depth + 1))
  }
  for (const item of p.images) checkImage(item.src)
  for (const t of p.templates) {
    if (!t.settings || typeof t.settings !== 'object') fail()
    checkImage(t.cover)
    if (t.sample) visit(t.sample.body)
  }
  for (const block of p.blocks) {
    if (!Array.isArray(block.content) || !block.content.length) fail()
    for (const n of block.content) visit(n)
  }
}
export function workspaceFeed(db) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS materials (id TEXT PRIMARY KEY, name TEXT NOT NULL, version INTEGER NOT NULL, sha256 TEXT NOT NULL, modified INTEGER NOT NULL, body BLOB NOT NULL)',
  )
  const find = db.prepare('SELECT version,sha256 FROM materials WHERE id=?')
  return {
    index() {
      const packs = db
        .prepare('SELECT id,name,version,sha256 FROM materials ORDER BY modified DESC,id')
        .all()
        .map((row) => ({ ...row, url: row.sha256 + '.json' }))
      return { format: 'papercrane-feed', packs }
    },
    read(hash) {
      const row = db.prepare('SELECT body FROM materials WHERE sha256=?').get(hash)
      if (!row) throw new HttpError(404, '该素材包已更新或移除，请重新检查更新')
      return JSON.parse(gunzipSync(row.body).toString())
    },
    publish({ pack, confirm }) {
      if (confirm !== true) throw new HttpError(400, '请确认允许与工作区成员共享此素材包')
      validate(pack)
      const { id, name, version } = pack
      const old = find.get(id)
      if (old && old.version >= version)
        throw new HttpError(409, '已有相同或更高版本，请下载工作区最新素材包制作新版')
      if (!old && db.prepare('SELECT count(*) AS n FROM materials').get().n >= 100)
        throw new HttpError(409, '工作区已达到 100 个共享包的上限')
      const bytes = Buffer.from(JSON.stringify(pack))
      if (bytes.length > maxPack) throw new HttpError(413, '单个素材包不能超过 16 MB')
      const sha256 = createHash('sha256').update(bytes).digest('hex')
      const result = db
        .prepare(
          'INSERT INTO materials VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,version=excluded.version,sha256=excluded.sha256,modified=excluded.modified,body=excluded.body WHERE excluded.version>materials.version',
        )
        .run(id, name, version, sha256, Date.now(), gzipSync(bytes, { level: 2 }))
      if (!result.changes) throw new HttpError(409, '素材版本已变化，请刷新后操作')
      return { id, version, sha256 }
    },
    remove(hash) {
      if (!db.prepare('DELETE FROM materials WHERE sha256=?').run(hash).changes)
        throw new HttpError(409, '素材包已更新或移除，请刷新后操作')
      return { deleted: true }
    },
  }
}
