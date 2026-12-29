import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync, strToU8 } from 'fflate'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()
const click = async (page: Page, name: string) => button(page, name).click()
const title = (page: Page) => page.getByLabel('文章标题', { exact: true })
const body = (page: Page) => page.locator('.tiptap')
const modal = (page: Page) => page.getByRole('dialog').last()
const errors = new Map<Page, string[]>()
const first = '去山野，找回生活的松弛感'
const raw =
  '校园里的春日读书会\n一、带上心爱的书\n4月10日，我们邀请同学们在操场一起分享最喜欢的一本书。\n二、报名方式\n小贴士：请在周三前登记。\n“我还想和朋友们再读一遍。”'
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  errors.set(page, [])
  page.on('pageerror', (e) => errors.get(page)!.push(e.message))
  await page.goto('/')
  await expect(title(page)).toBeVisible()
  await click(page, '设置与帮助')
  await click(page, '新建示例稿')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(title(page)).toHaveValue(first)
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
  errors.delete(page)
})

test('theme switch, local overrides, undo and persistence across reload', async ({ page }) => {
  const original = await body(page).textContent()
  await click(page, '套用商务简报')
  await expect(body(page).locator('h2').first()).toHaveCSS('color', 'rgb(49, 90, 185)')
  await expect(body(page).locator('img').first()).toHaveAttribute(
    'src',
    new URL('art/hill.jpg', page.url()).pathname,
  )
  await click(page, '撤销')
  await expect(body(page).locator('h2').first()).toHaveCSS('color', 'rgb(23, 131, 104)')
  expect(await body(page).textContent()).toEqual(original)
  await click(page, '增大正文字号')
  await expect(body(page).locator('p').first()).toHaveCSS('font-size', '17px')
  await body(page).locator('p').first().click()
  await click(page, '局部样式')
  await click(page, '增大段落字号')
  await expect(body(page).locator('p').first()).toHaveCSS('font-size', '18px')
  await title(page).fill('独立测试稿')
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  await page.reload()
  await expect(title(page)).toHaveValue('独立测试稿')
  await expect(body(page).locator('p').first()).toHaveCSS('font-size', '18px')
})

test('paste original, classify, override theme, keep text and open preview', async ({ page }) => {
  await click(page, '导入')
  await page.getByLabel('粘贴文稿', { exact: true }).fill(raw)
  await expect(modal(page).locator('.rendered h2')).toHaveCount(2)
  await expect(modal(page).locator('h1')).toHaveText('校园里的春日读书会')
  await expect(modal(page).locator('.theme-picker button').first()).toContainText('校园手记')
  await click(page, '选择极简黑白')
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue('校园里的春日读书会')
  await expect(body(page).locator('h2')).toHaveCount(2)
  for (const line of raw.split('\n').slice(1)) await expect(body(page)).toContainText(line)
  await click(page, '预览')
  await click(page, '320 px')
  const widths = await modal(page)
    .locator('.preview-device')
    .evaluate((el) => [el.clientWidth, el.scrollWidth])
  expect(widths[0]).toBe(widths[1])
  await click(page, '发布前检查')
  await expect(modal(page)).toContainText('标题')
  await page.keyboard.press('Escape')
  await click(page, '我的文章')
  await click(page, '草稿箱')
  await expect(modal(page)).toContainText(first)
})

test('AI apply with manual role and exact undo', async ({ page }) => {
  await click(page, 'AI 排版')
  await click(page, '选择极简黑白')
  await modal(page).locator('summary').click()
  await modal(page).getByLabel('第2段角色').selectOption('note')
  await click(page, '应用排版')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(body(page).locator('h2').first()).toHaveCSS('color', 'rgb(40, 44, 50)')
  await expect(body(page).locator('p').first()).toHaveCSS('background-color', 'rgb(239, 239, 240)')
  await click(page, '撤销')
  await expect(body(page).locator('h2').first()).toHaveCSS('color', 'rgb(23, 131, 104)')
  await click(page, '历史')
  await expect(modal(page)).toContainText('智能排版前')
})

test('rich clipboard contains no editor markup and can paste into a fresh editable', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await click(page, '复制到公众号')
  await expect(page.getByRole('status')).toContainText('正文已复制')
  const payload = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const html = await (await item.getType('text/html')).text()
    const plain = await (await item.getType('text/plain')).text()
    return {
      types: item.types,
      plain,
      hasStyle: html.includes('line-height'),
      header: html.includes('纸鹤编辑部'),
      image: html.includes('data:image/jpeg;base64,'),
      ui: html.includes('data-position') || html.includes('ProseMirror'),
      hasNumber: html.includes('01'),
    }
  })
  expect(payload.types).toEqual(expect.arrayContaining(['text/plain', 'text/html']))
  expect(payload.plain).toContain('坐上了开往山里')
  expect(payload).toMatchObject({ hasStyle: true, header: false, image: true, ui: false, hasNumber: true })
  const other = await context.newPage()
  await other.goto('/')
  await other.evaluate(() => {
    document.body.innerHTML = '<div role="textbox" contenteditable="true"></div>'
  })
  await other.locator('[contenteditable]').focus()
  await other.keyboard.press(process.platform === 'darwin' ? 'Meta+v' : 'Control+v')
  await expect(other.locator('img')).toHaveCount(1)
  const highlighted = other.getByText('别急着赶路，沿途也有风景。', { exact: true })
  await expect(highlighted).toHaveCSS('font-weight', '700')
  await expect(highlighted).toHaveCSS('color', 'rgb(23, 131, 104)')
  await expect(other.locator('h2')).toHaveCount(3)
  await expect(other.locator('span + h2')).toHaveCount(2)
  await expect(other.locator('h2 + span + p')).toHaveCount(3)
  await expect(other.locator('h2 + span + p').first()).toHaveCSS('border-left-style', 'solid')
  await expect(other.locator('img').first()).toHaveCSS('padding-top', '7px')
  await other.close()
})

test('title, paragraph editing, find and replace, keyboard shortcuts, conflict copy', async ({
  page,
  context,
}) => {
  await click(page, '我的文章')
  await click(page, '新建文章')
  await expect(title(page)).toHaveValue('')
  await title(page).fill('待编辑')
  await body(page).click()
  await page.keyboard.insertText('秒排文字 这里有两处文字')
  await page.keyboard.press('Control+f')
  await modal(page).getByRole('textbox').first().fill('文字')
  await modal(page).getByRole('textbox').last().fill('段落')
  await click(page, '全部替换')
  await page.keyboard.press('Escape')
  await expect(body(page)).toHaveText('秒排段落 这里有两处段落')
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  const other = await context.newPage()
  await other.goto('/')
  await expect(title(other)).toHaveValue('待编辑')
  await title(page).fill('第一份稿件')
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  await title(other).fill('保留我的副本')
  await expect(other.getByRole('status')).toContainText('另存为副本')
  await click(other, '我的文章')
  await click(other, '草稿箱')
  await expect(modal(other)).toContainText('第一份稿件')
  await expect(modal(other)).toContainText('保留我的副本')
  await modal(other).getByText('第一份稿件', { exact: true }).first().click()
  await expect(title(other)).toHaveValue('第一份稿件')
  await other.close()
})

test('layout grid, QR, local picture, long image and ZIP download', async ({ page }) => {
  await click(page, '布局')
  await click(page, '双图拼接')
  await expect(body(page).locator('table img')).toHaveCount(2)
  await click(page, '图片')
  await click(page, '二维码')
  await modal(page).getByRole('textbox').fill('https://example.org/')
  await click(page, '插入正文')
  await expect(body(page).locator('img')).toHaveCount(4)
  const file = page.waitForEvent('filechooser')
  await page.locator('.upload-tile').click()
  await (await file).setFiles('public/art/tea.jpg')
  await expect(body(page).locator('img[alt="tea"]')).toHaveCount(1)
  await click(page, '导出')
  const zip = page.waitForEvent('download')
  await page.getByRole('button', { name: /发稿包 ZIP/ }).click()
  const data = unzipSync(readFileSync(await (await zip).path()))
  expect(Object.keys(data)).toContain('article.html')
  const editable = Buffer.from(data['article.papercrane.json']).toString('utf8')
  expect(editable).toContain('"/art/hill.jpg"')
  expect(editable).not.toContain('/PaperCrane/art/')
  expect(Object.keys(data).filter((n) => n.startsWith('images/')).length).toBeGreaterThan(2)
  await click(page, '导出')
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: /高清长图/ }).click()
  const bytes = readFileSync(await (await png).path())
  expect(bytes.readUInt32BE(16)).toBe(1080)
  expect(bytes.length).toBeGreaterThan(50000)
})

test('inline editing, preserving style selection, snippets, cover layers', async ({ page }) => {
  await body(page).locator('p').first().click()
  await click(page, '样式')
  await page.locator('.library .filters').getByText('引用').click()
  await page.locator('.style-tile').filter({ hasText: '边框卡片' }).click()
  await expect(body(page)).toContainText('周六早上七点')
  await expect(body(page).locator('blockquote').first()).toContainText('周六早上七点')
  await body(page).locator('img').first().hover()
  await click(page, '段落操作')
  await click(page, '收藏片段')
  await click(page, '收藏')
  await expect(page.locator('.block-tile')).toHaveCount(1)
  await click(page, '布局')
  await click(page, '自由设计封面')
  await click(page, '文字')
  await modal(page).getByLabel('封面文字').fill('周末刊')
  await click(page, '色块')
  await click(page, '下移图层')
  const download = page.waitForEvent('download')
  await click(page, '下载封面')
  const bytes = readFileSync(await (await download).path())
  expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8')
})

test('mobile editor and preview are reachable without horizontal overflow', async ({ page }) => {
  for (const width of [320, 375, 390, 414, 640, 768, 1024, 1280, 1536]) {
    await page.setViewportSize({ width, height: 820 })
    await page.waitForTimeout(150)
    await expect(title(page)).toBeInViewport()
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('.app-head,.statusbar,.desk,.paper,.rail')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    )
    expect(sizes, 'Width ' + width).toEqual([])
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click(page, 'AI 排版')
  await click(page, '看效果')
  await expect(modal(page).locator('h1')).toContainText(first)
  await click(page, '返回设置')
  await page.keyboard.press('Escape')
  await click(page, '模板')
  await click(page, '套用海盐蓝调')
  await expect(page.locator('.library')).toHaveCount(0)
  await expect(body(page).locator('h2').first()).toHaveCSS('color', 'rgb(41, 120, 203)')
})

test('long title grows and shrinks across phone and desktop widths without losing a line', async ({
  page,
}) => {
  const field = title(page)
  const height = () => field.evaluate((el) => el.clientHeight)
  const fits = () => field.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)
  await page.setViewportSize({ width: 1440, height: 850 })
  const text = '学校开放日邀请函，带孩子到校园里认识新的朋友，和老师一起体验丰富的自然课堂。'.repeat(2)
  await field.fill(text)
  await expect.poll(fits).toBe(true)
  const wide = await height()
  await page.setViewportSize({ width: 360, height: 800 })
  await expect.poll(height).toBeGreaterThan(wide)
  await expect.poll(fits).toBe(true)
  await page.setViewportSize({ width: 1440, height: 850 })
  await expect.poll(height).toBe(wide)
  await expect(field).toHaveValue(text)
  await field.fill('学校开放日')
  await expect.poll(height).toBeLessThan(wide)
  await expect.poll(fits).toBe(true)
})

test('subscribe, install, verify, upgrade and roll back a versioned catalog', async ({ page }) => {
  const ids = 'four-seasons'
  const basePack = JSON.parse(readFileSync('examples/materials/' + ids + '.json', 'utf8'))
  let version = 1,
    corrupt = false
  await page.route('**/packs/index.json', async (route) => {
    const content = JSON.stringify({ ...basePack, version, name: '更新测试 v' + version })
    const sha256 = createHash('sha256').update(content).digest('hex')
    await route.fulfill({
      json: {
        format: 'papercrane-feed',
        packs: [
          { name: '冬日专刊', id: ids, version, url: 'test.json', sha256: corrupt ? 'f'.repeat(64) : sha256 },
        ],
      },
    })
  })
  await page.route('**/packs/test.json', async (route) =>
    route.fulfill({ json: { ...basePack, version, name: '更新测试 v' + version } }),
  )
  await click(page, '素材包')
  await click(page, '查看并安装')
  await expect(modal(page)).toContainText('已核对文件摘要')
  await click(page, '确认安装')
  await expect(modal(page)).toContainText('更新测试 v1 · v1')
  version = 2
  await click(page, '发现素材')
  await click(page, '检查更新')
  await click(page, '查看更新')
  await click(page, '确认安装')
  await expect(modal(page)).toContainText('更新测试 v2 · v2')
  await click(page, '回退')
  await expect(modal(page)).toContainText('更新测试 v1 · v1')
  version = 3
  corrupt = true
  await click(page, '发现素材')
  await click(page, '检查更新')
  await expect(page.locator('.pack-row')).toContainText('v3')
  await click(page, '查看更新')
  await expect(modal(page)).toContainText('校验值不一致')
  await click(page, '回到模板中心')
  await click(page, '套用冬日读书会')
  await expect(title(page)).toHaveValue(first)
  await page.getByRole('button', { name: '从样稿新建' }).first().click()
  await expect(title(page)).toHaveValue(/围炉读书会/)
  await expect(body(page).locator('img').first()).toHaveAttribute(
    'src',
    new URL('art/snow.jpg', page.url()).pathname,
  )
  await page.reload()
  await expect(button(page, '套用冬日读书会')).toBeVisible()
})

test('author a portable pack and import into an independent browser profile', async ({
  page,
  browser,
  baseURL,
}) => {
  await click(page, '存为我的模板')
  await modal(page)
    .getByPlaceholder(/每周三/)
    .fill('内部季刊')
  await modal(page).getByRole('switch', { name: '附带当前文章作为样稿' }).click()
  await modal(page).getByRole('switch', { name: '同时导出可分享的素材包' }).click()
  const go = page.waitForEvent('download')
  await click(page, '保存并下载')
  const file = await go
  const path = await file.path()
  const data = JSON.parse(readFileSync(path, 'utf8'))
  expect(data.format).toBe('papercrane-pack')
  expect(data.templates[0].sample.title).toBe(first)
  const second = await browser.newPage({ baseURL, viewport: { width: 1366, height: 850 } })
  await second.goto('/')
  await click(second, '素材包')
  await second
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'team.json', mimeType: 'application/json', buffer: readFileSync(path) })
  await click(second, '确认安装')
  await expect(modal(second)).toContainText('内部季刊')
  await click(second, '回到模板中心')
  await expect(button(second, '套用内部季刊')).toBeVisible()
  await second.close()
})

test('DOCX styled paragraph with an embedded image, HTML and Markdown import', async ({ page }) => {
  const contentTypes =
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
  const doc =
    '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body><w:p><w:r><w:t>测试文件的标题</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>保留加粗的段落。</w:t></w:r></w:p><w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="图" descr="海面"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rId1"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p></w:body></w:document>'
  const rels =
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/sea.jpg"/></Relationships>'
  const docx = Buffer.from(
    zipSync({
      '[Content_Types].xml': strToU8(contentTypes),
      'word/document.xml': strToU8(doc),
      'word/_rels/document.xml.rels': strToU8(rels),
      'word/media/sea.jpg': readFileSync('public/art/sea.jpg'),
    }),
  )
  const load = async (name: string, buffer: Buffer) => {
    await click(page, '导入')
    await click(page, '导入文件')
    await modal(page)
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
    await expect(button(page, '仅导入')).toBeEnabled()
    await click(page, '仅导入')
    await expect(modal(page)).toHaveCount(0)
  }
  await load('demo.docx', docx)
  await expect(title(page)).toHaveValue('测试文件的标题')
  await expect(body(page).locator('strong')).toContainText('保留加粗')
  await expect(body(page).locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await load(
    'example.html',
    Buffer.from(
      '<h1>标题</h1><p>你好<b>世界</b></p><script>bad()</script><img src="javascript:bad()" onload="bad()"><a href="javascript:bad()">不可点</a>',
    ),
  )
  await expect(body(page).locator('a,script,[onload]')).toHaveCount(0)
  await expect(body(page)).toContainText('你好世界')
  await load(
    'example.md',
    Buffer.from(
      '# 明日通讯\n\n## 一起出发\n\n这是 **加粗文字**\n\n> 保持好奇\n\n- 第一行\n- 第二行\n\n|时间|任务|\n|---|---|\n|周一|开会|',
    ),
  )
  await expect(title(page)).toHaveValue('明日通讯')
  await expect(body(page).locator('strong')).toContainText('加粗文字')
  await expect(body(page).locator('li')).toHaveCount(2)
  await expect(body(page).locator('blockquote')).toHaveCount(1)
  await expect(body(page).locator('td')).toHaveCount(2)
  await click(page, '更多工具')
  await click(page, '编辑 Markdown')
  await expect(page.getByLabel('Markdown 源码')).toHaveValue(/## 一起出发/)
  await page.getByLabel('Markdown 源码').fill('# 朋友来信\n\n好友最近的**消息**。')
  await click(page, '更新文章')
  await expect(title(page)).toHaveValue('朋友来信')
  await expect(body(page).locator('strong')).toHaveText('消息')
})

test('built-in catalog and making, importing and updating a no-code offline pack', async ({ page }) => {
  await click(page, '素材包')
  await expect(modal(page)).toContainText('四时来信')
  await expect(modal(page)).toContainText('运营小组')
  await page
    .locator('.pack-row')
    .filter({ hasText: '运营小组' })
    .getByRole('button', { name: '查看并安装' })
    .click()
  await expect(modal(page)).toContainText('已核对文件摘要')
  await click(page, '返回')
  await click(page, '制作素材包')
  await page.getByPlaceholder(/编辑部的秋日灵感/).fill('排版专项组')
  await page.getByLabel('添加素材包配图').setInputFiles('public/art/book.jpg')
  await expect(modal(page)).toContainText('已选 2 项')
  const v1 = page.waitForEvent('download')
  await click(page, '导出 v1')
  const prior = readFileSync(await (await v1).path())
  const p = JSON.parse(prior.toString())
  expect(p.images).toHaveLength(1)
  expect(p.templates).toHaveLength(1)
  expect(p.templates[0].sample).toBeUndefined()
  await click(page, '素材包')
  await modal(page)
    .locator('input[type=file]')
    .setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: prior })
  await click(page, '确认安装')
  await expect(modal(page)).toContainText('排版专项组 · v1')
  await click(page, '制作素材包')
  await page
    .getByLabel('读取旧素材包')
    .setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: prior })
  await expect(modal(page)).toContainText('从 v1 升级到 v2')
  await page.getByLabel('添加素材包配图').setInputFiles('public/art/sea.jpg')
  await expect(modal(page)).toContainText('已选 3 项')
  const v2 = page.waitForEvent('download')
  await click(page, '导出 v2')
  const next = readFileSync(await (await v2).path())
  const data = JSON.parse(next.toString())
  expect(data).toMatchObject({ version: 2, id: p.id, name: p.name })
  expect(data.images).toHaveLength(2)
  await click(page, '素材包')
  await modal(page)
    .locator('input[type=file]')
    .setInputFiles({ name: 'new.json', mimeType: 'application/json', buffer: next })
  await click(page, '确认安装')
  await expect(modal(page)).toContainText('排版专项组 · v2')
  await click(page, '回退')
  await expect(modal(page)).toContainText('排版专项组 · v1')
})

test('workspace-only sharing across two browsers, update and unshare retain installed templates', async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(
    (await page.locator('.save-status').innerText()) === '已存到浏览器',
    'Requires a self-hosted workspace',
  )
  const name = '共享季刊' + Date.now()
  await click(page, '素材包')
  await click(page, '制作素材包')
  await page.getByPlaceholder(/编辑部的秋日灵感/).fill(name)
  await click(page, '共享到工作区')
  await click(page, '确认共享')
  const row = (p: Page) => p.locator('.pack-row').filter({ hasText: name })
  await expect(row(page)).toContainText('本工作区')
  const saved = page.waitForEvent('download')
  await row(page).getByRole('button', { name: '下载工作区素材包' }).click()
  const v1 = readFileSync(await (await saved).path())
  const second = await browser.newPage({ baseURL, viewport: { width: 1366, height: 850 } })
  await second.goto('/')
  const previous = await body(second).textContent()
  await click(second, '素材包')
  await row(second).getByRole('button', { name: '查看并安装' }).click()
  await click(second, '确认安装')
  await expect(row(second)).toContainText('v1')
  await click(page, '制作素材包')
  await page
    .getByLabel('读取旧素材包')
    .setInputFiles({ name: 'shared.json', mimeType: 'application/json', buffer: v1 })
  await expect(modal(page)).toContainText('从 v1 升级到 v2')
  await click(page, '共享到工作区')
  await click(page, '确认共享')
  await expect(row(page)).toContainText('v2')
  await click(second, '发现素材')
  await click(second, '检查更新')
  await row(second).getByRole('button', { name: '查看更新' }).click()
  await click(second, '确认安装')
  await expect(row(second)).toContainText('v2')
  await row(page).getByRole('button', { name: '取消共享' }).click()
  await click(page, '停止共享')
  await expect(row(page)).toHaveCount(0)
  await click(second, '回到模板中心')
  await second.reload()
  await expect(button(second, '套用' + name)).toBeVisible()
  expect(await body(second).textContent()).toEqual(previous)
  await second.close()
})

test('large embedded images survive Markdown export, import and short-reference editing', async ({
  page,
}) => {
  const download = page.waitForEvent('download')
  await click(page, '导出')
  await page.getByRole('button', { name: /Markdown MD/ }).click()
  const raw = readFileSync(await (await download).path())
  expect(raw.length).toBeGreaterThan(500000)
  expect(raw.toString()).toContain('data:image/jpeg;base64,')
  await click(page, '导入')
  await click(page, '导入文件')
  await modal(page)
    .locator('input[type=file]')
    .setInputFiles({ name: 'embedded.md', mimeType: 'text/markdown', buffer: raw })
  await expect(button(page, '仅导入')).toBeEnabled()
  await click(page, '仅导入')
  await expect(modal(page)).toHaveCount(0)
  await expect(title(page)).toHaveValue(first)
  await expect(body(page).locator('img').first()).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  const src = await body(page).locator('img').first().getAttribute('src')
  expect(src!.length).toBeGreaterThan(500000)
  await click(page, '更多工具')
  await click(page, '编辑 Markdown')
  const input = page.getByLabel('Markdown 源码')
  await expect(input).toHaveValue(/papercrane.invalid\/image\/1/)
  const text = await input.inputValue()
  expect(text.length).toBeLessThan(5000)
  await input.fill(text + '\n\n新增的内容。')
  await click(page, '更新文章')
  await expect(body(page)).toContainText('新增的内容。')
  expect((await body(page).locator('img').first().getAttribute('src')) === src).toBe(true)
})

test('long pasted paragraph can be split or kept verbatim, version restore preserves the newer text', async ({
  page,
}) => {
  const text =
    '这次活动由读者发起，志愿者会在当天带来新买的书籍。我们会围着长桌一起读书，遇到有趣的句子就停下来，轮流念给大家听。'.repeat(
      7,
    )
  await click(page, '导入')
  await page.getByLabel('粘贴文稿', { exact: true }).fill('本周活动摘要\n' + text)
  const ps = modal(page).locator('.rendered p')
  await expect.poll(() => ps.count()).toBeGreaterThan(1)
  await page.getByRole('switch', { name: '长段智能分段' }).click()
  await expect(ps).toHaveCount(1)
  await page.getByRole('switch', { name: '长段智能分段' }).click()
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue('本周活动摘要')
  expect((await body(page).textContent())?.replace(/\s/g, '')).toBe(text)
  await click(page, '历史')
  await click(page, '保存当前版本')
  await expect(modal(page).locator('.version-list')).toContainText('手动保存')
  await page.keyboard.press('Escape')
  await title(page).fill('稍后修改的标题')
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  await click(page, '历史')
  await click(page, '恢复此版本')
  await expect(title(page)).toHaveValue('本周活动摘要')
  await click(page, '历史')
  await expect(modal(page).locator('.version-list')).toContainText('稍后修改的标题')
})

test('WeChat draft UI prepares compressed images only after confirmation, using an isolated stub', async ({
  page,
}) => {
  test.skip(
    (await page.locator('.save-status').innerText()) === '已存到浏览器',
    'Requires a self-hosted workspace',
  )
  let sent = 0
  await page.route('**/api/status', (r) =>
    r.fulfill({ json: { protected: false, locked: false, model: null, wechat: '模拟账号', papercrane: 1 } }),
  )
  await page.route('**/api/wechat/draft', async (r) => {
    const data = r.request().postDataJSON()
    sent++
    expect(data.confirm).toBe(true)
    expect(data.digest).toEqual('本周专栏摘要')
    expect(data.images).toHaveLength(1)
    for (const src of [data.cover, ...data.images]) {
      expect(src.startsWith('data:image/jpeg;base64,')).toBe(true)
      expect(src.length).toBeLessThan(1330000)
    }
    await r.fulfill({ json: { mediaId: 'test-only', account: '模拟账号' } })
  })
  await page.reload()
  await click(page, '更多复制选项')
  await click(page, '同步到微信草稿箱')
  await expect(button(page, '确认存入草稿箱')).toBeDisabled()
  await modal(page).getByRole('textbox').fill('本周专栏摘要')
  expect(sent).toBe(0)
  await modal(page).getByRole('checkbox').check()
  await click(page, '确认存入草稿箱')
  await expect(modal(page)).toContainText('已保存到 模拟账号 的草稿箱')
  expect(sent).toBe(1)
})

test('default style for recurring columns, current style toggle and chapter labels on a non-numbered theme', async ({
  page,
}) => {
  await click(page, '套用海盐蓝调')
  await click(page, '增大正文字号')
  await click(page, '存为我的模板')
  await modal(page)
    .getByPlaceholder(/每周三/)
    .fill('每周栏目的蓝色')
  await modal(page).getByRole('switch', { name: '设为新稿默认版式' }).click()
  await click(page, '保存模板')
  await expect(modal(page)).toHaveCount(0)
  await click(page, '套用商务简报')
  await click(page, '导入')
  await page.getByLabel('粘贴文稿', { exact: true }).fill('科学小报\n\n## 为何云朵会下雨\n\n云里有很多水滴。')
  const theme = modal(page).locator('.theme-picker button').first()
  await expect(theme).toContainText('每周栏目的蓝色')
  await expect(theme).toHaveAttribute('aria-pressed', 'true')
  await click(page, '沿用当前版式')
  await expect(modal(page).locator('.rendered h2')).toHaveCSS('color', 'rgb(49, 90, 185)')
  await click(page, '选择每周栏目的蓝色')
  await modal(page).getByLabel('自动排版序号').selectOption('letter')
  await expect(modal(page).locator('.rendered h2')).toHaveText('A为何云朵会下雨')
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue('科学小报')
  await expect(body(page).locator('h2')).toHaveCSS('color', 'rgb(41, 120, 203)')
  await expect(body(page).locator('p')).toHaveCSS('font-size', '17px')
  await click(page, '设置与帮助')
  await click(page, '取消默认版式')
  await expect(modal(page)).not.toContainText('取消默认版式')
})

test('fillable sample renders live, catches missing fields and reuses editable styled text', async ({
  page,
}) => {
  await click(page, '素材包')
  await page
    .locator('.pack-row')
    .filter({ hasText: '填空即用' })
    .getByRole('button', { name: '查看并安装' })
    .click()
  await click(page, '确认安装')
  await click(page, '回到模板中心')
  const tile = page.locator('.theme-tile').filter({ hasText: '线下活动邀请' })
  await tile.getByText('从样稿新建').click()
  await modal(page).getByLabel('填写活动名称').fill('春日烘焙课')
  await modal(page).getByLabel('填写活动时间').fill('3 月 18 日')
  await modal(page).getByLabel('填写活动地点').fill('花园广场')
  const preview = modal(page).locator('.rendered')
  await expect(preview.locator('h1')).toHaveText('春日烘焙课，等你来参加')
  await expect(preview.getByText(/3 月 18 日/)).toHaveCount(2)
  await modal(page).getByRole('button', { name: '新建文章', exact: true }).click()
  await expect(title(page)).toHaveValue('春日烘焙课，等你来参加')
  await click(page, '更多复制选项')
  await click(page, '发布前检查')
  await expect(modal(page)).toContainText('还有 3 项未填写')
  await click(page, '去填写')
  await modal(page).getByLabel('填写活动内容').fill('一起做面包')
  await modal(page).getByLabel('填写报名方式').fill('到店登记')
  await modal(page).getByLabel('填写主办方').fill('面包工坊')
  await click(page, '应用填写')
  await expect(body(page)).toContainText('一起做面包')
  await expect(body(page)).not.toContainText('{{')
  await expect(body(page).locator('img')).toHaveCount(1)
  await click(page, '撤销')
  await expect(body(page)).toContainText('{{活动内容}}')
})

test('designed cover, digest, file bundle, image-only clipboard and JSON reimport', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await click(page, '布局')
  await click(page, '自由设计封面')
  await click(page, '设为封面')
  await expect(modal(page)).toHaveCount(0)
  await click(page, '更多复制选项')
  await click(page, '封面与摘要')
  await expect(modal(page).locator('.article-cover img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await click(page, '摘取正文开头')
  await expect(modal(page).getByLabel('文章摘要')).toHaveValue(/周六早上七点/)
  await modal(page).getByLabel('文章摘要').fill('一封从山里寄回来的信')
  await click(page, '保存发稿信息')
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  await page.reload()
  await click(page, '更多复制选项')
  await click(page, '发布前检查')
  await expect(modal(page)).toContainText('一封从山里寄回来的信')
  await expect(modal(page).locator('img[alt="已选封面"]')).toHaveAttribute('src', /^data:image\/jpeg/)
  await modal(page).locator('summary').click()
  await click(page, '复制图片')
  await expect(modal(page)).toContainText('已复制，可粘贴到正文')
  const types = await page.evaluate(async () => (await navigator.clipboard.read())[0].types)
  expect(types).toContain('image/png')
  const download = page.waitForEvent('download')
  await click(page, '下载发稿包')
  const pack = unzipSync(readFileSync(await (await download).path()))
  expect(pack['cover.jpg'].length).toBeGreaterThan(50000)
  expect(Buffer.from(pack['digest.txt']).toString()).toBe('一封从山里寄回来的信')
  await page.keyboard.press('Escape')
  await click(page, '导入')
  await click(page, '导入文件')
  await modal(page)
    .locator('input[type=file]')
    .setInputFiles({
      name: 'portable.json',
      mimeType: 'application/json',
      buffer: Buffer.from(pack['article.papercrane.json']),
    })
  await click(page, '仅导入')
  await expect(modal(page)).toHaveCount(0)
  await click(page, '更多复制选项')
  await click(page, '封面与摘要')
  await expect(modal(page).getByLabel('文章摘要')).toHaveValue('一封从山里寄回来的信')
  await expect(modal(page).locator('.article-cover img')).toHaveAttribute('src', /^data:image\/jpeg/)
})

test('pasted rich document preserves images, headings and bold, strips unsafe attributes, supports plain fallback', async ({
  page,
}) => {
  await click(page, '导入')
  const paste = () =>
    page.getByLabel('粘贴文稿', { exact: true }).evaluate((el) => {
      const data = new DataTransfer()
      data.setData('text/plain', '编辑部消息\n周三见\n带上喜欢的书。')
      data.setData(
        'text/html',
        '<h1>编辑部消息</h1><h2>周三见</h2><img src="/art/book.jpg" onload="throw 1"><p>带上<strong>喜欢的书</strong>。</p><script>invalid()</script>',
      )
      el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
    })
  await paste()
  await expect(modal(page)).toContainText('已识别剪贴板图文')
  await expect(modal(page).locator('.rendered img')).toHaveCount(1)
  await expect(modal(page).locator('.rendered strong')).toHaveText('喜欢的书')
  await click(page, '改用纯文字')
  await expect(page.getByLabel('粘贴文稿', { exact: true })).toHaveValue(/周三见/)
  await expect(modal(page).locator('.rendered img')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await click(page, '导入')
  await paste()
  await click(page, '仅导入')
  await expect(title(page)).toHaveValue('编辑部消息')
  await expect(body(page).locator('strong')).toHaveText('喜欢的书')
  await expect(body(page).locator('img')).toHaveAttribute('src', new URL('art/book.jpg', page.url()).pathname)
  await expect(body(page).locator('[onload],script')).toHaveCount(0)
})
test('opt-in matching picture and section dividers retain prose and provide a default cover', async ({
  page,
}) => {
  await click(page, '导入')
  await page.getByLabel('粘贴文稿', { exact: true }).fill(raw)
  const preview = modal(page).locator('.rendered')
  await expect(preview.locator('h2')).toHaveCount(2)
  await expect(preview.locator('img')).toHaveCount(0)
  await modal(page).getByRole('switch', { name: '匹配题图' }).click()
  await modal(page).getByRole('switch', { name: '章节分割线' }).click()
  await expect(preview.locator('img')).toHaveAttribute('src', new URL('art/book.jpg', page.url()).pathname)
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue('校园里的春日读书会')
  await expect(body(page).locator('[data-separator]')).toHaveCount(1)
  await expect(body(page).locator('img')).toHaveAttribute('src', new URL('art/book.jpg', page.url()).pathname)
  for (const part of raw.split('\n').slice(1)) await expect(body(page)).toContainText(part)
  await click(page, '更多复制选项')
  await click(page, '封面与摘要')
  await expect(modal(page).locator('.article-cover img')).toHaveAttribute(
    'src',
    new URL('art/book.jpg', page.url()).pathname,
  )
})

test('multiple documents, unified theme, filter backup and restore a collection without overwriting', async ({
  page,
}) => {
  const files = ['周一', '周二'].map((day) => ({
    name: day + '.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# 纸鹤日报测试' + day + '\n\n## 本期看点\n\n' + day + '编辑部来了新朋友。'),
  }))
  await click(page, '导入')
  await modal(page).locator('input[type=file]').setInputFiles(files)
  await expect(modal(page)).toContainText('批量排版')
  await expect(modal(page)).toContainText('已选 2 / 2')
  await click(page, '统一版式')
  await page.getByLabel('批量选择版式').selectOption('sea')
  await modal(page).getByText('纸鹤日报测试周二', { exact: true }).first().click()
  await expect(modal(page).locator('.rendered h1')).toHaveText('纸鹤日报测试周二')
  await expect(modal(page).locator('.rendered h2')).toHaveCSS('color', 'rgb(41, 120, 203)')
  await click(page, '新建 2 篇')
  await expect(modal(page)).toHaveAccessibleName('草稿箱')
  await modal(page).getByPlaceholder('搜索文章标题、作者和摘要').fill('纸鹤日报测试')
  await expect(modal(page).locator('.draft-row')).toHaveCount(2)
  const download = page.waitForEvent('download')
  await click(page, '导出筛选稿件')
  const file = await download
  const data = readFileSync(await file.path())
  const collection = JSON.parse(data.toString())
  expect(collection.format).toEqual('papercrane-drafts')
  expect(collection.entries).toHaveLength(2)
  expect(collection.entries[0].article.settings.theme).toBe('sea')
  expect(collection.entries[0].article.id).toBeUndefined()
  await page.keyboard.press('Escape')
  await click(page, '导入')
  await modal(page)
    .locator('input[type=file]')
    .setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/json', buffer: data })
  await expect(modal(page)).toHaveAccessibleName('批量排版')
  await expect(button(page, '仅导入')).toHaveAttribute('aria-pressed', 'true')
  await click(page, '新建 2 篇')
  await expect(modal(page)).toHaveAccessibleName('草稿箱')
  await modal(page).getByPlaceholder('搜索文章标题、作者和摘要').fill('纸鹤日报测试')
  await expect(modal(page).locator('.draft-row')).toHaveCount(4)
  await modal(page).getByText('纸鹤日报测试周一', { exact: true }).first().click()
  await expect(title(page)).toHaveValue('纸鹤日报测试周一')
  await expect(body(page).locator('h2')).toHaveCSS('color', 'rgb(41, 120, 203)')
})
test('invalid batch items report an error while successful drafts cannot be submitted twice', async ({
  page,
}) => {
  await click(page, '我的文章')
  await click(page, '批量排版')
  await page.getByLabel('批量导入文件').setInputFiles([
    { name: '错误稿.json', mimeType: 'application/json', buffer: Buffer.from('{"text":1}') },
    { name: '正常稿.txt', mimeType: 'text/plain', buffer: Buffer.from('可用的通知稿\n这是今天的天气预报。') },
  ])
  await expect(modal(page)).toContainText('已选 1 / 1')
  await expect(modal(page)).toContainText('缺少完整的文章结构')
  await click(page, '新建 1 篇')
  await expect(modal(page)).toContainText('已新建 1 篇，1 篇未完成')
  await expect(button(page, '新建 0 篇')).toBeDisabled()
  await click(page, '草稿箱')
  await expect(modal(page)).toContainText('可用的通知稿')
})
test('optional model path confirms outline before drafting and creates a separate article', async ({
  page,
}) => {
  test.skip(
    (await page.locator('.save-status').innerText()) === '已存到浏览器',
    'Requires a self-hosted backend',
  )
  const tasks: string[] = []
  await page.route('**/api/status', (r) =>
    r.fulfill({ json: { protected: false, locked: false, model: '模拟写作服务', papercrane: 1 } }),
  )
  await page.route('**/api/ai', async (r) => {
    const { task, input } = r.request().postDataJSON()
    tasks.push(task)
    if (task === 'compose') expect(input).toContain('编辑补充')
    const result =
      task === 'outline'
        ? '# 书店活动\n\n## 读书与写作'
        : task === 'compose'
          ? '# 书店的一天\n\n## 从阅读到写作\n\n周三下午，我们一同出发。'
          : { theme: 'sea', blocks: [{ index: 1, role: 'note' }] }
    await r.fulfill({ json: { result } })
  })
  await page.reload()
  await click(page, 'AI 排版')
  expect(tasks).toEqual([])
  await click(page, '请大模型辅助判断')
  await expect(modal(page)).toContainText('大模型辅助')
  await click(page, 'AI 写作')
  await page.getByLabel('写作要求').fill('给书友们的一封信')
  await click(page, '生成提纲')
  const outline = modal(page).getByLabel('确认并编辑提纲')
  await expect(outline).toHaveValue(/读书与写作/)
  await outline.fill((await outline.inputValue()) + '\n编辑补充')
  expect(tasks).toEqual(['layout', 'outline'])
  await click(page, '生成全文')
  await expect(modal(page).locator('h1')).toHaveText('书店的一天')
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue('书店的一天')
  expect(tasks).toEqual(['layout', 'outline', 'compose'])
  await click(page, '我的文章')
  await click(page, '草稿箱')
  await expect(modal(page)).toContainText(first)
})

test('session timeout offers local backup and saves pending edits after login', async ({ page }) => {
  test.skip(
    (await page.locator('.save-status').innerText()) === '已存到浏览器',
    'Requires backend authentication',
  )
  let expired = true
  await page.route('**/api/drafts/*', async (r) => {
    if (expired && r.request().method() === 'PUT')
      return r.fulfill({ status: 401, json: { error: '工作区已锁定，请重新登录' } })
    return r.continue()
  })
  await page.route('**/api/login', async (r) => {
    if (r.request().postDataJSON().password !== 'sample-login')
      return r.fulfill({ status: 401, json: { error: '密码不正确' } })
    expired = false
    return r.fulfill({ json: { ok: true } })
  })
  await title(page).fill('登录过期前保留这句')
  await expect(modal(page)).toHaveAccessibleName('登录已过期')
  const download = page.waitForEvent('download')
  await click(page, '先下载本篇备份')
  expect(JSON.parse(readFileSync(await (await download).path(), 'utf8')).article.title).toBe(
    '登录过期前保留这句',
  )
  await modal(page).getByLabel('工作区密码').fill('sample-login')
  await click(page, '重新登录')
  await expect(modal(page)).toHaveCount(0)
  await expect(page.locator('.save-status')).toHaveClass(/clean/)
  await page.reload()
  await expect(title(page)).toHaveValue('登录过期前保留这句')
})

test('long Chinese article keeps its 180 source paragraphs through import, clipboard and reload', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const headline = '编辑部内测｜走过二十座城市的独立书店'
  const paragraphs: string[] = []
  for (let i = 1; i <= 20; i++) {
    paragraphs.push('第' + i + '章 城市街头的书店')
    for (let j = 1; j <= 8; j++)
      paragraphs.push(
        '我们在这条街上走了' +
          (i + j) +
          '分钟，才看到藏在一家面包店旁边的旧书摊。读者挑完了想看的书，又坐在矮墙上读了好几页。小摊旁的信箱里塞满了刚刚收到的明信片。',
      )
  }
  const source = paragraphs.join('\n')
  const remote: string[] = []
  const origin = new URL(page.url()).origin
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== origin) remote.push(r.url())
  })
  await click(page, '导入')
  await page.getByLabel('粘贴文稿', { exact: true }).fill(headline + '\n' + source)
  await expect(modal(page).locator('.rendered h2')).toHaveCount(20)
  await click(page, '排版并新建')
  await expect(title(page)).toHaveValue(headline)
  await click(page, '复制到公众号')
  await expect(page.getByRole('status')).toContainText('已复制')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(source)
  await page.reload()
  await expect(title(page)).toHaveValue(headline)
  const restored = await body(page).evaluate((el) =>
    [...el.children]
      .map((row) => {
        const clone = row.cloneNode(true) as Element
        clone.querySelectorAll('[aria-hidden=true]').forEach((c) => c.remove())
        return clone.textContent
      })
      .join('\n'),
  )
  expect(restored).toBe(source)
  expect(remote).toEqual([])
})
