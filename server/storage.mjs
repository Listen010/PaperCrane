import { photoStore } from './photoLibrary.mjs'
import { reviewStore } from './reviews.mjs'
import { workspaceFeed } from './catalog.mjs'
import { checkedCredits } from '../src/inspiration/sources.ts'
import { safeCover } from '../src/content/article.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'

import { HttpError } from './errors.mjs'
export { HttpError }
export const conflict = () => new HttpError(409, '另一窗口已修改或删除此稿件')
export const missing = () => new HttpError(404, '找不到这篇稿件或版本')
export const validId = /^[\da-f-]{16,48}$/i
export const maxBytes = 24 * 1024 * 1024

function validateCredits(raw) {
  try {
    return checkedCredits(raw)
  } catch (e) {
    throw new HttpError(422, e.message)
  }
}
export function validateDraft(d) {
  if (
    !d ||
    !validId.test(d.id) ||
    !Number.isSafeInteger(d.rev) ||
    d.rev < 0 ||
    !d.settings ||
    typeof d.settings !== 'object' ||
    d.body?.type !== 'doc' ||
    !Array.isArray(d.body.content) ||
    !d.body.content.length
  )
    throw new HttpError(400, '稿件结构不完整')
  for (const [key, n] of [
    ['title', 300],
    ['author', 80],
    ['date', 40],
  ])
    if (typeof d[key] !== 'string' || d[key].length > n) throw new HttpError(400, '标题、署名或日期格式无效')
  let count = 0
  function walk(node, level) {
    if (
      level > 40 ||
      ++count > 80000 ||
      !node ||
      typeof node.type !== 'string' ||
      (node.content && !Array.isArray(node.content)) ||
      (node.text !== undefined && typeof node.text !== 'string')
    )
      throw new HttpError(400, '稿件内容超出限制')
    if (node.type === 'image' && node.attrs?.credits) node.attrs.credits = validateCredits(node.attrs.credits)
    node.content?.forEach((c) => walk(c, level + 1))
  }
  walk(d.body, 0)
  if (d.cover && !safeCover(d.cover)) throw new HttpError(400, '封面必须为本地静态图片')
  if (d.digest != null && (typeof d.digest !== 'string' || d.digest.length > 120))
    throw new HttpError(400, '摘要不能超过 120 字')
  return {
    title: d.title,
    author: d.author,
    date: d.date,
    body: d.body,
    settings: d.settings,
    cover: d.cover || '',
    ...(d.cover && d.coverCredits?.length ? { coverCredits: validateCredits(d.coverCredits) } : {}),
    digest: d.digest || '',
  }
}
function meta(d) {
  const pieces = []
  function visit(n) {
    if (n.type === 'text') pieces.push(n.text)
    n.content?.forEach(visit)
    if (n.type === 'paragraph' || n.type === 'heading') pieces.push(' ')
  }
  visit(d.body)
  const raw = pieces.join('')
  return {
    title: d.title,
    author: d.author,
    summary: raw.replace(/\s+/g, ' ').trim().slice(0, 75),
    words: (raw.match(/[a-zA-Z0-9]+|[\p{L}\p{N}]/gu) ?? []).length,
    accent: /^#[a-f0-9]{6}$/i.test(d.settings.accent) ? d.settings.accent : '#178368',
  }
}
export function openStorage(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;')
  db.exec(
    [
      'CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,rev INTEGER NOT NULL,updated INTEGER NOT NULL,meta TEXT NOT NULL,body BLOB NOT NULL)',
      'CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT,draft TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,created INTEGER NOT NULL,label TEXT NOT NULL,title TEXT NOT NULL,body BLOB NOT NULL)',
      'CREATE INDEX IF NOT EXISTS history_draft ON history(draft,id DESC)',
      'CREATE TABLE IF NOT EXISTS images(hash TEXT PRIMARY KEY,data TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS refs(draft TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,version INTEGER NOT NULL,hash TEXT NOT NULL REFERENCES images(hash),PRIMARY KEY(draft,version,hash))',
      'CREATE INDEX IF NOT EXISTS refs_images ON refs(hash)',
    ].join(';'),
  )
  const one = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  function txn(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function gc() {
    db.exec('DELETE FROM images WHERE NOT EXISTS (SELECT 1 FROM refs WHERE refs.hash=images.hash)')
  }
  function unpack(row) {
    const a = JSON.parse(gunzipSync(row.body).toString())
    function hydrate(n) {
      if (n.type === 'image' && n.attrs?.src?.startsWith('pc-img:')) {
        const image = one('SELECT data FROM images WHERE hash=?', n.attrs.src.slice(7))
        if (!image) throw new HttpError(500, '图片记录缺失，请从备份恢复')
        n.attrs.src = image.data
      }
      n.content?.forEach(hydrate)
    }
    hydrate(a.body)
    if (a.cover) {
      const image = { type: 'image', attrs: { src: a.cover } }
      hydrate(image)
      a.cover = image.attrs.src
    }
    return a
  }
  function snapshot(id, label, now) {
    const row = one('SELECT body,meta FROM drafts WHERE id=?', id)
    if (!row) throw missing()
    const { lastInsertRowid: v } = run(
      'INSERT INTO history(draft,created,label,title,body) VALUES(?,?,?,?,?)',
      id,
      now,
      label,
      JSON.parse(row.meta).title,
      row.body,
    )
    run('INSERT INTO refs SELECT draft,?,hash FROM refs WHERE draft=? AND version=0', v, id)
    const old = all('SELECT id FROM history WHERE draft=? ORDER BY id DESC LIMIT -1 OFFSET 24', id)
    for (const h of old) {
      run('DELETE FROM refs WHERE draft=? AND version=?', id, h.id)
      run('DELETE FROM history WHERE id=?', h.id)
    }
    return v
  }
  return {
    catalog: workspaceFeed(db),
    reviews: reviewStore(db),
    photos: photoStore(db, txn),
    list() {
      return all('SELECT id,rev,updated,meta FROM drafts ORDER BY updated DESC').map(
        ({ id, rev, updated, meta }) => ({ id, rev, updated, ...JSON.parse(meta) }),
      )
    },
    get(id) {
      const row = one('SELECT * FROM drafts WHERE id=?', id)
      if (!row) throw missing()
      return { ...unpack(row), id, rev: row.rev, updated: row.updated }
    },
    save(input, checkpoint = '', now = Date.now()) {
      const a = structuredClone(validateDraft(input))
      const { id, rev } = input
      return txn(() => {
        const before = one('SELECT rev,updated FROM drafts WHERE id=?', id)
        if ((before?.rev ?? 0) !== rev) throw conflict()
        const last = one('SELECT created FROM history WHERE draft=? ORDER BY id DESC LIMIT 1', id)
        if (before && !checkpoint && (!last || now - last.created >= 10 * 60 * 1000))
          snapshot(id, '自动保存', before.updated)
        const images = new Set()
        function dehydrate(node) {
          if (node.type === 'image') {
            const src = node.attrs?.src
            if (
              typeof src !== 'string' ||
              !/^(?:\/art\/[a-z]+\.jpg|https:\/\/[^\s<>]+|data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/]+=*)$/i.test(
                src,
              )
            )
              throw new HttpError(400, '不支持的图片来源')
            if (/^data:/i.test(src)) {
              const key = createHash('sha256').update(src).digest('hex')
              run('INSERT OR IGNORE INTO images VALUES(?,?)', key, src)
              images.add(key)
              node.attrs.src = 'pc-img:' + key
            }
          }
          node.content?.forEach(dehydrate)
        }
        dehydrate(a.body)
        if (a.cover) {
          const image = { type: 'image', attrs: { src: a.cover } }
          dehydrate(image)
          a.cover = image.attrs.src
        }
        const body = gzipSync(JSON.stringify(a), { level: 3 })
        const summary = meta(a)
        run(
          'INSERT INTO drafts VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev,updated=excluded.updated,meta=excluded.meta,body=excluded.body',
          id,
          rev + 1,
          now,
          JSON.stringify(summary),
          body,
        )
        run('DELETE FROM refs WHERE draft=? AND version=0', id)
        for (const key of images) run('INSERT INTO refs VALUES(?,0,?)', id, key)
        if (checkpoint) snapshot(id, String(checkpoint).slice(0, 40), now)
        gc()
        return { id, rev: rev + 1, updated: now, ...summary }
      })
    },
    remove(id, rev) {
      return txn(() => {
        if (!run('DELETE FROM drafts WHERE id=? AND rev=?', id, rev).changes) throw conflict()
        gc()
        return { deleted: true }
      })
    },
    versions(id) {
      return all('SELECT id,created,label,title FROM history WHERE draft=? ORDER BY id DESC', id)
    },
    version(id, v) {
      const row = one('SELECT body FROM history WHERE draft=? AND id=?', id, v)
      if (!row) throw missing()
      return unpack(row)
    },
    close() {
      db.close()
    },
  }
}
