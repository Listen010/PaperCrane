import { createHash } from 'node:crypto'
import { HttpError } from './errors.mjs'
import { createPhotoSources } from './photoSources.mjs'
import { processPhoto, samePicture } from './photoCodec.mjs'
import { personalScene, storedSubject, subjectFor } from '../src/inspiration/subjects.ts'
import { cleanEditorial, stockPage, stockIndex } from '../src/inspiration/stock.ts'

const sha = (data) => createHash('sha256').update(data).digest('hex')
const bundled = new Set([...stockIndex.values()].map((s) => s.original).filter(Boolean))
const visuals = {
  hire: '面试会议室',
  money: '财务计算器',
  report: '数据图表',
  shop: '沿街店铺',
  parcel: '物流包裹',
  studio: '演讲会场',
  run: '运动跑道',
  fitness: '健身器械',
  relax: '静谧湖景',
  music: '钢琴',
  camera: '相机镜头',
  books: '书籍',
  study: '学习文具',
  kid: '儿童玩具',
  distance: '笔记本电脑',
  ball: '篮球场',
  chip: '电子电路',
  ai: '电脑主板',
  security: '安全锁',
  wifi: '网络连接',
  sound: '麦克风',
  clinic: '医疗空间',
  dental: '口腔护理',
  eyes: '视力保健',
  hygiene: '手部清洁',
  heart: '心脏健康',
  sugar: '血糖监测',
  syringe: '注射器',
  nutrition: '营养轻食',
  train: '火车站',
  plane: '机场',
  trip: '旅行行李',
}
const pageKey = (row) => row.provider + '-' + row.ref
const decode = (row) => row && cleanEditorial(JSON.parse(row.meta))
const fits = (item, mode) =>
  mode === 'illustration' ? item.medium === 'art' : mode === 'credit' || item.license === 'CC0'
export function photoStore(db, txn, { maxPhotos = 1500, maxBytes = 512 * 1024 * 1024 } = {}) {
  // Separate from draft images: deleting an entry or clearing the transient
  // inspiration cache must never alter draft/history references, or vice versa.
  db.exec(`CREATE TABLE IF NOT EXISTS web_photos(
    id TEXT PRIMARY KEY, source TEXT NOT NULL UNIQUE, digest TEXT NOT NULL UNIQUE,
    subject TEXT NOT NULL, created INTEGER NOT NULL, size INTEGER NOT NULL,
    meta TEXT NOT NULL, proof TEXT NOT NULL, signature BLOB NOT NULL,
    thumb BLOB NOT NULL, full BLOB NOT NULL);
    CREATE INDEX IF NOT EXISTS web_by_subject ON web_photos(subject,created DESC);
    CREATE TABLE IF NOT EXISTS web_hidden(source TEXT PRIMARY KEY, digest TEXT NOT NULL)`)
  const stats = () => ({
    ...db.prepare('SELECT count(*) count, coalesce(sum(size),0) bytes FROM web_photos').get(),
    maxPhotos,
    maxBytes,
  })
  const list = () => ({
    items: db
      .prepare('SELECT meta FROM web_photos ORDER BY created DESC,rowid DESC')
      .all()
      .map(decode)
      .filter(Boolean),
    ...stats(),
  })
  const known = (source) =>
    !!db
      .prepare('SELECT 1 FROM web_photos WHERE source=? UNION SELECT 1 FROM web_hidden WHERE source=?')
      .get(source, source)
  function forTopic(key, mode) {
    return db
      .prepare('SELECT created,meta FROM web_photos WHERE subject=? ORDER BY created DESC')
      .all(key)
      .map((r) => ({ created: r.created, item: decode(r) }))
      .filter((r) => r.item && fits(r.item, mode))
  }
  const hidden = (digest) => !!db.prepare('SELECT 1 FROM web_hidden WHERE digest=?').get(digest)
  function duplicate(hash) {
    return !!db.prepare('SELECT 1 FROM web_photos WHERE digest=?').get(hash) || hidden(hash)
  }
  function save(item, proof, result) {
    const size = result.full.length + result.thumb.length
    const key = pageKey(item)
    return txn(() => {
      if (known(key) || duplicate(proof.sha256)) return 'duplicate'
      const current = stats()
      if (current.count >= maxPhotos || current.bytes + size > maxBytes) return 'full'
      for (const row of db.prepare('SELECT signature FROM web_photos').iterate())
        if (samePicture(row.signature, result.signature)) return 'duplicate'
      db.prepare(
        'INSERT INTO web_photos(id,source,digest,subject,created,size,meta,proof,signature,thumb,full) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      ).run(
        item.id,
        key,
        proof.sha256,
        item.subject,
        Date.now(),
        size,
        JSON.stringify(item),
        JSON.stringify(proof),
        result.signature,
        result.thumb,
        result.full,
      )
      return 'saved'
    })
  }
  function read(id, variant) {
    const column = variant === 'proof' ? 'proof' : variant === 'thumb' ? 'thumb' : 'full'
    const row = db.prepare('SELECT ' + column + ' AS file FROM web_photos WHERE id=?').get(id)
    if (!row) throw new HttpError(404, '本地没有这张图片')
    return variant === 'proof' ? JSON.parse(row.file) : row.file
  }
  function remove(id) {
    return txn(() => {
      const item = db.prepare('SELECT source,digest FROM web_photos WHERE id=?').get(id)
      if (!item) throw new HttpError(404, '本地没有这张图片')
      db.prepare('INSERT OR IGNORE INTO web_hidden(source,digest) VALUES(?,?)').run(item.source, item.digest)
      db.prepare('DELETE FROM web_photos WHERE id=?').run(id)
      return stats()
    })
  }
  function personal(key) {
    if (typeof key !== 'string' || !key.startsWith('my-') || key.length > 48) return
    const item = decode(db.prepare('SELECT meta FROM web_photos WHERE subject=? LIMIT 1').get(key))
    return item && storedSubject(key, item.title)
  }
  return { list, stats, known, forTopic, duplicate, save, read, remove, personal }
}

export function createPhotoLibrary(
  store,
  { enabled = true, sources = createPhotoSources(), now = Date.now } = {},
) {
  const jobs = new Map()
  const recent = new Map()
  let requests = []
  async function lookup(topic, mode, more, signal) {
    const { key } = topic
    const seen = store.forTopic(key, mode)
    const preferred = seen.find((v) => v.item.license === 'CC0') ?? seen[0]
    const saved = [],
      tried = [],
      failed = new Set(),
      considered = new Set(),
      credited = []
    const report = (status) => ({
      key,
      status,
      ids: saved.length ? saved : preferred ? [preferred.item.id] : [],
      tried,
      failed: [...failed],
    })
    const current = store.stats()
    if (current.count >= current.maxPhotos || current.bytes >= current.maxBytes) return report('full')
    const stamp = key + '-' + mode
    // Reuse yesterday's work immediately. The editor can explicitly ask for
    // another match at any time, even within this automatic refresh window.
    if (
      !more &&
      preferred &&
      now() - preferred.created < 86_400_000 &&
      (preferred.item.license === 'CC0' || mode === 'illustration')
    )
      return report('reused')
    const previous = recent.get(stamp)
    if (!more && previous?.until > now()) return report(preferred ? 'reused' : previous.state)
    let attempts = 0,
      capacity = false,
      checked = 0
    const stop = () => saved.length > 0 || attempts >= 5 || capacity || signal.aborted
    async function find(provider, extra = false) {
      if (stop()) return []
      if (!tried.includes(provider)) tried.push(provider)
      try {
        const rows = await sources.discover(provider, topic, signal, extra)
        checked++
        return rows.filter((row) => !store.known(pageKey(row)))
      } catch {
        failed.add(provider)
        return []
      }
    }
    async function tryRows(rows) {
      for (const row of rows) {
        if (stop()) return
        if (considered.has(pageKey(row)) || store.known(pageKey(row))) continue
        considered.add(pageKey(row))
        if (row.license !== 'CC0' && mode !== 'illustration' && mode !== 'credit') continue
        attempts++
        let fetched
        try {
          fetched = await sources.download(row, signal)
        } catch {
          failed.add(row.provider)
          continue
        }
        if (!fetched || signal.aborted) continue
        const { record, bytes } = fetched
        const digest = sha(bytes)
        if (
          store.duplicate(digest) ||
          bundled.has(digest) ||
          bundled.has(createHash('sha1').update(bytes).digest('hex'))
        )
          continue
        const photo = await processPhoto(bytes, record.medium === 'art')
        if (!photo || signal.aborted) continue
        const time = new Date(now()).toISOString()
        const item = cleanEditorial({
          provider: record.provider,
          ref: record.ref,
          subject: key,
          id: sha(photo.full),
          license: record.license,
          maker: record.maker,
          title: record.medium === 'art' ? topic.label + '示意图' : (visuals[key] ?? topic.label),
          medium: record.medium,
          checked: time.slice(0, 10),
          width: photo.width,
          height: photo.height,
        })
        if (!item) continue
        const proof = {
          page: stockPage(item),
          license: record.license,
          licenseUrl: record.licenseUrl,
          source: record.proof,
          creator: record.maker,
          verified: time,
          original: record.original,
          downloaded: record.bitmap,
          sha256: digest,
          localSha256: item.id,
          ...(record.revision ? { revision: record.revision } : {}),
        }
        const action = store.save(item, proof, photo)
        if (action === 'saved') saved.push(item.id)
        if (action === 'full') capacity = true
      }
    }
    if (mode !== 'illustration') {
      await tryRows(await find('wpLive'))
      if (!stop() && !failed.has('wpLive')) await tryRows(await find('wpLive', true))
      // Extra pages are bounded and sequential. Stop as soon as a single
      // suitable picture is stored. The source also checks its page count.
      for (let page = 2; page <= (more ? 4 : 2) && !stop() && !failed.has('wpLive'); page++) {
        await tryRows(await find('wpLive', page))
      }
      const precise = [
        'scope',
        'pressure',
        'sugar',
        'firstaid',
        'mask',
        'meds',
        'microscope',
        'wheel',
        'ambulance',
        'chip',
        'server',
      ].includes(key)
      for (const extra of ['examples', precise, !precise]) {
        if (stop() || failed.has('commons')) break
        const matches = await find('commons', extra)
        credited.push(...matches.filter((row) => row.license === 'CC-BY-4.0'))
        await tryRows(matches.filter((row) => row.license === 'CC0'))
      }
    }
    if (!stop() && mode !== 'free') {
      if (topic.medical) await tryRows(await find('servier'))
      if (mode === 'credit') await tryRows(credited)
    }
    const state = capacity
      ? 'full'
      : saved.length
        ? 'saved'
        : signal.aborted || !checked || failed.size
          ? 'unavailable'
          : preferred
            ? 'reused'
            : 'empty'
    if (!capacity && !signal.aborted)
      recent.set(stamp, {
        until: now() + (failed.size ? 90_000 : 900_000),
        state: saved.length ? 'empty' : state,
      })
    return report(state)
  }
  async function search(input) {
    if (!enabled) throw new HttpError(403, '服务器已关闭国际联网找图，已入库图片仍可使用')
    const custom =
      input.custom === undefined ? undefined : personalScene(input.custom?.label, input.custom?.phrase)
    if (
      input.custom !== undefined &&
      (!custom ||
        Object.keys(input.custom).some((k) => !['label', 'phrase'].includes(k)) ||
        input.topics !== undefined ||
        input.mode !== 'free' ||
        input.more !== true)
    )
      throw new HttpError(400, '请填写简短的中文场景名称与英文检索词')
    const { mode = 'free', more = false } = input
    const topics = custom ? [custom.key] : input.topics
    const resolveTopic = (k) => subjectFor(k) ?? store.personal(k) ?? custom
    if (
      Object.keys(input).some((k) => !['topics', 'mode', 'more', 'custom'].includes(k)) ||
      !Array.isArray(topics) ||
      topics.length < 1 ||
      topics.length > 3 ||
      new Set(topics).size !== topics.length ||
      !['free', 'credit', 'illustration'].includes(mode) ||
      typeof more !== 'boolean' ||
      !topics.every((k) => {
        const topic = resolveTopic(k)
        return (
          topic && (mode !== 'illustration' || topic.medical) && (topic.field !== '自定义' || mode === 'free')
        )
      })
    )
      throw new HttpError(400, '请选择一到三个支持的场景词')
    const time = now()
    requests = requests.filter((v) => time - v < 60_000)
    // Limit the number of individual lookups, even if a multi-topic
    // request arrives while five others are running.
    const taskKey = (key) => key + '-' + mode + '-' + more
    const added = topics.filter((key) => !jobs.has(taskKey(key))).length
    if (requests.length >= 18 || jobs.size + added > 6) throw new HttpError(429, '联网找图较频繁，请稍后再试')
    for (const [key, entry] of recent) if (entry.until <= time) recent.delete(key)
    requests.push(time)
    const results = await Promise.all(
      topics.map((key) => {
        const id = taskKey(key)
        if (!jobs.has(id)) {
          const active = lookup(resolveTopic(key), mode, more, AbortSignal.timeout(38_000)).finally(() =>
            jobs.delete(id),
          )
          jobs.set(id, active)
        }
        return jobs.get(id)
      }),
    )
    return { results, ...store.stats() }
  }
  return { search }
}
