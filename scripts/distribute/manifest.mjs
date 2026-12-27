import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { archiveNames } from './model.mjs'

export async function fingerprint(path) {
  const st = await lstat(path)
  if (!st.isFile() || !st.size) throw Error('需要普通非空文件 ' + path)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return { size: st.size, digest: 'sha256:' + hash.digest('hex') }
}

export async function inventory(dir, tag) {
  const names = archiveNames(tag)
  const actual = (await readdir(dir)).sort()
  if (JSON.stringify(names) !== JSON.stringify(actual))
    throw Error('发布目录与九个预期文件名不符 ' + actual.join(', '))
  const files = []
  for (const name of names) {
    const path = join(dir, name)
    files.push({ name, path, ...(await fingerprint(path)) })
  }
  return files
}
export function checksums(files) {
  return files.map((f) => f.digest.slice(7) + '  ' + f.name + '\n').join('')
}
