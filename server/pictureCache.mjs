import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const limit = 64 * 1024 * 1024
// Optional, disposable public data, kept separate from SQLite and excluded
// from drafts and every export. Never use a filename supplied by a client.
export function pictureCache(root) {
  const file = (name) => {
    if (!/^(?:forum|kylin|[a-f0-9]{40}-(?:thumb|full|release))$/.test(name)) throw Error('Invalid entry')
    return join(root, name)
  }
  let pruning
  async function prune() {
    const list = []
    for (const name of await readdir(root)) {
      if (!/^[a-f0-9]{40}-(?:thumb|full|release)$/.test(name)) continue
      const data = await stat(file(name)).catch(() => undefined)
      if (data?.isFile()) list.push({ name, bytes: data.size, time: data.mtimeMs })
    }
    let total = 0
    for (const row of list.sort((a, b) => b.time - a.time)) {
      total += row.bytes
      if (total > limit) await unlink(file(row.name)).catch(() => null)
    }
  }
  async function get(name, max = 6 * 1024 * 1024) {
    if (!root) return
    try {
      const path = file(name),
        s = await stat(path)
      if (s.isFile() && s.size <= max) return await readFile(path)
    } catch {
      /* A missing cache is normal. */
    }
  }
  async function put(name, value) {
    if (!root) return
    const dest = file(name),
      tmp = dest + '.' + randomUUID() + '.tmp'
    try {
      await mkdir(root, { recursive: true, mode: 0o700 })
      await writeFile(tmp, value, { mode: 0o600, flag: 'wx' })
      await rename(tmp, dest)
      if (typeof value !== 'string') {
        const job = (pruning ?? Promise.resolve()).then(prune).catch(() => null)
        pruning = job
        await job
        if (pruning === job) pruning = undefined
      }
    } catch {
      await unlink(tmp).catch(() => null)
    }
  }
  async function read(name) {
    const data = await get(name, 1024 * 1024)
    try {
      if (data) return JSON.parse(data.toString('utf8'))
    } catch {
      /*Ignore incomplete entries.*/
    }
  }
  return { get, put, read, save: (name, v) => put(name, JSON.stringify(v)) }
}

export function bitmapType(bytes) {
  if (!bytes || bytes.length < 100) return
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return 'image/png'
}
export function bitmapDimensions(bytes) {
  const type = bitmapType(bytes)
  if (type === 'image/png') {
    if (bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR') return
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), type }
  }
  if (type !== 'image/jpeg') return
  for (let i = 2; i + 10 < bytes.length && i < 512 * 1024;) {
    if (bytes[i++] !== 255) return
    while (bytes[i] === 255) i++
    if (i + 9 >= bytes.length) return
    const marker = bytes[i++]
    const size = bytes.readUInt16BE(i)
    if (size < 2 || i + size > bytes.length || marker === 0xda || marker === 0xd9) return
    if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 8)
      return { width: bytes.readUInt16BE(i + 5), height: bytes.readUInt16BE(i + 3), type }
    i += size
  }
}
