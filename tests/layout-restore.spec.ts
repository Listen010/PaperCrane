import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { blank, bodyOf, para, imageNode, titleNode } from '../src/content/article'
import { byTheme, themes } from '../src/content/themes'
import { htmlDocument, render } from '../src/lib/render'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const title = (p: Page) => p.getByLabel('文章标题', { exact: true })
const photo = imageNode('/art/hill.jpg', '出发之前')
const images = new Map([
  ['/art/hill.jpg', 'data:image/jpeg;base64,' + readFileSync('public/art/hill.jpg').toString('base64')],
])

test.beforeEach(async ({ page: p }) => {
  await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
})
async function load(p: Page, html: string) {
  await button(p, '导入').click()
  await button(p, '导入文件').click()
  const modal = p.getByRole('dialog').last()
  await modal
    .locator('input[type=file]')
    .setInputFiles({ name: '外部文件.html', mimeType: 'text/html', buffer: Buffer.from(html) })
  await button(p, '仅导入').click()
  await expect(modal).toHaveCount(0)
}
function headings(p: Page) {
  return p.locator('.tiptap > h2').evaluateAll((nodes) =>
    nodes.map((el) => {
      const block = el.cloneNode(true) as HTMLElement
      block.querySelectorAll('.ProseMirror-widget').forEach((mark) => mark.remove())
      return block.textContent
    }),
  )
}

test('layout restore keeps generated labels out of editable headings across all themes', async ({
  page: p,
}) => {
  await p.goto('/')
  const labels = ['老街图书馆', '01 自己写的编号', '「编辑推荐」', '三、活动安排', '— 详细说明 —']
  for (const theme of themes) {
    const article = {
      ...blank(),
      title: theme.name + '的春天',
      settings: theme.settings,
      body: bodyOf([...labels.map((text) => titleNode(text)), para('共 78,320 人，增长 38.5%。')]),
    }
    const html = htmlDocument(article, new Map())
    const copy = render(article, { header: true })
    expect(copy).not.toContain('data-pc-decoration')
    expect(html.replace(/ data-pc-decoration="[^"]+"/g, '')).toContain(copy)
    await load(p, html)
    await expect(title(p)).toHaveValue(article.title)
    expect(await headings(p), theme.id).toEqual(labels)
    await expect(p.locator('.tiptap > p')).toHaveText(['共 78,320 人，增长 38.5%。'])
  }
})

test('layout restore preserves edited decorations and labels from other HTML files', async ({ page: p }) => {
  await p.goto('/')
  const article = {
    ...blank(),
    title: '读者来信',
    settings: byTheme('hill').settings,
    body: bodyOf([titleNode('答疑'), para('第一段正文。')]),
  }
  const html = htmlDocument(article, new Map())
  expect(html).toContain('data-pc-decoration="before-01"')
  await load(p, html.replace('>01</span>', '>12</span>'))
  expect(await headings(p)).toEqual(['12答疑'])
  await load(p, '<h1>普通文章</h1><h2><span data-pc-decoration="before-01">01</span>答疑</h2>')
  expect(await headings(p)).toEqual(['01答疑'])
  const empty = {
    ...article,
    settings: byTheme('ink').settings,
    body: bodyOf([{ type: 'heading', attrs: { level: 2 } }, para('正文。')]),
  }
  await load(p, htmlDocument(empty, new Map()))
  expect(await headings(p)).toEqual([''])
})

test('layout restore imports title and exact byline once for both photo-led and title-led HTML', async ({
  page: p,
}) => {
  await p.goto('/')
  for (const [id, author, date] of [
    ['ink', '小舟 & "林"', '2026 年 12 月 2 日'],
    ['sea', '李<甲>', ''],
    ['dusk', '', '初秋'],
    ['snow', '', ''],
    ['hill', '编辑部', '冬日'],
  ]) {
    const a = {
      ...blank(),
      settings: byTheme(id).settings,
      title: '山风与 <岛> 的约定',
      author,
      date,
      body: bodyOf([photo, para('此处是需要保留的正文。')]),
    }
    await load(p, htmlDocument(a, images))
    await expect(title(p)).toHaveValue(a.title)
    await expect(p.getByLabel('作者', { exact: true })).toHaveValue(author)
    await expect(p.getByLabel('日期', { exact: true })).toHaveValue(date)
    await expect(p.locator('.tiptap > img:first-child')).toHaveCount(1)
    await expect(p.locator('.tiptap > h1')).toHaveCount(0)
    await expect(p.locator('.tiptap > p')).toHaveText(['此处是需要保留的正文。'])
  }
})

test('layout restore never consumes unrelated text when metadata is missing or an exported byline was edited', async ({
  page: p,
}) => {
  await p.goto('/')
  const short = '2026 年 12 月'
  const pic = '<img src="/art/hill.jpg" alt="出发之前">'
  await load(p, pic + '<h1>照片故事</h1><p>' + short + '</p><p>第一节正文。</p>')
  await expect(title(p)).toHaveValue('照片故事')
  await expect(p.locator('.tiptap > p')).toHaveText([short, '第一节正文。'])
  await load(p, pic + '<p>' + short + '</p><h2>章节</h2>')
  await expect(title(p)).toHaveValue('外部文件')
  await expect(p.locator('.tiptap > p')).toHaveText([short])
  await expect(p.locator('.tiptap > h2')).toContainText('章节')
  const a = { ...blank(), title: '给春天', author: '旧作者', date: '昨日', body: bodyOf([para('正文。')]) }
  await load(p, htmlDocument(a, new Map()).replace('旧作者　昨日', '编辑后保留的段落。'))
  await expect(p.locator('.tiptap > p')).toHaveText(['编辑后保留的段落。', '正文。'])
})

test('layout restore normalizes a legacy server history item before applying it in the editor', async ({
  page: p,
}) => {
  await p.goto('/')
  test.skip((await p.locator('.save-status').innerText()) === '已存到浏览器', 'Self-hosted version history')
  const before = { ...blank(), title: '恢复前的文章' }
  const draft = { ...before, id: '01010101-0101-4101-8101-010101010101', rev: 1, updated: Date.now() }
  const earlier = {
    ...before,
    title: '旧版历史恢复',
    settings: { theme: 'ink', accent: '#426b92' },
    body: bodyOf([photo, para('活动时间：周四下午'), para('活动地点：一楼')]),
  }
  await p.route('**/api/drafts**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path.endsWith('/versions/1')) return r.fulfill({ json: earlier })
    if (path.endsWith('/versions'))
      return r.fulfill({ json: [{ id: 1, created: Date.now(), label: '早期存档', title: earlier.title }] })
    if (path === '/api/drafts') return r.fulfill({ json: [draft] })
    if (r.request().method() === 'PUT')
      Object.assign(draft, r.request().postDataJSON(), { rev: draft.rev + 1, updated: Date.now() })
    return r.fulfill({ json: draft })
  })
  await p.reload()
  await expect(title(p)).toHaveValue(before.title)
  await button(p, '历史').click()
  await button(p, '恢复此版本').click()
  const restored = async () => {
    await expect(title(p)).toHaveValue(earlier.title)
    await expect(p.locator('.photo-opener .tiptap > img:first-child')).toHaveCount(1)
    await expect(p.locator('.tiptap > [data-feature=facts]')).toHaveCount(2)
    await button(p, '全文样式').click()
    await expect(p.getByRole('switch', { name: '主题装饰' })).toBeChecked()
  }
  await restored()
  await button(p, '预览').click()
  await expect(p.locator('.preview-device img + h1')).toHaveText(earlier.title)
  await p.keyboard.press('Escape')
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await restored()
})
