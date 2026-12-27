import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()
const click = (page: Page, name: string) => btn(page, name).click()
const modal = (page: Page) => page.getByRole('dialog').last()
const content = (page: Page) => page.locator('.tiptap')
const errors = new Map<Page, string[]>()
test.beforeEach(async ({ page: p }) => {
  await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  errors.set(p, [])
  p.on('pageerror', (e) => errors.get(p)?.push(e.message))
  await p.goto('/')
  await click(p, '设置与帮助')
  await click(p, '新建示例稿')
  await expect(p.getByLabel('文章标题', { exact: true })).toHaveValue('去山野，找回生活的松弛感')
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
  errors.delete(page)
})
const pack = async (p: Page) => {
  await click(p, '导出')
  const download = p.waitForEvent('download')
  await click(p, '发稿包 ZIP')
  return unzipSync(readFileSync(await (await download).path()))
}
const waitSave = async (p: Page) => await expect(p.locator('.save-status')).toHaveClass(/clean/)
const loadPhotos = async (p: Page) => {
  await click(p, '图片')
  await click(p, '拼图与横滑图集')
  await modal(p).locator('input[type="file"]').setInputFiles(['public/art/sea.jpg', 'public/art/ink.jpg'])
  await expect(p.locator('.photo-row')).toHaveCount(2)
}
test('editable swipe gallery, actual scroll, static clipboard, ZIP sources, reload and undo', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await loadPhotos(p)
  await p.getByLabel('第 1 张图注').fill('海边与蓝天')
  await p.getByLabel('第 2 张图注').fill('这里是江南 <春>')
  await click(p, '上移第 2 张')
  await expect(p.getByLabel('第 1 张图注')).toHaveValue('这里是江南 <春>')
  await click(p, '左右滑动')
  await p.getByLabel('组图裁切比例').selectOption('1:1')
  await click(p, '调整第 1 张取景')
  await p.getByLabel('水平取景数值').fill('13')
  await click(p, '插入组图')
  const group = content(p).locator('.photo-set-node')
  await expect(group.locator('img')).toHaveCount(2)
  await expect(group.locator('img').first()).toHaveCSS('object-position', '13% 50%')
  await waitSave(p)
  await p.reload()
  await expect(group).toContainText('这里是江南 <春>')
  await click(p, '预览')
  await click(p, '320 px')
  const deck = modal(p).getByLabel('左右滑动查看组图')
  const widths = await deck.evaluate((el) => {
    el.scrollLeft = el.scrollWidth
    return [el.clientWidth, el.scrollWidth, el.scrollLeft]
  })
  expect(widths[1]).toBeGreaterThan(widths[0])
  expect(widths[2]).toBeGreaterThan(0)
  await modal(p)
    .getByRole('checkbox', { name: /展开横滑图集/ })
    .check()
  await expect(deck).toHaveCount(0)
  await expect(modal(p).locator('img')).toHaveCount(3)
  await click(p, '复制静态版')
  await expect(p.getByRole('status')).toContainText('已复制静态版')
  const clip = await p.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const raw = await (await item.getType('text/html')).text()
    const doc = new DOMParser().parseFromString(raw, 'text/html')
    return {
      count: doc.querySelectorAll('img').length,
      text: doc.body.textContent,
      leaked: /scroll-snap|data-pc-|ProseMirror|编辑组图/.test(raw),
    }
  })
  expect(clip.count).toBe(3)
  expect(clip.text).toContain('这里是江南 <春>')
  expect(clip.leaked).toBe(false)
  const files = await pack(p)
  expect(strFromU8(files['article.html'])).toContain('overflow-x:auto')
  expect(strFromU8(files['article-static.html'])).not.toContain('scroll-snap')
  expect(strFromU8(files['article-flat.html'])).toContain('collages/01.jpg')
  expect(strFromU8(files['article-flat.html'])).not.toContain('scroll-snap')
  expect(files['collages/01.jpg'].slice(0, 2)).toEqual(new Uint8Array([255, 216]))
  expect(strFromU8(files['article.txt'])).toContain('这里是江南 <春>\n海边与蓝天')
  expect(Object.keys(files).filter((s) => s.startsWith('images/'))).toHaveLength(3)
  await click(p, '导入')
  await click(p, '导入文件')
  await modal(p)
    .locator('input[type=file]')
    .setInputFiles({
      name: '组图备份.json',
      mimeType: 'application/json',
      buffer: Buffer.from(files['article.papercrane.json']),
    })
  await click(p, '仅导入')
  await expect(modal(p)).toHaveCount(0)
  await group.getByRole('button', { name: '编辑组图' }).click()
  await expect(p.getByLabel('组图裁切比例')).toHaveValue('1:1')
  await click(p, '拆为单图')
  await expect(group).toHaveCount(0)
  await expect(content(p).locator('img')).toHaveCount(3)
  await expect(content(p).locator('p').filter({ hasText: '海边与蓝天' })).toBeVisible()
  await click(p, '撤销')
  await expect(group.locator('img')).toHaveCount(2)
})

test('commercial gallery photos carry their credits through Markdown, HTML and backup', async ({
  page: p,
}) => {
  await click(p, '图片')
  await click(p, '拼图与横滑图集')
  const search = p.getByLabel('搜索组图素材')
  await search.fill('山谷中的黎明')
  await p.locator('.photos-catalog button').filter({ hasText: '需署名' }).first().click()
  await expect(p.locator('.photo-row')).toHaveCount(1)
  await p.getByLabel('第 1 张图注').fill('黎明的山谷')
  await search.fill('书')
  await p.getByLabel('免署名', { exact: true }).check()
  await p.locator('.photos-catalog button').first().click()
  await expect(p.locator('.photo-row')).toHaveCount(2)
  await click(p, '双列拼图')
  const merged = p.waitForEvent('download')
  await click(p, '下载拼图')
  const packed = unzipSync(readFileSync(await (await merged).path()))
  expect(packed['image.jpg'].byteLength).toBeGreaterThan(1300)
  expect(strFromU8(packed['credits.txt'])).toContain('优麒麟')
  await click(p, '插入组图')
  await expect(content(p).locator('.photo-set-node')).toHaveCount(1)
  await click(p, '导出')
  const download = p.waitForEvent('download')
  await click(p, 'Markdown MD')
  const md = readFileSync(await (await download).path(), 'utf8')
  expect(md).toContain('黎明的山谷')
  expect(md).toContain('配图署名')
  const files = await pack(p)
  expect(strFromU8(files['article.html'])).toContain('CC BY')
  expect(strFromU8(files['credits.txt'])).toContain('优麒麟')
  expect(strFromU8(files['article-flat.html'])).toContain('CC BY')
  expect(strFromU8(files['credits.txt'])).toContain('collages/01.jpg')
  expect(strFromU8(files['article.papercrane.json'])).toContain('photoSet')
  expect(files['article-static.html']).toBeUndefined()
})

test('two edition previews synchronize and applying a profile twice leaves prose and ornament count intact', async ({
  page: p,
}) => {
  const body = content(p)
  const original = await body.innerText()
  await click(p, '样刊套版')
  await p.getByLabel('方案 B 样刊').selectOption('@edition-tower')
  await p.getByLabel(/套用固定开头/).check()
  await p.getByLabel(/套用固定结尾/).check()
  const columns = p.locator('.edition-scroll')
  await expect(columns).toHaveCount(3)
  await columns.last().evaluate((el) => {
    el.scrollTop = 555
  })
  await expect.poll(() => columns.first().evaluate((el) => el.scrollTop)).toBeGreaterThan(150)
  expect(await columns.evaluateAll((els) => els.every((el) => el.scrollWidth === el.clientWidth))).toBe(true)
  await click(p, '套用方案 B')
  await expect(body).toContainText('本 周 观 察')
  await expect(body).toContainText('本期完')
  const first = await body.innerText()
  expect(first.match(/WEEKLY/g)).toHaveLength(2)
  await waitSave(p)
  await p.reload()
  await click(p, '样刊套版')
  await p.getByLabel('方案 B 样刊').selectOption('@edition-tower')
  await p.getByLabel(/套用固定开头/).check()
  await p.getByLabel(/套用固定结尾/).check()
  await click(p, '套用方案 B')
  await expect(modal(p)).toHaveCount(0)
  expect(await body.innerText()).toBe(first)
  expect(await body.locator('img').count()).toBe(1)
  expect(first).toContain('在山里，时间有了别的刻度')
  expect(original).not.toContain('WEEKLY')
  await click(p, '样刊套版')
  await p.getByLabel('去掉旧固定头尾').check()
  await expect(columns.first()).toContainText('WEEKLY')
  await expect(columns.nth(1)).not.toContainText('WEEKLY')
  await click(p, '套用方案 A')
  await expect(modal(p)).toHaveCount(0)
  await expect(body).not.toContainText('WEEKLY')
  await expect(body).toContainText('在山里，时间有了别的刻度')
  await click(p, '撤销')
  await expect(body).toContainText('WEEKLY')
})

test('author an edition without private text, reinstall it elsewhere and use for imports and batches', async ({
  page: p,
  browser,
  baseURL,
}) => {
  await click(p, '从本文提取')
  await p.getByPlaceholder(/每周三/).fill('山野样刊')
  await p.getByLabel('固定结尾', { exact: true }).selectOption('1')
  await p.getByLabel('正文取样').selectOption({ index: 1 })
  await modal(p).getByRole('switch', { name: '同时导出可分享的素材包' }).click()
  const go = p.waitForEvent('download')
  await click(p, '保存并下载')
  const data = readFileSync(await (await go).path())
  const raw = data.toString()
  const tpl = JSON.parse(raw).templates[0]
  expect(tpl.sample).toBeUndefined()
  expect(tpl.edition.footer).toHaveLength(1)
  expect(tpl.edition.styles).toHaveProperty('heading')
  expect(raw).not.toMatch(/去山野，找回生活的松弛感|开往山里的第一班车|纸鹤编辑部.*松弛感/)
  const second = await browser.newPage({ baseURL, viewport: { width: 1350, height: 860 } })
  try {
    await second.goto('/')
    await click(second, '素材包')
    await modal(second)
      .locator('input[type=file]')
      .setInputFiles({ name: '周报.pcpack.json', mimeType: 'application/json', buffer: data })
    await click(second, '确认安装')
    await click(second, '回到模板中心')
    await click(second, '套用山野样刊')
    await expect(second.getByLabel('方案 A 样刊').locator('option:checked')).toHaveText('山野样刊')
    await second.keyboard.press('Escape')
    await click(second, '导入')
    await second
      .getByLabel('粘贴文稿', { exact: true })
      .fill('新的文章\n一、今天的消息\n我们明天在操场见面。\n二、接下来的活动\n周末将有新的活动。')
    await click(second, '全部模板')
    await click(second, '选择山野样刊')
    await expect(modal(second)).toContainText('按样刊套用')
    await expect(modal(second).locator('.rendered')).toContainText('END')
    await click(second, '排版并新建')
    await expect(content(second)).toContainText('明天在操场见面')
    await expect(content(second)).not.toContainText('开往山里的第一班车')
    await click(second, '导入')
    await modal(second)
      .locator('input[type=file]')
      .setInputFiles(
        ['下周', '后天'].map((n) => ({
          name: n + '.md',
          mimeType: 'text/markdown',
          buffer: Buffer.from('# 简报' + n + '\n\n## 通知\n\n课程安排。'),
        })),
      )
    await click(second, '统一版式')
    await second.getByLabel('批量选择版式').selectOption({ label: '山野样刊' })
    await expect(modal(second).locator('.rendered')).toContainText('END')
    await click(second, '新建 2 篇')
    await expect(modal(second)).toContainText('简报后天')
  } finally {
    await second.close()
  }
})

test('proof panel locates the exact date, shows selective changes, persists the dictionary and undoes in one step', async ({
  page: p,
}) => {
  await click(p, '新建文章')
  const title = p.getByLabel('文章标题', { exact: true })
  await title.fill('周末徒步,准备好了吗?')
  const body = content(p)
  await body.click()
  await p.keyboard.insertText('我们在2026年12月26日（周五）出发 。带上ＡＩ相机，参观全网第一的数字展馆。')
  await p.keyboard.press('Enter')
  await p.keyboard.insertText('测试纸鹤编辑器，保留链接 https://example.com/abc?id=1')
  await click(p, '文字校对')
  await p.locator('.proof-tabs button').nth(1).click()
  await expect(modal(p)).toContainText('公历对应周六')
  await p.getByRole('button', { name: /定位.*日期与星期/ }).click()
  await expect.poll(() => p.evaluate(() => getSelection()?.toString())).toBe('2026年12月26日（周五）')
  await click(p, '文字校对')
  await p.locator('.proof-tabs button').last().click()
  await p.getByLabel('个人词表内容').fill('纸鹤编辑器 => 纸鹤排版\n数字展馆')
  await click(p, '保存词表')
  await expect(modal(p)).toContainText('本稿命中 2 处')
  await p.locator('.proof-tabs button').first().click()
  await expect(p.locator('.proof-issue.checked')).toHaveCount(1)
  await p.getByLabel('全选当前').check()
  await p.locator('.proof-dialog .primary').click()
  await expect(title).toHaveValue('周末徒步，准备好了吗？')
  await expect(body).toContainText('出发。带上AI相机')
  await expect(body).toContainText('纸鹤排版')
  await expect(body).toContainText('https://example.com/abc?id=1')
  await click(p, '撤销')
  await expect(body).toContainText('出发 。带上ＡＩ相机')
  await expect(body).toContainText('纸鹤编辑器')
  await expect(title).toHaveValue('周末徒步,准备好了吗?')
  await waitSave(p)
  await p.reload()
  await click(p, '文字校对')
  await p.locator('.proof-tabs button').last().click()
  await expect(p.getByLabel('个人词表内容')).toHaveValue('纸鹤编辑器 => 纸鹤排版\n数字展馆')
})
test('narrow layouts keep gallery buttons, comparison, sample extraction and proofreading within reach', async ({
  page: p,
}) => {
  const fits = async () => {
    await expect(modal(p)).toBeVisible()
    for (const width of [320, 390, 768, 912, 1280]) {
      await p.setViewportSize({ width, height: 780 })
      const over = await modal(p).evaluate((d) =>
        [
          d,
          ...d.querySelectorAll<HTMLElement>(
            '.dialog-body,.dialog-foot,.edition-column,.photos-tools,.photo-row,.capture-panel,.proof-tabs',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
      )
      expect(over, 'width ' + width).toEqual([])
    }
  }
  await click(p, '样刊套版')
  await fits()
  await p.setViewportSize({ width: 375, height: 780 })
  await click(p, '方案 B')
  await expect(p.locator('.edition-column.shown')).toContainText('方案 B')
  await click(p, '从本文提取样刊')
  await fits()
  await p.keyboard.press('Escape')
  await loadPhotos(p)
  await fits()
  await p.setViewportSize({ width: 375, height: 780 })
  await click(p, '看预览')
  await expect(p.locator('.photos-device')).toBeVisible()
  await click(p, '继续编辑')
  await p.keyboard.press('Escape')
  await click(p, '文字校对')
  await fits()
})

test('layered covers survive reload, generate four real images and open in an independent browser', async ({
  page: p,
  browser,
  baseURL,
}) => {
  await click(p, '布局')
  await click(p, '自由设计封面')
  await click(p, '纸本杂志')
  await expect(modal(p).locator('.layer-list>button')).toHaveCount(4)
  await p.getByLabel('封面设计名称').fill('山路杂志封面')
  await p.getByLabel('封面文字', { exact: true }).fill('设计稿专属标题')
  await click(p, '多尺寸预览')
  await expect(modal(p).locator('.size-grid canvas')).toHaveCount(4)
  const pending = p.waitForEvent('download')
  await click(p, '导出套图')
  const files = unzipSync(readFileSync(await (await pending).path()))
  const pictures = Object.entries(files)
    .filter(([key]) => key.endsWith('.jpg'))
    .map(([, value]) => Buffer.from(value).toString('base64'))
  expect(pictures.length).toBe(4)
  const sizes = await p.evaluate(
    async (jpgs) =>
      Promise.all(
        jpgs.map(async (b64) => {
          const img = new Image()
          img.src = 'data:image/jpeg;base64,' + b64
          await img.decode()
          return [img.naturalWidth, img.naturalHeight]
        }),
      ),
    pictures,
  )
  expect(sizes).toEqual([
    [1175, 500],
    [1175, 1175],
    [1175, 660],
    [1175, 1567],
  ])
  const design = Buffer.from(files['design.pccover.json'])
  expect(JSON.parse(design.toString()).name).toBe('山路杂志封面')
  await click(p, '设为封面')
  await expect(modal(p)).toHaveCount(0)
  await waitSave(p)
  await p.reload()
  await click(p, '布局')
  await click(p, '自由设计封面')
  await expect(p.getByLabel('封面设计名称')).toHaveValue('山路杂志封面')
  await expect(p.getByLabel('封面文字', { exact: true })).toHaveValue('设计稿专属标题')
  await click(p, '原图取景')
  await expect(modal(p).locator('.layer-list>button')).toHaveCount(0)
  await click(p, '撤销封面操作')
  await expect(modal(p).locator('.layer-list>button')).toHaveCount(4)
  const other = await browser.newPage({ baseURL, viewport: { width: 1260, height: 840 } })
  try {
    await other.goto('/')
    await click(other, '布局')
    await click(other, '自由设计封面')
    await other
      .getByLabel('导入封面工程')
      .setInputFiles({ buffer: design, name: 'design.pccover.json', mimeType: 'application/json' })
    await expect(other.getByLabel('封面文字', { exact: true })).toHaveValue('设计稿专属标题')
    await expect(modal(other).locator('.layer-list>button')).toHaveCount(4)
  } finally {
    await other.close()
  }
})
test('matched cover has a visible license, local title/digest previews and credits even when used in another draft', async ({
  page: p,
}) => {
  await click(p, '更多复制选项')
  await click(p, '封面与摘要')
  const copy = await content(p).innerText()
  await p.locator('.cover-suggestions button').filter({ hasText: '需署名' }).first().click()
  await expect(modal(p)).toContainText('此封面需署名')
  await p.locator('.dispatch-choices.titles button').first().click()
  await p.locator('.dispatch-choices.digests button').first().click()
  const title = await p.getByLabel('发稿标题').inputValue()
  await expect(p.locator('.msg-feed b')).toHaveText(title)
  await expect(p.locator('.msg-bubble b')).toHaveText(title)
  await click(p, '保存发稿信息')
  await expect(modal(p)).toHaveCount(0)
  expect(await content(p).innerText()).toBe(copy)
  await click(p, '预览')
  await click(p, '消息卡片')
  await expect(p.locator('.msg-feed b')).toHaveText(title)
  await expect(p.locator('.msg-feed p')).toContainText('本期看点')
  await p.keyboard.press('Escape')
  await click(p, '布局')
  await click(p, '自由设计封面')
  await p.locator('.bg-list img').first().click()
  const imgPending = p.waitForEvent('download')
  await click(p, '下载封面')
  const imageFiles = unzipSync(readFileSync(await (await imgPending).path()))
  expect(imageFiles['image.jpg'].length).toBeGreaterThan(1300)
  expect(strFromU8(imageFiles['credits.txt'])).toMatch(/CC-BY-(?:SA-)?[34]\.0/)
  expect(strFromU8(imageFiles['credits.txt'])).toContain('https://creativecommons.org/licenses/by')
  await expect(modal(p)).toContainText('需要署名')
  await click(p, '插入正文')
  await expect(content(p).locator('img')).toHaveCount(2)
  await click(p, '新建文章')
  await click(p, '图片')
  await p.locator('.image-grid .image-tile').first().locator('img').click()
  await expect(content(p).locator('img')).toHaveCount(1)
  const files = await pack(p)
  expect(strFromU8(files['article.html'])).toContain('CC BY')
  expect(strFromU8(files['credits.txt'])).toContain('许可')
})

test('preview edits a precise source row across split paragraphs, duplicate text, images, bands and mobile', async ({
  page: p,
}) => {
  await click(p, 'AI 排版')
  await click(p, '粘贴文稿')
  const long = '在山间的小路上，还有许多值得记录的故事，每一次经过都能看见不一样的风景。'.repeat(8)
  const duplicate = '暂别之前'
  await p
    .locator('.auto-left textarea')
    .first()
    .fill(
      [
        '森林里的来信',
        '我们每年都会去山里徒步。',
        duplicate,
        long,
        duplicate,
        '天色已晚，这条山路还有很多我们不知道的故事。',
      ].join('\n'),
    )
  await expect(p.locator('.auto-preview h1')).toContainText('森林里的来信')
  await click(p, '全部模板')
  await click(p, '选择在路上 · 旅行志')
  await p.getByRole('switch', { name: '带入样刊头尾' }).click()
  await p.getByRole('switch', { name: '匹配题图' }).click()
  await expect(p.locator('.auto-preview img').first()).toBeVisible()
  await expect(p.locator('.auto-preview')).toContainText('ON THE ROAD')
  const row = (n: number) => p.locator('.auto-preview [data-pc-row="' + n + '"]')
  expect(await row(2).count()).toBeGreaterThan(1)
  await row(2).last().click()
  await expect(p.locator('.auto-selected')).toHaveCount(await row(2).count())
  await click(p, '预览下一段')
  await expect(p.locator('.auto-selected')).toContainText(duplicate)
  const action = (name: string) =>
    p.getByRole('group', { name: '调整预览段落样式' }).getByRole('button', { name, exact: true }).click()
  const before = await row(3).evaluate((el) => el.tagName)
  await action('提示')
  await expect(
    p.getByRole('group', { name: '调整预览段落样式' }).getByRole('button', { name: '提示' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(row(1)).toHaveCount(1)
  await expect(row(1)).not.toHaveClass(/auto-selected/)
  await click(p, '恢复识别')
  await expect(p.locator('.auto-preview ' + before + '.auto-selected')).toContainText(duplicate)
  await p.setViewportSize({ width: 390, height: 844 })
  await click(p, '看效果')
  await row(3).click()
  await action('次标题')
  await expect(p.locator('.auto-preview h3.auto-selected')).toContainText(duplicate)
  expect(await p.locator('.resolve-role').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await click(p, '排版并新建')
  await expect(modal(p)).toHaveCount(0)
  await expect(content(p).locator('h3').filter({ hasText: duplicate })).toHaveCount(1)
  expect((await content(p).textContent())?.split(duplicate)).toHaveLength(3)
  await p.setViewportSize({ width: 1380, height: 900 })
  const file = await pack(p)
  expect(strFromU8(file['article.html'])).not.toMatch(/data-pc-row|auto-selected|点此调整/)
})

test('a static image export respects geometry, stays separate from editable originals and supports undo', async ({
  page: p,
}) => {
  await loadPhotos(p)
  await click(p, '双列拼图')
  await p.getByLabel('组图裁切比例').selectOption('1:1')
  const waiting = p.waitForEvent('download')
  await click(p, '下载拼图')
  const file = await waiting
  expect(file.suggestedFilename()).toMatch(/\.jpg$/)
  const raw = readFileSync(await file.path())
  const dims = await p.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/jpeg;base64,' + b64
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  }, raw.toString('base64'))
  expect(dims).toEqual([1080, 531])
  await expect(p.locator('.photo-row')).toHaveCount(2)
  await click(p, '合成为单图')
  await click(p, '合成并插入')
  await expect(modal(p)).toHaveCount(0)
  await expect(content(p).locator('img')).toHaveCount(2)
  await expect(content(p).locator('.photo-set-node')).toHaveCount(0)
  await click(p, '撤销')
  await expect(content(p).locator('img')).toHaveCount(1)
})

async function review(page: Page) {
  await click(page, '预览')
  await click(page, '送审与批注')
}
async function annotate(reader: Page, opinion: string) {
  const paper = reader.locator('#paper')
  await expect(paper).toBeVisible()
  await expect(paper.locator('img').first()).toBeVisible()
  await paper.locator('p[data-annotation]').first().click()
  await reader.getByLabel('批注意见').fill(opinion)
  await click(reader, '加入批注')
  await click(reader, '写总评')
  await reader.getByLabel('批注意见').fill('建议确认后发稿')
  await click(reader, '加入批注')
  await reader.locator('#feedback').click()
  await reader.getByLabel('署名').fill('同事 A')
  await expect(reader.locator('#notes')).toContainText(opinion)
}
test('single-file offline review round trip does not need network and keeps feedback out of publication', async ({
  page: p,
  browser,
}, testInfo) => {
  const title = '审稿 / </script> <em>文字</em> $& $1'
  await p.getByLabel('文章标题', { exact: true }).fill(title)
  await waitSave(p)
  const bodyBefore = await content(p).innerText()
  await p.setViewportSize({ width: 375, height: 812 })
  await review(p)
  expect(await modal(p).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  const pending = p.waitForEvent('download')
  await click(p, '下载离线审稿')
  const path = testInfo.outputPath('read.html')
  await (await pending).saveAs(path)
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, offline: true })
  try {
    const q = await ctx.newPage()
    const outbound: string[] = []
    q.on('request', (req) => {
      if (/^https?:/.test(req.url())) outbound.push(req.url())
    })
    await q.goto(pathToFileURL(path).toString())
    await expect(q.locator('#paper h1')).toHaveText(title)
    await expect(q.locator('#paper h1 em')).toHaveCount(0)
    expect(
      await q
        .locator('#paper img')
        .first()
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(100)
    expect(await q.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    const opinion = '请补充出发路线 <img src=x>。'
    await annotate(q, opinion)
    await expect(q.locator('#notes img')).toHaveCount(0)
    await expect(q.locator('#send')).not.toBeVisible()
    const receipt = q.waitForEvent('download')
    await click(q, '下载批注文件')
    const buffer = readFileSync(await (await receipt).path())
    const file = { name: '审稿.json', mimeType: 'application/json', buffer }
    expect(JSON.parse(buffer.toString()).notes).toHaveLength(2)
    expect(outbound).toEqual([])
    await p.getByLabel('选择批注文件').setInputFiles(file)
    await expect(modal(p).locator('.review-note')).toHaveCount(2)
    await expect(modal(p)).toContainText(opinion)
    await p.getByLabel('选择批注文件').setInputFiles(file)
    await expect(modal(p)).toContainText('这份批注已存入本机')
    await expect(modal(p).locator('.review-note')).toHaveCount(2)
    await click(p, '标为已处理')
    await expect(modal(p)).toContainText('1/2 已处理')
    await p.reload()
    await review(p)
    await p.getByRole('button', { name: /收到的批注/ }).click()
    await expect(modal(p)).toContainText('1/2 已处理')
    await click(p, '定位原段')
    await expect(modal(p)).toHaveCount(0)
    await expect(p.getByRole('status')).toContainText(opinion)
    await click(p, '回到批注')
    await expect(modal(p).locator('.review-note')).toHaveCount(2)
    await p.keyboard.press('Escape')
    await p.setViewportSize({ width: 1280, height: 900 })
    expect(await content(p).innerText()).toBe(bodyBefore)
    const bundle = await pack(p)
    expect(strFromU8(bundle['article.papercrane.json'])).not.toContain('请补充出发路线')
  } finally {
    await ctx.close()
  }
})

test('scoped links accept reviewer feedback, allow editorial archiving, then reject new visits after revocation', async ({
  page: p,
  browser,
}) => {
  test.skip(
    (await p.locator('.save-status').innerText()) === '已存到浏览器',
    'Requires a self-hosted workspace',
  )
  await review(p)
  await p.getByLabel('阅稿有效期').selectOption('1')
  await click(p, '创建阅稿链接')
  const link = await p.getByLabel('本次阅稿链接').inputValue()
  expect(link).toMatch(/\/read\.html#[a-zA-Z0-9_-]{43}$/)
  await expect(modal(p)).toContainText('仅本机')
  const q = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await q.goto(link)
    await annotate(q, '请核实首段时间。')
    await click(q, '发给编辑')
    await expect(q.locator('#notice')).toContainText('已提交给编辑')
    await click(p, '刷新反馈')
    await p.locator('.review-inbox').click()
    await expect(modal(p)).toContainText('请核实首段时间')
    await click(p, '收下批注')
    await expect(modal(p).locator('.review-note')).toHaveCount(2)
    await click(p, '发起审阅')
    await click(p, '撤销链接')
    await click(p, '确认撤销')
    await expect(p.locator('.review-link')).toHaveCount(0)
    await q.reload()
    await expect(q.locator('#message')).toContainText('阅稿链接无效')
    await expect(q.locator('#paper')).toBeHidden()
    await p.getByRole('button', { name: /收到的批注/ }).click()
    await expect(modal(p).locator('.review-note')).toHaveCount(2)
  } finally {
    await q.close()
  }
})

test('selective history restores only the checked title, previews current body, undo and saved snapshot', async ({
  page: p,
}) => {
  const title = p.getByLabel('文章标题', { exact: true })
  const original = await title.inputValue()
  await click(p, '历史')
  await click(p, '保存当前版本')
  await expect(modal(p).locator('.version-list')).toContainText('手动保存')
  await click(p, '对比当前稿')
  await expect(modal(p)).toContainText('两个版本内容相同')
  await click(p, '返回历史')
  await p.keyboard.press('Escape')
  await title.fill('保留正文改动，只找回标题')
  await content(p).locator('p').first().click()
  await p.keyboard.press('Home')
  await p.keyboard.insertText('这是较新的正文。')
  await waitSave(p)
  await click(p, '历史')
  await p.locator('.version-list button').filter({ hasText: '手动保存' }).first().click()
  await click(p, '对比当前稿')
  await expect(p.locator('.change-card')).toHaveCount(2)
  await p.getByLabel('恢复标题 1').check()
  await click(p, '预览结果')
  await expect(p.locator('.change-result')).toContainText('这是较新的正文。')
  await expect(p.locator('.change-result')).toContainText(original)
  await click(p, '恢复所选（1）')
  await expect(content(p)).toContainText('这是较新的正文。')
  await expect(title).toHaveValue(original)
  await click(p, '撤销')
  await expect(title).toHaveValue('保留正文改动，只找回标题')
  await click(p, '历史')
  await expect(p.locator('.version-list')).toContainText('恢复所选改动前')
})

const earlyFestival =
  '城南端午，和一条船再出发\n一、龙舟竞渡\n清晨，河面浮着一层薄雾。堤岸上，老街坊们正忙着把第一艘龙舟推入水中。\n二、屋檐下的粽叶香\n老街的包粽子比赛已经开始了。带着艾草叶的孩子穿梭在摊位间，端午的味道从粽叶间飘了出来。\n三、夜空里的烟火\n晚上七点，家家户户沿河边散步。烟火在天空绽放，照亮了回家的路。'
test('one-step preparation picks three different scenes, preserves original prose and reopens the editable cover', async ({
  page: p,
}) => {
  await click(p, '导入')
  await p.getByLabel('粘贴文稿', { exact: true }).fill(earlyFestival)
  await p.getByRole('switch', { name: '一键备稿' }).click()
  await expect(modal(p).locator('.auto-daily-hint')).toContainText('端午节')
  const pictures = p.locator('.auto-preview img')
  await expect(pictures).toHaveCount(3)
  expect(await pictures.evaluateAll((list) => list.map((el) => el.getAttribute('alt')))).toEqual([
    '鼓声里的龙舟',
    '粽叶飘香',
    '城市上空的烟火',
  ])
  const cover = p.getByAltText('发稿封面预览')
  await expect(cover).toBeVisible()
  const originalCover = await cover.getAttribute('src')
  const digest = p.locator('.brief-card p')
  const first = await digest.innerText()
  await click(p, '换封面')
  await expect(p.locator('.brief-card small').first()).toContainText('鼓声里的龙舟')
  await expect(cover).toHaveAttribute('src', /^data:image\/jpeg/)
  const bare = await cover.getAttribute('src')
  await click(p, '叠加标题')
  await expect(btn(p, '用净图')).toBeVisible()
  const wanted = await cover.getAttribute('src')
  expect(wanted !== bare).toBe(true)
  expect(wanted !== originalCover).toBeTruthy()
  await click(p, '换摘要')
  await expect(digest).toBeVisible()
  expect(await digest.innerText()).not.toEqual(first)
  const chosen = await digest.textContent()
  await click(p, '排版并新建')
  await expect(content(p).locator('img[src]')).toHaveCount(3)
  for (const line of earlyFestival.split('\n').slice(1)) await expect(content(p)).toContainText(line)
  await waitSave(p)
  await p.reload()
  await click(p, '布局')
  await click(p, '自由设计封面')
  await expect(p.getByLabel('封面设计名称')).toHaveValue(earlyFestival.split('\n')[0])
  const canvas = p.locator('.cover-stage canvas')
  const before = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  await click(p, '裁切参考线')
  await expect(p.locator('.cover-guide')).toBeVisible()
  expect(await canvas.evaluate((el, s) => (el as HTMLCanvasElement).toDataURL() === s, before)).toBe(true)
  await expect(modal(p).locator('.layer-list>button')).toHaveCount(2)
  await p.keyboard.press('Escape')
  await click(p, 'AI 排版')
  await p.getByRole('switch', { name: '一键备稿' }).click()
  await expect(p.locator('.brief-card')).toContainText('保留原封面')
  await expect(cover).toBeVisible()
  expect((await cover.getAttribute('src')) === wanted).toBe(true)
  expect(await digest.textContent()).toEqual(chosen)
  await p.keyboard.press('Escape')
  const files = await pack(p)
  expect(strFromU8(files['digest.txt'])).toBe(chosen)
  expect(strFromU8(files['credits.txt'])).toMatch(/鼓声里的龙舟/)
  expect(strFromU8(files['article.html'])).not.toMatch(/一键备稿|data-pc-row/)
})
test('one-step preparation discards a stale cover, uses title-only fallback, and preserves the import-only choice', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 })
  await click(p, '导入')
  const input = p.getByLabel('粘贴文稿', { exact: true })
  await input.fill(earlyFestival)
  await p.getByRole('switch', { name: '一键备稿' }).click()
  await input.fill('茕茕孑立的乙庚规约\n本期仅调整第七个子条款。')
  await expect(p.locator('.brief-card')).toContainText('纯文字封面')
  await expect(p.locator('.brief-card')).not.toContainText('端午')
  expect(await modal(p).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await click(p, '仅导入')
  await expect(p.getByLabel('文章标题', { exact: true })).toHaveValue('茕茕孑立的乙庚规约')
  await expect(content(p).locator('img[src]')).toHaveCount(0)
  await p.setViewportSize({ width: 1280, height: 900 })
  const files = await pack(p)
  expect(files['digest.txt']).toBeUndefined()
  expect(Object.keys(files).some((s) => s.startsWith('cover.'))).toBe(false)
})
test('batch preparation previews independent covers and makes them visible in saved draft packages', async ({
  page: p,
}) => {
  await click(p, '导入')
  const files = [
    earlyFestival,
    '社区简报·咖啡篇\n咖啡与拉花\n一起学习如何选择咖啡豆、制作一杯手冲咖啡。',
  ].map((s, i) => ({ name: '稿件' + i + '.txt', mimeType: 'text/plain', buffer: Buffer.from(s) }))
  await modal(p).locator('input[type=file]').setInputFiles(files)
  await p.getByLabel('补封面与摘要').check()
  await expect(p.locator('.brief-card')).toContainText('粽叶飘香')
  await p.getByLabel('逐篇配图').check()
  await modal(p).getByText('社区简报·咖啡篇', { exact: true }).first().click()
  await expect(p.locator('.brief-card')).toContainText(/咖啡/)
  await click(p, '仅导入')
  await expect(p.locator('.brief-card')).toHaveCount(0)
  await click(p, '逐篇推荐')
  await click(p, '新建 2 篇')
  await modal(p).getByPlaceholder('搜索文章标题、作者和摘要').fill('社区简报·咖啡篇')
  await modal(p).locator('.draft-row').first().getByText('社区简报·咖啡篇', { exact: true }).click()
  await expect(p.getByLabel('文章标题', { exact: true })).toHaveValue('社区简报·咖啡篇')
  const data = await pack(p)
  expect(strFromU8(data['digest.txt'])).toContain('咖啡')
  expect(Object.keys(data).some((name) => name.startsWith('cover.'))).toBe(true)
})

test('the three no-login trials preview without saving, keep manual pastes and retain form fields', async ({
  page: p,
}) => {
  const title = p.getByLabel('文章标题', { exact: true })
  const original = await title.inputValue()
  await click(p, '导入')
  await expect(p.locator('.quick-trials button')).toHaveCount(3)
  await click(p, '试排城南端午')
  await expect(p.locator('.auto-brief')).toContainText('新增 3 张正文图')
  await expect(p.locator('.brief-card')).toContainText('鼓声里的龙舟')
  await click(p, '清空样稿，换成我的文章')
  await click(p, '试排实验室开放日')
  await expect(p.locator('.brief-card')).toContainText('机器人实验台')
  await click(p, '清空样稿，换成我的文章')
  await click(p, '试排旧书交换会')
  await expect(p.locator('.auto-preview')).toContainText('{{活动日期}}')
  await p.getByLabel('粘贴文稿', { exact: true }).fill('我的稿件\n手写的第一行。')
  await expect(p.locator('.auto-preview')).toContainText('手写的第一行。')
  await expect(btn(p, '清空样稿，换成我的文章')).toHaveCount(0)
  await p.keyboard.press('Escape')
  await expect(title).toHaveValue(original)
})

test('swap one automatic picture, respect original rights, skip a second slot and export just the chosen files', async ({
  page: p,
}) => {
  await click(p, '导入')
  await click(p, '试排城南端午')
  const cards = p.locator('.auto-preview img[data-auto-pick]')
  await expect(cards).toHaveCount(3)
  const selected = cards.first()
  await selected.focus()
  await selected.press('Enter')
  const panel = p.locator('.auto-pick-details')
  await expect(panel).toContainText('龙舟竞渡')
  const search = p.getByLabel('搜索备稿替换图')
  await search.fill('水乡')
  await click(p, '换成「雨后走过老街」')
  await expect(selected).toHaveAttribute('alt', '雨后走过老街')
  await expect(panel).toContainText('免署名')
  await click(p, '还原推荐')
  await expect(selected).toHaveAttribute('alt', '鼓声里的龙舟')
  await p.getByLabel('替换配图类型').selectOption('photo')
  await expect(btn(p, '换成「雨后走过老街」')).toHaveCount(0)
  await p.getByLabel('替换配图类型').selectOption('art')
  await click(p, '换成「雨后走过老街」')
  await expect(selected).toHaveAttribute('alt', '雨后走过老街')
  await cards.nth(1).click()
  await search.fill('水乡')
  await expect(btn(p, '换成「雨后走过老街」')).toHaveCount(0)
  await click(p, '跳过这张')
  await expect(cards).toHaveCount(2)
  await click(p, '恢复配图')
  await expect(cards).toHaveCount(3)
  await click(p, '跳过这张')
  await expect(cards).toHaveCount(2)
  await click(p, '排版并新建')
  await expect(content(p).locator('img[src]')).toHaveCount(2)
  await waitSave(p)
  const zip = await pack(p)
  const html = strFromU8(zip['article.html'])
  expect(html).not.toMatch(/data-auto-pick|调整配图|粽叶飘香/)
  expect(strFromU8(zip['credits.txt'])).toContain('雨后走过老街')
  expect(Object.keys(zip).filter((s) => s.startsWith('images/')).length).toBe(2)
})
test('mobile inline replacement returns to the editor controls and expires on re-import and license changes', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await click(p, '导入')
  await click(p, '试排城南端午')
  if (await btn(p, '看效果').isVisible()) await click(p, '看效果')
  const cards = p.locator('.auto-preview img[data-auto-pick]')
  await expect(cards).toHaveCount(3)
  await cards.first().click()
  const q = p.getByLabel('搜索备稿替换图')
  await expect(q).toBeVisible()
  await q.fill('水乡')
  await click(p, '换成「雨后走过老街」')
  await expect(cards.first()).toHaveAttribute('alt', '雨后走过老街')
  await click(p, '看效果')
  await expect(cards.first()).toBeVisible()
  await click(p, '返回设置')
  await p.locator('.auto-photo-note input[type=checkbox]').check()
  await expect(modal(p).locator('.auto-brief')).toContainText('只自动选 CC0')
  await expect(p.locator('.auto-photo-row img[alt="雨后走过老街"]')).toHaveCount(0)
  await p.locator('.auto-photo-note input[type=checkbox]').uncheck()
  await click(p, '清空样稿，换成我的文章')
  await click(p, '试排实验室开放日')
  await expect(p.locator('.brief-card')).toContainText('机器人')
  await expect(q).toHaveCount(0)
  await expect(p.locator('.auto-photo-row img[alt="雨后走过老街"]')).toHaveCount(0)
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
})
