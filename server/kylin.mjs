import { createHash } from 'node:crypto'
import { zstdDecompress } from 'node:zlib'
import { promisify } from 'node:util'
import { HttpError } from './errors.mjs'
import { agent, day, isoDay, readLimited } from '../src/inspiration/sources.ts'
import {
  cleanEditorial,
  kylinMirror,
  kylinSite,
  kylinBase,
  safeLabel,
  stockIndex,
} from '../src/inspiration/stock.ts'
import { bitmapDimensions, pictureCache } from './pictureCache.mjs'

const inflate = promisify(zstdDecompress)
const MiB = 1024 * 1024
const existing = new Set(
  'artful bionic cosmic disco eoan focal groovy noble questing resolute saucy trusty utopic vivid wily xenial yakkety zesty'.split(
    ' ',
  ),
)
const digest = (bytes) => createHash('sha1').update(bytes).digest('hex') // same photo key as local catalog
const order = (s) => s.split('.').reduce((sum, n, i) => sum + Number(n) * [1e6, 1e3, 1][i], 0)

// Read only the data segment of a fixed Ubuntu Kylin community artwork
// package. No scripts, installations, external commands or extraction to disk.
async function dataArchive(input) {
  const b = Buffer.from(input.buffer, input.byteOffset, input.byteLength)
  if (b.length > 60 * MiB || b.toString('latin1', 0, 8) !== '!<arch>\n') throw Error('不是可读取的资源包')
  let pos = 8
  for (let n = 0; n < 8 && pos + 60 <= b.length; n++) {
    const name = b
      .toString('latin1', pos, pos + 16)
      .trim()
      .replace(/\/$/, '')
    const len = b.toString('ascii', pos + 48, pos + 58).trim()
    if (
      !/^[0-9]{1,9}$/.test(len) ||
      b[pos + 58] !== 96 ||
      b[pos + 59] !== 10 ||
      pos + 60 + Number(len) > b.length
    )
      break
    pos += 60
    if (name === 'data.tar.zst')
      return inflate(b.subarray(pos, pos + Number(len)), { maxOutputLength: 90 * MiB })
    pos += Number(len) + (Number(len) % 2)
  }
  throw Error('未知的资源包结构')
}
function packageEntries(buf) {
  const entries = new Map()
  let off = 0
  for (let count = 0; off + 512 <= buf.length && count < 450; count++) {
    const header = buf.subarray(off, off + 512)
    if (header.every((b) => !b)) return entries
    const name = header.toString('utf8', 0, 100).split('\0')[0].replace(/^\.\//, '')
    const length = header.toString('ascii', 124, 136).replace(/\0/g, '').trim()
    const checksum = parseInt(header.toString('ascii', 148, 156), 8)
    const val = header.reduce((sum, v, i) => sum + (i >= 148 && i < 156 ? 32 : v), 0)
    if (!/^[0-7]{1,11}$/.test(length) || checksum !== val || header[345] !== 0) throw Error('无效的资源记录')
    const size = parseInt(length, 8)
    off += 512
    if (off + size > buf.length) throw Error('资源不完整')
    if (
      [0, 48].includes(header[156]) &&
      /^usr\/share\/(?:backgrounds|doc|gnome-background-properties)\//.test(name)
    ) {
      if (entries.has(name)) throw Error('资源同名')
      entries.set(name, buf.subarray(off, off + size))
    }
    off += Math.ceil(size / 512) * 512
  }
  throw Error('资源包条目过多或缺少结束标记')
}

export function kylinAuthors(page) {
  // Use the official site only as a title/author reference. The image bytes
  // and the express redistribution license must both be in the release.
  const authors = new Map()
  for (const block of page.split(/<div class="msg" id="msg-/).slice(1, 1001)) {
    const match = block
      .slice(0, 1200)
      .match(
        /<h2>([^<]{1,65})<\/h2>\s*<h4>\s*作者[：:]\s*([^<]{1,62})<\/h4>[\s\S]{0,380}?href="https:\/\/[^"]{1,240}?\/zip\/([a-zA-Z0-9_-]{2,110}\.(?:jpe?g|png))\.zip"/,
      )
    if (!match) continue
    const [, label, by, name] = match
    const title = label.trim().replace(/^《(.+)》$/, '$1')
    const maker = by.trim()
    if (
      !safeLabel(maker) ||
      /^(?:社区|未知|无|佚名|匿名|不详|未署名|未知作者|网络|网友|unknown|anonymous|n\/a|none)$/i.test(
        maker,
      ) ||
      !safeLabel(title) ||
      /优麒麟|默认|壁纸|logo|ubuntu|kylin|商标|图标|贴纸|二维码|AI生成|未授权|授权受限/i.test(title)
    )
      continue
    const prev = authors.get(name)
    if (prev === null || (prev && (prev.maker !== maker || prev.title !== title))) authors.set(name, null)
    else authors.set(name, { maker, title })
  }
  return authors
}
export async function readKylinPackage(input, release, authors, time) {
  const entries = packageEntries(await dataArchive(input))
  const basename = 'ubuntukylin-wallpapers-' + release.distro
  const policy = entries
    .get('usr/share/doc/' + basename + '/copyright')
    ?.toString('utf8')
    .replaceAll('\r', '')
  const xml = entries
    .get('usr/share/gnome-background-properties/' + release.distro + '-ubuntukylin-wallpapers.xml')
    ?.toString('utf8')
  if (
    !xml ||
    !policy ||
    !policy.includes('Upstream-Name: ubuntukylin-wallpapers\n') ||
    !/^Files: \*\nCopyright: 2013-2020 Ubuntu Kylin community contributors\nLicense: CC-BY-SA-3\.0$/m.test(
      policy,
    ) ||
    (policy.match(/^Files: [^\n]*/gm) ?? []).join('|') !==
      'Files: *|Files: warty-final-ubuntukylin.jpg|Files: debian/*' ||
    /noncommercial|non-commercial|no derivatives|BY-NC|BY-ND|all rights reserved/i.test(policy)
  )
    return []
  const output = []
  for (const [path, data] of entries) {
    const file = /^usr\/share\/backgrounds\/([a-zA-Z0-9_-]{2,110}\.(?:jpe?g|png))$/.exec(path)?.[1]
    if (
      !file ||
      /warty|kylin|ubuntu|default|logo|wallpaper|trademark/i.test(file) ||
      !xml.includes('<filename>/' + path + '</filename>') ||
      data.length > 5 * MiB
    )
      continue
    const by = authors.get(file)
    const dims = bitmapDimensions(data)
    if (!by || !dims || dims.width < 900 || dims.width * dims.height > 22e6) continue
    const item = cleanEditorial({
      provider: 'kylinFeed',
      record: release.distro + '/' + file,
      version: release.version,
      id: digest(data),
      ...by,
      width: dims.width,
      height: dims.height,
      checked: isoDay(time),
      license: 'CC-BY-SA-3.0',
      medium: /插画|手绘|绘画|水彩画/.test(by.title) ? 'art' : /实拍|摄影/.test(by.title) ? 'photo' : 'new',
    })
    if (item) output.push({ item, data: Buffer.from(data) })
  }
  return output
}
export function kylinReleases(html) {
  const packages = new Map()
  for (const match of html.matchAll(
    /href="ubuntukylin-wallpapers-([a-z]{3,24})_(\d\d\.(?:04|10)(?:\.\d{1,3})?)_all\.deb"/g,
  )) {
    const [, distro, version] = match
    const prev = packages.get(distro)
    if (!prev || order(prev.version) < order(version)) packages.set(distro, { distro, version })
  }
  return Array.from(packages.values()).sort((a, b) => order(b.version) - order(a.version))
}
export function createKylin({ now = Date.now, request = fetch, cache = pictureCache() } = {}) {
  let last,
    loading,
    retry = 0,
    loaded
  const index = new Map()
  let weights = 0
  function insert(item, data) {
    if (index.has(item.id)) return
    index.set(item.id, { item, data })
    weights += data.length
    while (weights > 28 * MiB || index.size > 36) {
      const id = index.keys().next().value
      weights -= index.get(id).data.length
      index.delete(id)
    }
  }
  async function read(url, limit, wait = 7500) {
    const result = await request(url, {
      headers: { 'User-Agent': agent },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(wait),
    })
    return readLimited(result, limit)
  }
  function snapshot(time, version, processed) {
    return { time, version, processed, items: Array.from(index.values(), (r) => r.item) }
  }
  async function restore() {
    const hit = await cache.read('kylin')
    if (
      !hit ||
      !Number.isSafeInteger(hit.time) ||
      hit.time > now() ||
      now() - hit.time > day * 35 ||
      !Array.isArray(hit.items) ||
      !Array.isArray(hit.processed) ||
      typeof hit.version !== 'string' ||
      !/^\d\d\.\d\d(?:\.\d{1,3})?$/.test(hit.version)
    )
      return
    let lost = false
    for (const row of hit.items.slice(0, 36)) {
      const item = cleanEditorial(row)
      if (item?.provider !== 'kylinFeed') continue
      const data = await cache.get(item.id + '-release')
      if (!data || digest(data) !== item.id || !bitmapDimensions(data)) {
        lost = true
        continue
      }
      insert(item, data)
    }
    last = snapshot(hit.time, hit.version, lost ? [] : hit.processed.slice(0, 32))
  }
  async function update() {
    const names = kylinReleases(new TextDecoder().decode(await read(kylinMirror, 1024 * 1024)))
    if (!names.length) throw Error('优麒麟目录变动')
    const processed = last?.processed?.slice() ?? []
    // The bundled seasons have already been reviewed. Download at most one
    // genuinely new community pack in a week, never an entire distribution.
    const next = names.find(
      (p) => !existing.has(p.distro) && order(p.version) > order(kylinBase) && !processed.includes(p.distro),
    )
    if (next) {
      const authors = kylinAuthors(new TextDecoder().decode(await read(kylinSite, 2048 * 1024)))
      if (!authors.size) throw Error('作者索引变动')
      const input = await read(
        kylinMirror + 'ubuntukylin-wallpapers-' + next.distro + '_' + next.version + '_all.deb',
        60 * MiB,
        60000,
      )
      const rows = await readKylinPackage(input, next, authors, now())
      const known = new Set(Array.from(stockIndex.values(), (s) => s.original))
      for (const { item, data } of rows) {
        if (known.has(item.id) || index.has(item.id)) continue
        await cache.put(item.id + '-release', data)
        insert(item, data)
      }
      if (rows.length) processed.push(next.distro)
    }
    last = snapshot(now(), names[0].version, processed.slice(-32))
    await cache.save('kylin', last)
    return last
  }
  async function refresh() {
    loaded ??= restore()
    await loaded
    if (last && now() >= last.time && now() - last.time < day * 7) return last
    if (loading) return loading
    const failed = () => {
      if (last && now() - last.time <= 35 * day) return { ...last, stale: true }
      throw new HttpError(503, '优麒麟暂时没有更新，可继续使用内置配图')
    }
    if (now() < retry) return failed()
    loading = update()
      .catch(() => {
        retry = now() + 3600000
        return failed()
      })
      .finally(() => {
        loading = undefined
      })
    return loading
  }
  return async (route, res, json) => {
    if (route === '/api/inspiration/kylin') {
      const { time, version, items, stale } = await refresh()
      return json(res, { time, version, items, stale })
    }
    const found = route.match(/^\/api\/inspiration\/kylin\/([a-f0-9]{40})\/(?:thumb|full)$/)
    if (!found) throw new HttpError(404, '未收录的优麒麟作品')
    await refresh()
    const hit = index.get(found[1])
    if (!hit) throw new HttpError(404, '作品未收录或已更新')
    const { type } = bitmapDimensions(hit.data)
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': hit.data.byteLength,
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(hit.data)
  }
}
