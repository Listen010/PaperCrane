import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const click = (p: Page, name: string) => btn(p, name).click()
const dlg = (p: Page) => p.getByRole('dialog').last()
const body = (p: Page) => p.locator('.tiptap')
const title = (p: Page) => p.getByLabel('文章标题', { exact: true })
const paper =
  '人工智能时代的三个日常习惯\n\n01 用人工智能辅助编程\n\n用电脑打开编辑器，写下大模型的第一段代码，重新思考开发流程。\n\n02 午间喝杯咖啡\n\n把刚烘焙的咖啡豆研磨好，给自己冲一杯拿铁。\n\n03 下班去跑步\n\n今晚沿着江边跑步，开始马拉松的训练。'
const issues = new Map<Page, string[]>()
const photo = readFileSync('public/art/hill.jpg')
test.beforeEach(async ({ page: p }) => {
  const errors: string[] = []
  issues.set(p, errors)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.clock.setFixedTime(Date.parse('2026-12-26T10:00:00Z'))
})
test.afterEach(({ page }) => {
  expect(issues.get(page)).toEqual([])
  issues.delete(page)
})
async function setup(p: Page, online = false) {
  const external: string[] = [],
    requests: string[] = []
  if (!online) await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  await p.route(/^https:\/\//, (r) => {
    external.push(r.request().url())
    return r.abort()
  })
  p.on('request', (req) => {
    if (req.url().includes('/api/inspiration/') || req.url().includes('/editorial/')) requests.push(req.url())
  })
  await p.goto('/')
  await expect(title(p)).toBeVisible()
  return { external, requests }
}
async function importStory(p: Page, auto = false) {
  await click(p, '导入')
  await p.getByLabel('粘贴文稿', { exact: true }).fill(paper)
  if (auto) {
    await dlg(p).getByRole('switch', { name: '按段配图' }).click()
    await expect(dlg(p).locator('.auto-photo-note')).toContainText('已匹配 3 张正文图')
    await expect(dlg(p).locator('.rendered img')).toHaveCount(3)
  }
  await click(p, '排版并新建')
  await expect(title(p)).toHaveValue(paper.split('\n')[0])
  await expect(dlg(p)).toHaveCount(0)
}
async function zip(p: Page) {
  await click(p, '导出')
  const pending = p.waitForEvent('download')
  await p.getByRole('button', { name: /发稿包 ZIP/ }).click()
  return unzipSync(readFileSync(await (await pending).path()))
}
async function browserClipboard(p: Page) {
  await click(p, '复制到公众号')
  await expect(p.getByRole('status')).toContainText('正文已复制')
  return p.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const text = await (await item.getType('text/html')).text()
    const doc = new DOMParser().parseFromString(text, 'text/html')
    return {
      content: doc.body.textContent,
      links: [...doc.links].map((a) => a.href),
      pictures: [...doc.images].map((img) => img.src.startsWith('data:image/jpeg;base64,')),
      leaks: /credits=|[.]papercrane[.]json|ProseMirror/.test(text),
    }
  })
}
test('local suggestions are editable, atomic and repeatable, including when a photo also becomes the cover', async ({
  page: p,
}) => {
  const { external, requests } = await setup(p)
  await importStory(p)
  const text = await body(p).textContent()
  await click(p, '按文配图')
  const slots = dlg(p).locator('.stock-slot')
  await expect(slots).toHaveCount(3)
  await expect(slots.nth(0)).toContainText('深夜的代码')
  await expect(slots.nth(1)).toContainText('烘焙咖啡豆')
  await expect(slots.nth(2)).toContainText('奔向终点')
  await p.getByLabel('配图数量上限').selectOption('2')
  await expect(slots).toHaveCount(2)
  await p.getByLabel('配图数量上限').selectOption('4')
  const enabled = slots.nth(1).getByRole('checkbox')
  await enabled.uncheck()
  await expect(btn(p, '插入 2 张配图')).toBeEnabled()
  await slots.nth(0).getByRole('button', { name: '换一张' }).click()
  await expect(slots.nth(0)).not.toContainText('深夜的代码')
  await slots.nth(0).getByRole('button', { name: '自选图片' }).click()
  await p.getByLabel('配图来源').selectOption('studio')
  await p.getByLabel('搜索摄影与插画').fill('机器人实验台')
  await expect(dlg(p).locator('.stock-tile')).toHaveCount(1)
  await click(p, '用这张配图')
  await expect(slots.nth(0)).toContainText('机器人实验台')
  await expect(enabled).not.toBeChecked()
  await enabled.check()
  await p.getByLabel('首张作封面').check()
  await click(p, '插入 3 张配图')
  await expect(body(p).locator('img[src]')).toHaveCount(3)
  expect(await body(p).textContent()).toBe(text)
  await expect(body(p).locator('img[src]').first()).toHaveAttribute('alt', '机器人实验台')
  await click(p, '撤销')
  await expect(body(p).locator('img[src]')).toHaveCount(0)
  await click(p, '按文配图')
  await p.getByLabel('首张作封面').check()
  await click(p, '插入 3 张配图')
  await expect(body(p).locator('img[src]')).toHaveCount(3)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(body(p).locator('img[src]')).toHaveCount(3)
  expect(await body(p).textContent()).toBe(text)
  await click(p, '按文配图')
  await expect(dlg(p)).toContainText('暂时没有合适的配图')
  await p.keyboard.press('Escape')
  const files = await zip(p)
  expect(Object.keys(files).filter((k) => k.startsWith('images/'))).toHaveLength(3)
  expect(Object.keys(files).some((k) => k.startsWith('cover.'))).toBeTruthy()
  expect(strFromU8(files['credits.txt'])).toContain('深夜的代码')
  expect(strFromU8(files['article.html'])).not.toContain('配图 / ')
  expect(external).toEqual([])
  expect(requests.some((s) => s.includes('/api/inspiration/'))).toBeFalsy()
})
test('Chinese community images retain attribution in the editor, Markdown, rich clipboard, reload and ZIP', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Freeze the growing workspace library only for this bundled-catalog census.
  await p.route('**/api/photos', (r) =>
    r.fulfill({ json: { items: [], count: 0, bytes: 0, maxPhotos: 1500, maxBytes: 512 * 1024 * 1024 } }),
  )
  const { external } = await setup(p)
  await importStory(p)
  await click(p, '图片')
  await click(p, '摄影与插画')
  const count = dlg(p).locator('.stock-count')
  await expect(count).toContainText('640 张可选')
  await p.getByLabel('配图来源').selectOption('noCredit')
  await expect(count).toContainText('435 张可选')
  await p.getByLabel('仅免署名 CC0').check()
  await expect(count).toContainText('369 张可选')
  await p.getByLabel('仅免署名 CC0').uncheck()
  await p.getByLabel('配图来源').selectOption('cn')
  await expect(count).toContainText('200 张可选')
  await p.getByLabel('配图来源').selectOption('kylin')
  await expect(count).toContainText('97 张可选')
  await p.getByLabel('仅免署名 CC0').check()
  await expect(count).toContainText('0 张可选')
  await p.getByLabel('仅免署名 CC0').uncheck()
  await p.getByLabel('搜索摄影与插画').fill('山谷中的黎明')
  await expect(dlg(p).locator('.stock-detail')).toContainText('可商用')
  await expect(dlg(p).locator('.stock-detail')).toContainText('CC BY-SA 3.0')
  await click(p, '插入正文')
  await expect(body(p).locator('img[src]')).toHaveCount(1)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(body(p).locator('img[src]')).toHaveAttribute('alt', '山谷中的黎明')
  await click(p, '更多工具')
  await click(p, '编辑 Markdown')
  const input = p.getByLabel('Markdown 源码')
  await expect(input).toHaveValue(/papercrane.invalid\/image\/1/)
  const raw = await input.inputValue()
  expect(raw).not.toContain('配图署名')
  await input.fill(raw + '\n\n新增一条说明。')
  await click(p, '更新文章')
  await expect(body(p)).toContainText('新增一条说明。')
  const html = await browserClipboard(p)
  expect(html.pictures).toEqual([true])
  expect(html.content).toContain('优麒麟社区')
  expect(html.content).toContain('CC BY-SA 3.0')
  expect(html.content).toContain('改编图同许可')
  expect(html.links).toContain('https://creativecommons.org/licenses/by-sa/3.0/deed.zh-hans')
  expect(html.leaks).toBeFalsy()
  await click(p, '导出')
  const pending = p.waitForEvent('download')
  await p.getByRole('button', { name: /Markdown MD/ }).click()
  const md = readFileSync(await (await pending).path(), 'utf8')
  expect(md.includes('配图署名') && md.includes('CC-BY-SA-3.0')).toBe(true)
  const files = await zip(p)
  const credits = strFromU8(files['credits.txt'])
  expect(credits).toContain('Ubuntu Kylin community contributors')
  expect(credits).toContain('ubuntukylin-wallpapers')
  expect(strFromU8(files['article.html'])).toContain('CC BY-SA 3.0')
  await body(p).locator('img[src]').click()
  await click(p, '图片')
  await click(p, '摄影与插画')
  await p.getByLabel('仅免署名 CC0').check()
  await expect(count).toContainText('369 张可选')
  await p.getByLabel('搜索摄影与插画').fill('咖啡')
  await click(p, '替换选中图')
  await expect(body(p).locator('img[src]')).toHaveCount(1)
  const replaced = await zip(p)
  expect(strFromU8(replaced['credits.txt'])).not.toContain('优麒麟')
  expect(strFromU8(replaced['article.html'])).not.toContain('CC BY-SA 3.0')
  expect(external).toEqual([])
})
test('automatic import remembers preferences, discards obsolete matches and honours CC0', async ({
  page: p,
}) => {
  const { external } = await setup(p)
  await importStory(p, true)
  await expect(body(p).locator('img[src]')).toHaveCount(3)
  await click(p, '导入')
  const enabled = dlg(p).getByRole('switch', { name: '按段配图' })
  const input = p.getByLabel('粘贴文稿', { exact: true })
  await input.fill(paper)
  await expect(enabled).toHaveAttribute('aria-checked', 'true')
  await expect(dlg(p).locator('.auto-photo-note')).toContainText('已匹配 3 张正文图')
  await input.fill('周末练习\n\n01 机器人操作系统\n\n在实验室里调试人形机器人。')
  await input.fill('清晨的手冲咖啡\n\n01 自己做拿铁\n\n从烘焙咖啡豆开始做咖啡。')
  await dlg(p).getByLabel('仅 CC0').check()
  await expect(dlg(p).locator('.auto-photo-note')).toContainText('已匹配 1 张正文图')
  await expect(dlg(p).locator('.auto-photo-row img')).toHaveAttribute('alt', /咖啡|拿铁/)
  await click(p, '排版并新建')
  await expect(body(p).locator('img[src]')).toHaveCount(1)
  await expect(body(p)).not.toContainText('机器人')
  const files = await zip(p)
  expect(strFromU8(files['credits.txt'])).toContain('CC0')
  expect(external).toEqual([])
})
test('community templates recommend pictures, render chosen artwork and carry image license to a new draft', async ({
  page: p,
}) => {
  const { external } = await setup(p)
  await click(p, '今日灵感')
  await click(p, '预览年终盘点模板')
  await click(p, '按题选图')
  await expect(dlg(p).locator('.stock-count')).toContainText('年终盘点')
  await expect(dlg(p).locator('.stock-detail h3')).toHaveText('新一页计划')
  await p.getByLabel('配图来源').selectOption('kylin')
  await p.getByLabel('搜索摄影与插画').fill('山谷中的黎明')
  await click(p, '用作模板配图')
  await expect(dlg(p).locator('.idea-credit')).toContainText('优麒麟社区')
  await expect(dlg(p).locator('.idea-paper')).toContainText('CC BY-SA 3.0')
  await dlg(p).getByRole('button', { name: '新建文章', exact: true }).click()
  await expect(body(p).locator('img[src]')).toHaveCount(1)
  const files = await zip(p)
  const credits = strFromU8(files['credits.txt'])
  expect(credits).toContain('封面 / images/01.jpg')
  expect(credits).toContain('山谷中的黎明')
  expect(strFromU8(files['article.html']).match(/CC BY-SA 3.0/g)).toHaveLength(1)
  expect(external).toEqual([])
})
test('batch processing has independent previews, keeps originals in restore mode and saves selected images', async ({
  page: p,
}) => {
  const { external } = await setup(p)
  const files = [
    '# 简报·咖啡篇\n\n## 午后咖啡\n\n手冲咖啡和拿铁的不同之处。',
    '# 简报·机器人篇\n\n## 机器人操作系统\n\n具身智能和人形机器人。',
  ].map((s, i) => ({ name: '稿件' + i + '.md', mimeType: 'text/markdown', buffer: Buffer.from(s) }))
  await click(p, '导入')
  await dlg(p).locator('input[type=file]').setInputFiles(files)
  await expect(dlg(p)).toContainText('批量排版')
  await expect(dlg(p)).toContainText('已选 2 / 2')
  await p.getByLabel('逐篇配图').check()
  await expect(dlg(p).locator('.rendered img')).toHaveAttribute('alt', /拿铁|咖啡/)
  await dlg(p).getByText('简报·机器人篇', { exact: true }).first().click()
  await expect(dlg(p).locator('.rendered img')).toHaveAttribute('alt', '机器人实验台')
  await click(p, '仅导入')
  await expect(dlg(p).locator('.rendered img')).toHaveCount(0)
  await expect(p.getByLabel('逐篇配图')).toHaveCount(0)
  await click(p, '逐篇推荐')
  await expect(dlg(p).locator('.rendered img')).toHaveCount(1)
  await click(p, '新建 2 篇')
  await expect(dlg(p)).toHaveAccessibleName('草稿箱')
  await dlg(p).getByPlaceholder('搜索文章标题、作者和摘要').fill('简报·')
  await expect(dlg(p).locator('.draft-row').first()).toBeVisible()
  await dlg(p)
    .locator('.draft-row')
    .filter({ hasText: '机器人篇' })
    .first()
    .getByText('简报·机器人篇', { exact: true })
    .click()
  await expect(title(p)).toHaveValue('简报·机器人篇')
  await expect(body(p).locator('img[src]')).toHaveAttribute('alt', '机器人实验台')
  expect(external).toEqual([])
})
test('mobile filtering, detail, manual replacement and skip run without overflowing the dialog', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await setup(p)
  await click(p, '模板')
  await click(p, '按文配图')
  const overflow = () =>
    dlg(p).evaluate((el) =>
      [
        el,
        ...el.querySelectorAll(
          '.stock-top,.stock-filters,.stock-slot,.dialog-foot,.stock-detail,.stock-actions,.stock-mosaic,.stock-browser',
        ),
      ]
        .filter((n) => n.scrollWidth > n.clientWidth + 2)
        .map((n) => n.className),
    )
  expect(await overflow()).toEqual([])
  await dlg(p)
    .getByRole('button', { name: /摄影与插画/ })
    .click()
  await expect(dlg(p).locator('.stock-tile').first()).toBeVisible()
  await p.getByLabel('配图来源').selectOption('studio')
  await p.getByLabel('搜索摄影与插画').fill('中秋')
  await dlg(p).locator('.stock-tile').first().click()
  await expect(dlg(p).locator('.stock-detail')).toContainText('月下团圆')
  expect(await overflow()).toEqual([])
  await click(p, '返回图库')
  await p.setViewportSize({ width: 360, height: 782 })
  expect(await overflow()).toEqual([])
  await dlg(p).locator('.stock-tile').first().click()
  await click(p, '插入正文')
  await expect(body(p).locator('img[alt="月下团圆"]')).toHaveCount(1)
})
test('new domestic work is immediately searchable, proxied, sanitized and usable without sending article terms', async ({
  page: p,
}) => {
  const id = 'e'.repeat(40),
    key = '/api/inspiration/editorial/'
  const item = {
    id,
    provider: 'forum',
    maker: '示例摄影师',
    title: '待测山间咖啡',
    license: 'CC-BY-4.0',
    medium: 'photo',
    width: 1920,
    height: 1200,
    checked: '2026-12-26',
    published: '2026-12-22',
    topic: 9108,
    post: 42,
    link: 'https://example.org/tracker',
  }
  await p.route('**/api/status', (r) =>
    r.fulfill({
      json: {
        papercrane: 1,
        protected: false,
        locked: false,
        inspiration: true,
        editorial: true,
        kylin: true,
        chinaOnly: true,
        model: null,
      },
    }),
  )
  await p.route('**/api/inspiration/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path === key.slice(0, -1))
      return r.fulfill({
        json: {
          time: Date.now(),
          items: [item, { ...item, maker: 'BAD', id: 'a'.repeat(40), license: 'CC BY-NC 4.0' }],
        },
      })
    if (path === '/api/inspiration/kylin')
      return r.fulfill({ json: { time: Date.now(), version: '26.10', items: [] } })
    if (path === key + id + '/full' || path === key + id + '/thumb')
      return r.fulfill({ body: photo, contentType: 'image/jpeg' })
    return r.fulfill({ status: 503, body: 'no network' })
  })
  const { external, requests } = await setup(p, true)
  test.skip(
    (await p.locator('.save-status').innerText()) === '已存到浏览器',
    'only self-hosted servers ingest community photos',
  )
  await importStory(p)
  await click(p, '按文配图')
  await expect(dlg(p).locator('.stock-state')).toContainText('新增 1 张')
  await p.getByLabel('配图来源').selectOption('forum')
  await expect(dlg(p).locator('.stock-slot')).toHaveCount(1)
  await expect(dlg(p)).toContainText('待测山间咖啡')
  await expect(dlg(p).getByRole('link', { name: /安同社区投稿/ })).toHaveAttribute(
    'href',
    'https://bbs.aosc.io/t/topic/9108/42',
  )
  await click(p, '插入 1 张配图')
  await expect(body(p).locator('img[src]')).toHaveAttribute('alt', '待测山间咖啡')
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(body(p).locator('img[src]')).toHaveAttribute('src', /^data:image\/jpeg/)
  const files = await zip(p)
  const credits = strFromU8(files['credits.txt'])
  expect(credits).toContain('示例摄影师')
  expect(credits).not.toContain('tracker')
  expect(strFromU8(files['article.html'])).toContain('CC BY 4.0')
  expect(requests.some((s) => s.endsWith(key + id + '/full'))).toBeTruthy()
  expect(requests.every((s) => !/[一-龥]|coffee|tracker|[?]/i.test(decodeURIComponent(s)))).toBeTruthy()
  expect(external).toEqual([])
})
