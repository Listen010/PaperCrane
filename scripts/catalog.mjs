// Build a static feed from portable resource packs. All source paths are local.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
const folder = resolve(process.argv[2] || 'examples/materials'),
  out = resolve(process.argv[3] || 'public/packs')
const packs = [],
  seen = new Set()
await mkdir(out, { recursive: true })
for (const file of (await readdir(folder)).sort()) {
  if (!file.endsWith('.json') || file === 'index.json') continue
  const pack = JSON.parse(await readFile(join(folder, file), 'utf8'))
  const { id, version, name, license, author } = pack
  if (
    pack.format !== 'papercrane-pack' ||
    !/^[a-z0-9][a-z0-9.-]{1,60}$/.test(id) ||
    !Number.isSafeInteger(version) ||
    version < 1 ||
    ![name, license, author].every((v) => typeof v === 'string' && v.trim()) ||
    seen.has(id)
  )
    throw Error(file + ' 的版本、授权、名称或 ID 无效 / 重复')
  seen.add(id)
  const bytes = Buffer.from(JSON.stringify(pack))
  if (bytes.length > 16 * 1024 * 1024) throw Error(file + ' 超过 16 MiB')
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const url = id + '.v' + version + '.' + sha256.slice(0, 10) + '.json'
  await writeFile(join(out, url), bytes)
  packs.push({ id, name, version, url, sha256 })
}
if (!packs.length) throw Error('没有找到素材包')
await writeFile(join(out, 'index.json'), JSON.stringify({ format: 'papercrane-feed', packs }, null, 2) + '\n')
console.log('素材索引已生成，共 ' + packs.length + ' 个包。')
