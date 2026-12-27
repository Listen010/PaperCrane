import type { Schema } from '@tiptap/pm/model'
import { normalize, type Article, type Card } from '../content/article'
import type { Layout } from '../content/themes'
import { backup, saveText } from './export'
import { cleanTree, importArticle } from './import'
import { store, errorText } from './store'

export const maxCollection = 64 * 1024 * 1024
const maxCount = 100
const fmt = 'papercrane-drafts'
const tooLarge = '每次最多 100 篇、合计 64 MB，请分批处理'
export const isCollection = (f: File) => /\.pcdrafts(?:\.json)?$/i.test(f.name)

export async function exportCollection(cards: Card[], progress: (msg: string) => void) {
  if (!cards.length || cards.length > maxCount) throw Error(tooLarge)
  const entries: string[] = []
  let total = 100
  for (const c of cards) {
    progress('准备稿件 ' + (entries.length + 1) + ' / ' + cards.length)
    const a = await store.get(c.id)
    const data = backup(a)
    total += new Blob([data]).size + 1
    if (total > maxCollection) throw Error(tooLarge)
    entries.push(data)
  }
  saveText(
    '纸鹤稿件-' + new Date().toISOString().slice(0, 10) + '.pcdrafts.json',
    '{"format":"' + fmt + '","version":1,"entries":[' + entries.join(',') + ']}',
    'application/json',
  )
}

export type InputRecord = { name: string; value?: Article; error?: string }
export async function readBatch(
  schema: Schema,
  files: File[],
  settings: Layout,
  progress: (msg: string) => void,
): Promise<InputRecord[]> {
  if (files.length > maxCount || files.reduce((n, f) => n + f.size, 0) > maxCollection) throw Error(tooLarge)
  const next: InputRecord[] = []
  let bytes = 0
  const keep = (name: string, value: Article) => {
    const length = new Blob([backup(value)]).size
    if (length > 24 * 1024 * 1024) throw Error('单篇内容超过 24 MB')
    if (bytes + length > maxCollection) throw Error(tooLarge)
    bytes += length
    next.push({ name, value })
  }
  for (const [i, file] of files.entries()) {
    progress('读取文件 ' + (i + 1) + ' / ' + files.length)
    if (isCollection(file)) {
      try {
        const input = JSON.parse(await file.text())
        if (
          input?.format !== fmt ||
          input.version !== 1 ||
          !Array.isArray(input.entries) ||
          !input.entries.length
        )
          throw Error('不是有效的纸鹤稿件集合')
        if (input.entries.length + next.length > maxCount) throw Error(tooLarge)
        for (const [index, item] of input.entries.entries()) {
          const name = file.name + ' #' + (index + 1)
          try {
            const value = normalize(item.article)
            keep(name, { ...value, body: cleanTree(schema, value.body) })
          } catch (e) {
            next.push({ name, error: errorText(e) })
          }
        }
      } catch (e) {
        next.push({ name: file.name, error: errorText(e) })
      }
    } else {
      try {
        keep(file.name, await importArticle(schema, file, settings))
      } catch (e) {
        next.push({ name: file.name, error: errorText(e) })
      }
    }
    if (next.length > maxCount) throw Error(tooLarge)
  }
  return next
}
