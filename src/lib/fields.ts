import type { Article, Node } from '../content/article'

// Fields are literal text, never expressions. Replacements are made in a single pass
// so a value like "{{作者}}" cannot cause a second expansion.
const expression = /\{\{([\p{L}\p{N}_· -]{1,24})\}\}/gu
export function fieldNames(article: Article): string[] {
  const found = new Set<string>()
  const scan = (value: string) => {
    for (const m of value.matchAll(expression)) if (m[1].trim()) found.add(m[1].trim())
  }
  scan(article.title)
  scan(article.author)
  scan(article.date)
  scan(article.digest ?? '')
  function walk(n: Node) {
    if (['paragraph', 'heading'].includes(n.type ?? '')) {
      scan((n.content ?? []).map((item) => (item.type === 'text' ? item.text : '\n')).join(''))
      return
    }
    if (n.type !== 'codeBlock') n.content?.forEach(walk)
  }
  walk(article.body)
  return [...found]
}
export function fillFields(article: Article, values: ReadonlyMap<string, string>): Article {
  const meta = (input: string) =>
    input.replace(
      expression,
      (token, key: string) =>
        values
          .get(key.trim())
          ?.trim()
          .replace(/[\n\r]+/g, ' ') || token,
    )
  function walk(node: Node): Node {
    if (!node.content || node.type === 'codeBlock') return node
    if (!['paragraph', 'heading'].includes(node.type ?? ''))
      return { ...node, content: node.content.map(walk) }
    let offset = 0
    const ranges = node.content.map((child) => {
      const text = child.type === 'text' ? child.text! : '\n'
      const start = offset
      offset += text.length
      return { child, start, end: offset, text }
    })
    const source = ranges.map((r) => r.text).join('')
    if (!source.includes('{{')) return node
    const content: Node[] = []
    let from = 0,
      i = 0
    // A token can straddle a bold/plain boundary. Its first character supplies
    // the new run's marks. Text around it keeps its own original marks.
    function copyTo(end: number) {
      while (i < ranges.length && ranges[i].start < end) {
        const r = ranges[i]
        if (r.end > from) {
          if (r.child.type === 'text') {
            const s = r.text.slice(Math.max(0, from - r.start), end - r.start)
            if (s) content.push({ ...r.child, text: s })
          } else content.push(r.child)
        }
        if (r.end > end) break
        i++
      }
    }
    for (const token of source.matchAll(expression)) {
      const replacement = values.get(token[1].trim())?.trim()
      if (!replacement) continue
      copyTo(token.index!)
      const first = ranges[i].child
      for (const [line, text] of replacement.split(/\r?\n/).entries()) {
        if (line) content.push({ type: 'hardBreak' })
        if (text) content.push({ ...first, text })
      }
      from = token.index! + token[0].length
    }
    if (!from) return node
    copyTo(offset)
    const merged: Node[] = []
    for (const item of content) {
      const last = merged.at(-1)
      if (
        item.type === 'text' &&
        last?.type === 'text' &&
        JSON.stringify(last.marks) === JSON.stringify(item.marks)
      ) {
        merged[merged.length - 1] = { ...last, text: last.text! + item.text! }
      } else merged.push(item)
    }
    return { ...node, content: merged }
  }
  return {
    ...article,
    title: meta(article.title),
    author: meta(article.author),
    date: meta(article.date),
    digest: meta(article.digest ?? ''),
    body: walk(article.body),
  }
}
