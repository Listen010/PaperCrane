import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { themes } from '../src/content/themes'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const click = (p: Page, name: string) => button(p, name).click()
const inStyles = (p: Page, name: string) =>
  p.locator('.library').getByRole('button', { name, exact: true }).click()
const row = (p: Page, i: number) => p.locator('.tiptap > [data-position="' + i + '"]')
const control = (p: Page, name: string) => p.getByLabel(name, { exact: true })
const errors = new Map<Page, string[]>()
test.beforeEach(async ({ page: p }) => {
  errors.set(p, [])
  p.on('pageerror', (e) => errors.get(p)?.push(e.message))
  await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  await p.goto('/')
  await click(p, '设置与帮助')
  await click(p, '新建示例稿')
  await expect(control(p, '文章标题')).toHaveValue('去山野，找回生活的松弛感')
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
  errors.delete(page)
})

test('decoration defaults restore saved templates and installed packs created before suite fields existed', async ({
  page: p,
}) => {
  await p.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('papercrane-workspace')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const transaction = db.transaction('resources', 'readwrite')
          const old = {
            id: 'legacy',
            name: '旧刊样式',
            settings: { theme: 'ink', accent: '#203040' },
            cover: '/art/ink.jpg',
          }
          const fromPack = { ...old, id: 'old-0', name: '往期素材', settings: { theme: 'tower' } }
          const pack = {
            id: 'old',
            templates: [fromPack],
            images: [],
            blocks: [],
            name: '往期刊物',
            version: 2,
            author: '纸鹤',
            license: 'Apache-2.0',
            format: 'papercrane-pack',
          }
          transaction
            .objectStore('resources')
            .put(
              { saved: [old], packs: [{ current: pack, previous: { ...pack, version: 1 } }] },
              'library-v1',
            )
          transaction.oncomplete = () => {
            db.close()
            resolve()
          }
          transaction.onabort = () => reject(transaction.error)
        }
      }),
  )
  await p.reload()
  await click(p, '套用旧刊样式')
  await expect(control(p, '主标题卡片')).toHaveValue('seal')
  await expect(row(p, 0)).toHaveCSS('border-left-style', 'double')
  await expect(control(p, '正文处理')).toHaveValue('smart')
  await expect(row(p, 1)).toHaveCSS('border-left-width', '0px')
  await expect(row(p, 2)).toHaveCSS('color', 'rgb(32, 48, 64)')
  await click(p, '套用往期素材')
  await expect(control(p, '主标题卡片')).toHaveValue('band')
  await expect(row(p, 0)).toHaveCSS('border-left-style', 'solid')
  await expect(row(p, 0)).toHaveCSS('padding-top', '0px')
})

test('decoration cards join a real multi-paragraph selection and survive undo and reload', async ({
  page: p,
}) => {
  const first = row(p, 3),
    last = row(p, 4)
  const original = await first.textContent()
  await click(p, '样式')
  await inStyles(p, '正文')
  await first.click()
  await first.evaluate((el) => {
    const next = el.nextElementSibling!
    getSelection()!.setBaseAndExtent(el, 0, next, next.childNodes.length)
    document.dispatchEvent(new Event('selectionchange'))
  })
  await expect.poll(() => p.evaluate(() => getSelection()?.toString())).toContain('小蜥蜴')
  await inStyles(p, '虚线便笺')
  await expect(first).toHaveCSS('border-left-style', 'dashed')
  await expect(last).toHaveCSS('border-left-style', 'dashed')
  await expect(first).toHaveCSS('border-bottom-width', '0px')
  await expect(last).toHaveCSS('border-top-width', '0px')
  await expect(first).toHaveCSS('margin-bottom', '0px')
  await expect(row(p, 1)).toHaveCSS('border-left-style', 'none')
  await expect(first.locator('strong')).toHaveText('别急着赶路，沿途也有风景。')
  await row(p, 2).click()
  await inStyles(p, '标题')
  await inStyles(p, '双线印笺')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'double')
  await inStyles(p, '主标题')
  await inStyles(p, '实色通栏')
  await expect(p.locator('.title-card')).toHaveCSS('background-color', 'rgb(23, 131, 104)')
  await row(p, 0).click()
  await inStyles(p, '相框')
  await expect(button(p, '选中图片')).toHaveAttribute('aria-pressed', 'true')
  await inStyles(p, '电影宽幕')
  await expect(row(p, 0)).toHaveCSS('background-color', 'rgb(37, 41, 51)')
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(first).toHaveCSS('border-left-style', 'dashed')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'double')
  await expect(row(p, 0)).toHaveCSS('padding-top', '16px')
  await expect(control(p, '主标题卡片')).toHaveValue('band')
  await control(p, '保留局部装饰').check()
  await click(p, '套用商务简报')
  await expect(first).toHaveCSS('border-left-style', 'dashed')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'double')
  await expect(row(p, 0)).toHaveCSS('padding-top', '16px')
  await control(p, '保留局部装饰').uncheck()
  await click(p, '套用海盐蓝调')
  await expect(row(p, 0)).toHaveCSS('padding-top', '9px')
  await expect(first).toHaveCSS('border-left-style', 'none')
  await expect(row(p, 2)).toHaveCSS('border-left-width', '4px')
  await click(p, '撤销')
  await expect(row(p, 0)).toHaveCSS('padding-top', '16px')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'double')
  await expect(last).toHaveCSS('border-left-style', 'dashed')
  expect(await first.textContent()).toBe(original)
})

test('decoration cards and dividers remain inline in 320px preview, HTML and rich clipboard', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await control(p, '正文处理').selectOption('all')
  await control(p, '正文卡片').selectOption('letter')
  await control(p, '主标题卡片').selectOption('ticket')
  await control(p, '章节标题卡片').selectOption('poster')
  await control(p, '图片相框').selectOption('stamp')
  await expect(p.locator('.tiptap [data-transition=above]')).toHaveCount(2)
  await expect(p.locator('.tiptap [data-transition=below]')).toHaveCount(3)
  await expect(row(p, 10).locator('[data-transition=above]')).toHaveCount(0)
  const old = await row(p, 9).innerHTML()
  await control(p, '分割线样式').selectOption('beads')
  await expect.poll(() => row(p, 9).innerHTML()).not.toEqual(old)
  await click(p, '预览')
  await click(p, '320 px')
  const preview = p.getByRole('dialog').last().locator('.rendered').first()
  await expect(preview.locator('h1')).toHaveCSS('border-top-style', 'dashed')
  await expect(preview.locator('h2').first()).toHaveCSS('border-right-width', '5px')
  await expect(preview.locator('img').first()).toHaveCSS('border-left-style', 'dashed')
  await expect(preview.getByText(/周六早上七点/).first()).toHaveCSS('border-left-style', 'double')
  expect(await preview.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  await p.keyboard.press('Escape')
  await click(p, '更多复制选项')
  await click(p, '带标题和署名复制')
  await expect(p.getByRole('status')).toContainText('复制')
  const payload = await p.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const html = await (await item.getType('text/html')).text()
    const plain = await (await item.getType('text/plain')).text()
    const doc = new DOMParser().parseFromString(html, 'text/html')
    return {
      plain,
      title: doc.querySelector('h1')?.style.borderTopStyle,
      frame: doc.querySelector('img')?.style.borderLeftStyle,
      body: doc.querySelector('h2 + span + p')?.getAttribute('style'),
      ui: /data-transition|data-position|ProseMirror|data-rule/.test(html),
    }
  })
  expect(payload.title).toBe('dashed')
  expect(payload.frame).toBe('dashed')
  expect(payload.ui).toBe(false)
  expect(payload.plain).toContain('去山野，找回生活的松弛感')
  expect(payload.plain).toContain('沿着风，走一条小路\n下车的地方没有路牌。')
  expect(payload.body).toContain('double')
  await click(p, '导出')
  const download = p.waitForEvent('download')
  await click(p, '网页 HTML')
  const html = readFileSync(await (await download).path(), 'utf8')
  expect(html).toContain('4px double')
  expect(html).toContain('2px dashed')
  expect(html).not.toMatch(/data-transition|data-position|ProseMirror/)
})

test('decoration controls can switch auto separators off and insert a standalone rule or card', async ({
  page: p,
}) => {
  await control(p, '自动分隔').selectOption('none')
  await expect(p.locator('.title-transition,.tiptap [data-transition]')).toHaveCount(0)
  await control(p, '正文卡片').selectOption('none')
  await expect(row(p, 1)).toHaveCSS('border-left-width', '0px')
  await row(p, 1).click()
  await click(p, '样式')
  await inStyles(p, '正文')
  await inStyles(p, '插入新段落')
  await inStyles(p, '硬边投影')
  await expect(row(p, 2)).toHaveText('在这里输入正文')
  await expect(row(p, 2)).toHaveCSS('border-right-width', '4px')
  await expect.poll(() => p.evaluate(() => getSelection()?.toString())).toBe('在这里输入正文')
  await p.keyboard.insertText('新卡片')
  await expect(row(p, 2)).toHaveText('新卡片')
  await p.keyboard.press('Enter')
  await p.keyboard.insertText('接着写')
  await expect(row(p, 3)).toHaveText('接着写')
  await expect(row(p, 3)).toHaveCSS('border-right-width', '4px')
  await expect(row(p, 2)).toHaveCSS('border-bottom-width', '0px')
  await inStyles(p, '分割线')
  await inStyles(p, '插入随模板变化的分隔线')
  await expect(row(p, 4)).toHaveAttribute('role', 'separator')
  await control(p, '自动分隔').selectOption('chapters')
  await expect(row(p, 5).locator('[data-transition]')).toHaveCount(0)
  await expect(p.locator('.tiptap [data-transition=above]')).toHaveCount(1)
  await expect(p.locator('.tiptap [data-transition=below]')).toHaveCount(0)
  await control(p, '自动分隔').selectOption('titles')
  await expect(p.locator('.tiptap [data-transition=above]')).toHaveCount(0)
  await expect(p.locator('.tiptap [data-transition=below]')).toHaveCount(3)
})

test('decoration suites repaint existing gallery images and rules without altering their content', async ({
  page: p,
}) => {
  await click(p, '图片')
  await click(p, '拼图与横滑图集')
  await p
    .getByRole('dialog')
    .last()
    .locator('input[type=file]')
    .setInputFiles(['public/art/sea.jpg', 'public/art/ink.jpg'])
  await expect(p.locator('.photo-row')).toHaveCount(2)
  await control(p, '组图相框').selectOption('stamp')
  await click(p, '插入组图')
  const group = p.locator('.tiptap .photo-set-node')
  const images = group.locator('img')
  await expect(images).toHaveCount(2)
  await expect(images.first()).toHaveCSS('border-top-style', 'dashed')
  await click(p, '模板')
  await click(p, '套用商务简报')
  await expect(images.first()).toHaveCSS('border-left-style', 'solid')
  await expect(images.last()).toHaveCSS('padding-top', '0px')
  await click(p, '全文样式')
  await control(p, '图片相框').selectOption('film')
  await expect(images.first()).toHaveCSS('background-color', 'rgb(37, 41, 51)')
  await expect(images.last()).toHaveCSS('padding-top', '7px')
  await expect(group.getByRole('button', { name: '编辑组图' })).toHaveCount(1)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(images.last()).toHaveCSS('padding-top', '7px')
})

test('decoration suites keep each long heading and its image within the narrow reading area', async ({
  page: p,
}) => {
  const headline = '从一条小路走回夏天，沿着溪流去寻找记忆里的那间小书店'
  await control(p, '编辑宽度').selectOption('375')
  await control(p, '文章标题').fill(headline)
  const count = await p.locator('.tiptap > *').count()
  for (const t of themes) {
    await click(p, '套用' + t.name)
    await expect(control(p, '图片相框')).toHaveValue(t.settings.imageFrame)
    await expect(control(p, '主标题卡片')).toHaveValue(t.settings.titleCard)
    await expect(control(p, '章节标题卡片')).toHaveValue(t.settings.chapterCard)
    await expect(control(p, '正文卡片')).toHaveValue(t.settings.bodyCard)
    await expect(p.locator('.tiptap > *')).toHaveCount(count)
    await expect(p.locator('.article-title')).toHaveValue(headline)
    await expect
      .poll(() => p.locator('.article-title').evaluate((e) => e.scrollHeight <= e.clientHeight + 1))
      .toBe(true)
    expect(await p.locator('.paper-inner').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    await expect(row(p, 0)).toHaveAttribute('src', new URL('art/hill.jpg', p.url()).pathname)
    await expect(row(p, 2)).toContainText('沿着风，走一条小路')
  }
})
