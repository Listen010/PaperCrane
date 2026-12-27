// Balance short Chinese cover lines, retaining explicit line breaks, punctuation
// pairs, emoji sequences, numbers and Latin words. This changes no article text.
const grapheme =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hans', { granularity: 'grapheme' }) : null
const words =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hans', { granularity: 'word' }) : null
const noStart = /^[，。！？、：；）】」』》〉”’％…～,.!?:;%\]}]/u
const noEnd = /[（【「『《〈“‘(\[{]$/u

export function headlineLines(value: string, width: number, measure: (s: string) => number) {
  const cache = new Map<string, number>()
  function size(s: string) {
    if (!cache.has(s)) cache.set(s, measure(s))
    return cache.get(s)!
  }
  function split(block: string): string[] {
    if (!block || size(block) <= width) return [block]
    const units = grapheme ? Array.from(grapheme.segment(block), (c) => c.segment) : Array.from(block)
    const starts = new Set(words ? Array.from(words.segment(block), (c) => c.index) : [])
    const offsets = [0],
      advance = [0]
    for (const c of units) {
      offsets.push(offsets.at(-1)! + c.length)
      advance.push(advance.at(-1)! + size(c))
    }
    const n = units.length
    const score = Array<number>(n + 1).fill(Infinity),
      next = Array<number>(n).fill(n)
    score[n] = 0
    for (let i = n - 1; i >= 0; i--) {
      for (let j = i + 1; j <= n; j++) {
        const used = advance[j] - advance[i]
        if (used > width + 0.05 && j > i + 1) break
        const a = units[j - 1],
          b = units[j] ?? ''
        let cost = 6 + 9 * (1 - used / width) ** 2
        if (j < n) {
          if (noEnd.test(a) || noStart.test(b)) cost += 60
          if (!starts.has(offsets[j])) cost += 0.65
          if (/[0-9a-zA-Z]$/.test(a) && /^[0-9a-zA-Z]/.test(b)) cost += 8
          if (/[，。！？、：；,!?]$/.test(a)) cost -= 1.25
          if (/^\s/.test(b)) cost += 1
        }
        if (j - i === 1) cost += 5
        if (score[j] + cost < score[i]) {
          score[i] = score[j] + cost
          next[i] = j
        }
      }
    }
    const out: string[] = []
    for (let i = 0; i < n; i = next[i]) out.push(block.slice(offsets[i], offsets[next[i]]))
    return out
  }
  return value.split('\n').flatMap(split)
}
