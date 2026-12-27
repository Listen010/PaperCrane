import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { blank, bodyOf, nodeText, para } from '../src/content/article'
import { applyPlan, localPlan, standard } from '../src/lib/auto'
import { matchArticle } from '../src/inspiration/match'
import { type Role } from '../src/lib/features'

// Deliberately includes human-labelled misses. These are editing fixtures,
// not a population sample or a measurement of any third-party product.
const keys: Record<Role, string> = { heading: 'H', subheading: 'S', body: 'B', note: 'N', quote: 'Q' }
const isHeading = (letter: string) => letter === 'H' || letter === 'S'
const verbose = process.argv.includes('--verbose')
const files = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const fixtures = files.length
  ? files
  : ['examples/排版回归样稿.txt', 'examples/排版复测样稿.txt', 'examples/排版抽测样稿.txt']
let total = 0,
  correct = 0,
  count = 0
for (const fixture of fixtures) {
  const cases = readFileSync(fixture, 'utf8')
    .trim()
    .replaceAll('\r', '')
    .split(/\n[ \t]*\n+/)
  let rows = 0,
    hits = 0,
    extra = 0,
    missed = 0,
    matched = 0
  console.log('\n' + fixture)
  for (const item of cases) {
    const [name, ...lines] = item.split('\n')
    assert.ok(
      name.startsWith('# ') && lines.length && lines.every((s) => /^[HSBNQ] \S/.test(s)),
      '样稿格式有误，检查 ' + name,
    )
    const article = { ...blank(), title: name.slice(2), body: bodyOf(lines.map((s) => para(s.slice(2)))) }
    const plan = localPlan(article)
    const result = applyPlan(article, plan, standard).article
    assert.equal(
      nodeText(result.body).replaceAll('\n', ''),
      nodeText(article.body).replaceAll('\n', ''),
      '原文校验失败 ' + name,
    )
    assert.equal(plan.blocks.length, lines.length)
    const mistakes: string[] = []
    for (const { index, role } of plan.blocks) {
      const expected = lines[index][0],
        actual = keys[role]
      rows++
      if (expected === actual) {
        hits++
        continue
      }
      if (isHeading(expected) && !isHeading(actual)) missed++
      if (!isHeading(expected) && isHeading(actual)) extra++
      mistakes.push(`第${index + 1}段「${lines[index].slice(2, 42)}」${expected} → ${actual}`)
    }
    const slots = matchArticle(result)
    if (slots.length) matched++
    if (verbose || mistakes.length) console.log(name, mistakes.length ? mistakes.join(' / ') : '✓')
    if (verbose)
      console.log(
        '  正文候选',
        slots.map((s) => `${s.choices[0].card.label}（${s.choices[0].matches.join('、')}）`).join(' / ') ||
          '无',
      )
  }
  console.log(
    `${cases.length} 篇，段落角色相符 ${hits}/${rows}，多标标题 ${extra} 处，漏标标题 ${missed} 处，${matched} 篇有正文配图候选`,
  )
  total += rows
  correct += hits
  count += cases.length
}
console.log(`\n合计 ${count} 篇，原文校验全部通过，段落角色相符 ${correct}/${total}。配图需人工审看。`)
