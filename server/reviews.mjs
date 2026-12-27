import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { HttpError } from './errors.mjs'
import { readFeedback, reviewHeader, reviewSnapshot } from '../src/lib/review.ts'

const missing = () => new HttpError(404, '阅稿链接无效、已撤销或已过期')
const hash = (token) => createHash('sha256').update(token).digest('hex')
const externalKey = /^[A-Za-z0-9_-]{43}$/
const limit = 30 * 1024 * 1024
const fields = 'id,title,rev,created,expires,replies'
const info = ({ id, title, rev, created, expires, replies }) => ({
  id,
  title,
  rev,
  created,
  expires,
  replies: JSON.parse(replies),
})

// A bearer link can read one frozen rendering or send notes on that version.
// It never authorises general draft, history, materials or AI requests.
export function reviewStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS reviews(
    id TEXT PRIMARY KEY, draft TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL, title TEXT NOT NULL, rev INTEGER NOT NULL,
    created INTEGER NOT NULL, expires INTEGER NOT NULL, snapshot BLOB NOT NULL,
    labels TEXT NOT NULL, replies TEXT NOT NULL DEFAULT '[]'
  );
  CREATE INDEX IF NOT EXISTS reviews_by_draft ON reviews(draft);
  CREATE INDEX IF NOT EXISTS reviews_until ON reviews(expires)`)
  const purge = (now) => db.prepare('DELETE FROM reviews WHERE expires<=?').run(now)
  purge(Date.now())
  function find(token, fields, now) {
    if (typeof token !== 'string' || !externalKey.test(token)) throw missing()
    const row = db
      .prepare('SELECT ' + fields + ' FROM reviews WHERE token_hash=? AND expires>?')
      .get(hash(token), now)
    if (!row) throw missing()
    return row
  }
  return {
    purge,
    create(draft, input, now = Date.now()) {
      if (input.confirm !== true || ![1, 12, 48].includes(input.hours))
        throw new HttpError(400, '请确认阅稿范围并选择有效期')
      if (input.rev !== draft.rev) throw new HttpError(409, '稿件已变化，请重新打开再创建链接')
      purge(now)
      if (
        db.prepare('SELECT count(*) n FROM reviews WHERE draft=?').get(draft.id).n >= 5 ||
        db.prepare('SELECT count(*) n FROM reviews').get().n >= 40
      )
        throw new HttpError(409, '已达阅稿链接数量上限，请先撤销不用的链接')
      let page
      try {
        page = reviewSnapshot(draft)
      } catch (err) {
        throw new HttpError(400, err.message)
      }
      const raw = JSON.stringify(page)
      if (Buffer.byteLength(raw) > limit) throw new HttpError(413, '预览文件过大，请压缩图片')
      const token = randomBytes(32).toString('base64url')
      const id = randomUUID(),
        expires = now + input.hours * 3600000
      const snapshot = gzipSync(raw, { level: 2 })
      db.prepare(
        `INSERT INTO reviews(id,draft,token_hash,title,rev,created,expires,snapshot,labels)
        VALUES(?,?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        draft.id,
        hash(token),
        page.title,
        draft.rev,
        now,
        expires,
        snapshot,
        JSON.stringify(page.labels),
      )
      return { token, info: { id, title: page.title, rev: draft.rev, created: now, expires, replies: [] } }
    },
    list(draft, now = Date.now()) {
      purge(now)
      return db
        .prepare('SELECT ' + fields + ' FROM reviews WHERE draft=? ORDER BY created DESC')
        .all(draft)
        .map(info)
    },
    remove(draft, id) {
      if (!db.prepare('DELETE FROM reviews WHERE draft=? AND id=?').run(draft, id).changes) throw missing()
      return { deleted: true }
    },
    view(token, now = Date.now()) {
      const row = find(token, 'expires,snapshot', now)
      return {
        ...JSON.parse(gunzipSync(row.snapshot, { maxOutputLength: limit }).toString()),
        expires: row.expires,
      }
    },
    reply(token, body, now = Date.now()) {
      const row = find(token, 'id,title,labels,replies', now)
      const list = JSON.parse(row.replies)
      const labels = JSON.parse(row.labels)
      let form
      try {
        form = readFeedback(body)
      } catch (err) {
        throw new HttpError(400, err.message)
      }
      if (
        form.title !== row.title ||
        form.notes.some((n) => n.label !== (n.row < 0 ? reviewHeader : labels[n.row]))
      )
        throw new HttpError(400, '批注与阅稿内容不匹配')
      if (list.some((x) => x.name === form.name && JSON.stringify(x.notes) === JSON.stringify(form.notes)))
        return { received: true }
      if (list.length >= 24) throw new HttpError(429, '这个链接已收到 24 份反馈，请下载批注文件交给编辑')
      list.push({ ...form, created: now })
      const result = db
        .prepare('UPDATE reviews SET replies=? WHERE id=? AND replies=? AND expires>?')
        .run(JSON.stringify(list), row.id, row.replies, Date.now())
      if (!result.changes) throw new HttpError(409, '链接状态变化，请重试或下载批注')
      return { received: true }
    },
  }
}
