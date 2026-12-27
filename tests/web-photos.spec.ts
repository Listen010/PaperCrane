import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { verifiedScenes } from '../src/inspiration/verifiedScenes'
import { type SavedPhoto } from '../src/inspiration/stock'
import { createHash } from 'node:crypto'
const source = verifiedScenes.find((s) => s.id === '9106978ad3')!
const key = source.provider + '-' + source.id
const full = readFileSync('public/editorial/full/' + key + '.jpg')
const proof = JSON.parse(readFileSync('public/editorial/SCENES.json', 'utf8'))[key]
const record: SavedPhoto = {
  provider: 'wpLive',
  id: proof.localSha256,
  ref: source.id,
  title: '教室',
  maker: source.maker,
  license: 'CC0',
  subject: 'class',
  medium: 'photo',
  checked: source.checked,
  width: source.width,
  height: source.height,
}
const input =
  '课堂教学与教师备课\n\n01 有趣的课堂\n\n王小草老师把课桌围成一圈，和同学们一起开始今天的公开课。内部代号 alpha9237。'
const title = (p: Page) => p.getByLabel('文章标题', { exact: true })
const modal = (p: Page) => p.getByRole('dialog').last()
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const click = (p: Page, name: string) => button(p, name).click()
const manuscript = async (p: Page) => {
  await click(p, '导入')
  await p.getByLabel('粘贴文稿', { exact: true }).fill(input)
  await click(p, '排版并新建')
  await expect(title(p)).toHaveValue(input.split('\n')[0])
}
const openLibrary = async (p: Page) => {
  await click(p, '图片')
  await click(p, '联网找图')
  await expect(modal(p).locator('.find-panel')).toBeVisible()
}
async function setup(p: Page, options: { offline?: boolean; initial?: boolean; lag?: number } = {}) {
  const queries: Record<string, unknown>[] = [],
    foreign: string[] = [],
    errors: string[] = []
  let items: SavedPhoto[] = options.initial ? [record] : []
  p.on('pageerror', (e) => errors.push(e.message))
  if (options.offline)
    await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  await p.route(/^https:\/\//, (r) => {
    foreign.push(r.request().url())
    return r.abort()
  })
  await p.route('**/api/inspiration/**', (r) => r.abort())
  await p.route(/\/api\/photos(?:\/|$)/, async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      path = url.pathname
    const stats = () => ({
      bytes: items.length * full.length,
      maxBytes: 512 * 1024 * 1024,
      count: items.length,
      maxPhotos: 1500,
    })
    if (path === '/api/photos' && req.method() === 'GET') return r.fulfill({ json: { items, ...stats() } })
    if (path === '/api/photos/search' && req.method() === 'POST') {
      const payload = req.postDataJSON()
      queries.push(payload)
      if (options.lag) await new Promise((resolve) => setTimeout(resolve, options.lag))
      const topic = payload.custom ? 'my-classroom' : 'class'
      items = [payload.custom ? { ...record, title: payload.custom.label, subject: topic } : record]
      return r.fulfill({
        json: {
          results: [{ key: topic, status: 'saved', ids: [record.id], tried: ['wpLive'], failed: [] }],
          ...stats(),
        },
      })
    }
    if (path === '/api/photos/' + record.id && req.method() === 'DELETE') {
      items = []
      return r.fulfill({ json: stats() })
    }
    if (path.endsWith('/proof.json')) return r.fulfill({ json: proof })
    if (items.length && path.includes(record.id)) return r.fulfill({ body: full, contentType: 'image/jpeg' })
    return r.abort()
  })
  await p.goto('/')
  await expect(title(p)).toBeVisible()
  return { queries, foreign, errors }
}

test('online topic selection stores a reusable asset, exports only the selected picture and never leaks the article', async ({
  page: p,
}) => {
  const audit = await setup(p)
  await manuscript(p)
  await openLibrary(p)
  const d = modal(p)
  await expect(d.locator('.scene-chosen')).toHaveText(['教室', '学习'])
  await click(p, '移除场景 学习')
  await expect(d.locator('.scene-chosen')).toHaveText(['教室'])
  await expect(d.getByLabel('按稿自动找图')).not.toBeChecked()
  expect(audit.queries).toHaveLength(0)
  await click(p, '联网查找并入库')
  await expect(d.locator('.find-result')).toContainText('新入库 1 张')
  await expect(d.locator('.stock-detail')).toContainText('WordPress 新图')
  expect(audit.queries).toEqual([{ topics: ['class'], mode: 'free', more: true }])
  await click(p, '导出离线图册')
  const download = p.waitForEvent('download')
  await click(p, '下载 1 张 ZIP')
  const files = unzipSync(readFileSync(await (await download).path()))
  expect(Object.keys(files)).toHaveLength(4)
  const jpg = Object.keys(files).find((k) => k.endsWith('.jpg'))!
  expect(createHash('sha256').update(files[jpg]).digest('hex')).toBe(record.id)
  for (const path of ['credits.txt', 'receipts.json', 'index.html']) {
    const text = strFromU8(files[path])
    expect(text).toContain(source.link)
    expect(text).not.toMatch(/王小草|alpha9237|pc:last|session|\.sqlite/)
  }
  await click(p, '插入正文')
  const photo = p.locator('.tiptap img[alt="教室"]')
  await expect(photo).toHaveCount(1)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(photo).toHaveAttribute('src', /^data:image\/jpeg/)
  await openLibrary(p)
  await click(p, '移出图库')
  await click(p, '确认移除')
  await expect(d.locator('.stored-counter').first()).toContainText('入库 0')
  await p.reload()
  await expect(photo).toHaveAttribute('src', /^data:image\/jpeg/)
  // After removal, the article still carries verifiable provenance. Export
  // must work without the API and must identify the bytes in this ZIP.
  await click(p, '导出')
  const exported = p.waitForEvent('download')
  await p.getByRole('button', { name: /发稿包 ZIP/ }).click()
  const archive = unzipSync(readFileSync(await (await exported).path()))
  const manifest = strFromU8(archive['image-sources.json'])
  const [receipt] = JSON.parse(manifest)
  expect(receipt.file).toBe('images/01.jpg')
  expect(receipt.fileSha256).toBe(createHash('sha256').update(archive[receipt.file]).digest('hex'))
  expect(receipt.sources[0]).toMatchObject({
    librarySha256: record.id,
    license: 'CC0',
    page: source.link,
    creator: record.maker,
  })
  expect(manifest).not.toMatch(/王小草|alpha9237|data:image|session|\.sqlite/)
  expect(audit.foreign).toEqual([])
  expect(audit.errors).toEqual([])
})

test('opt-in on paste sends only the concept and does not apply late results to unrelated text', async ({
  page: p,
}) => {
  const audit = await setup(p, { lag: 1100 })
  await click(p, '导入')
  const paste = p.getByLabel('粘贴文稿', { exact: true })
  await paste.fill(input)
  await p.getByRole('switch', { name: '一键备稿' }).click()
  const d = modal(p)
  await d.getByLabel('按稿自动找图').check()
  await expect.poll(() => audit.queries.length).toEqual(1)
  await d.getByLabel('按稿自动找图').uncheck()
  await paste.fill('家庭厨房收纳\n\n厨房里的新调料要分区摆放，常用的厨具放在伸手就能拿到的位置。')
  await expect(d.locator('.find-inline')).toContainText('厨房')
  await expect(d.locator('.find-inline')).not.toContainText('正在查找')
  await expect(d.locator('.rendered img[alt="教室"]')).toHaveCount(0)
  expect(audit.queries).toEqual([{ topics: ['class', 'study'], mode: 'free', more: false }])
  expect(audit.foreign).toEqual([])
  expect(audit.errors).toEqual([])
})

test('offline browsers can browse saved assets and no overrides can trigger a search', async ({
  page: p,
}) => {
  const audit = await setup(p, { offline: true, initial: true })
  await openLibraryOffline()
  async function openLibraryOffline() {
    await click(p, '图片')
    await click(p, '联网找图')
  }
  const d = modal(p)
  await expect(d.locator('.find-offline')).toContainText('离线')
  await expect(d.getByText('联网查找并入库')).toHaveCount(0)
  await expect(d.locator('.stock-detail')).toContainText('WordPress 新图')
  await click(p, '设为封面')
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  expect(audit.queries).toEqual([])
  expect(audit.foreign).toEqual([])
  expect(audit.errors).toEqual([])
})

test('custom words, local reuse and narrow mobile detail views are usable without horizontal scrolling', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 780 })
  const audit = await setup(p)
  await openLibrary(p)
  const d = modal(p)
  const overflow = () =>
    d.evaluate((root) =>
      [
        root,
        ...root.querySelectorAll(
          '.stock-top,.stock-browser,.stock-scroll,.find-panel,.stored-stats,.find-controls,.custom-scene,.stock-detail,.dialog-foot,.stock-actions',
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => el.className),
    )
  expect(await overflow()).toEqual([])
  await click(p, '自定义')
  await p.getByLabel('自定义场景中文名').fill('多媒体教室')
  const phrase = p.getByLabel('自定义场景英文词')
  await phrase.fill('https://example.org')
  await expect(button(p, '联网查找并入库')).toBeDisabled()
  await phrase.fill('classroom')
  expect(await overflow()).toEqual([])
  await click(p, '联网查找并入库')
  await expect(d.locator('.find-result')).toContainText('新入库 1 张')
  await expect(d.locator('.scene-chosen')).toContainText('多媒体教室')
  await d.locator('.stock-tile').first().click()
  await expect(d.locator('.stock-detail')).toBeVisible()
  expect(await overflow()).toEqual([])
  await click(p, '返回图库')
  await p.reload()
  await openLibrary(p)
  await click(p, '自定义')
  await click(p, '返回选词')
  if (!(await d.getByLabel('筛选场景词').isVisible())) await d.locator('.scene-add').click()
  await d.getByLabel('筛选场景词').fill('多媒体教室')
  await expect(d.locator('.scene-choices')).toContainText('多媒体教室')
  expect(audit.queries).toEqual([
    { custom: { label: '多媒体教室', phrase: 'classroom' }, mode: 'free', more: true },
  ])
  expect(audit.errors).toEqual([])
})

test('paragraph lookup uses that section, returns from a full preview and leaves other choices intact', async ({
  page: p,
}) => {
  const audit = await setup(p)
  await click(p, '导入')
  const story =
    '一周工作回顾\n\n01 咖啡与早餐\n\n一杯咖啡，配上一份热气腾腾的早餐，给新的一天加油。\n\n02 教室里的课桌\n\n开学前，大家在教室里把课桌和椅子围成一圈。\n\n03 操场跑步\n\n晚饭后慢跑，跑步结束，跟同事散步聊天。'
  await p.getByLabel('粘贴文稿', { exact: true }).fill(story)
  await click(p, '排版并新建')
  await expect(title(p)).toHaveValue('一周工作回顾')
  await openLibrary(p)
  const d = modal(p)
  await d.locator('.stock-top').getByRole('button', { name: '按文配图' }).click()
  const slots = d.locator('.stock-slot'),
    images = d.locator('.stock-suggest img')
  await expect(slots).toHaveCount(3)
  const others = () =>
    images.evaluateAll((els) => els.filter((_, i) => i !== 1).map((el) => el.getAttribute('src')))
  const earlier = await others()
  await slots.nth(1).getByRole('button', { name: '本段找图' }).click()
  await expect(d.locator('.scene-chosen')).toHaveText(['教室'])
  await click(p, '联网查找并入库')
  await expect(d.locator('.find-result')).toContainText('新入库 1 张')
  await click(p, '查看大图')
  await expect(d).toHaveAccessibleName('查看大图 · 教室')
  await expect(d.locator('img')).toHaveAttribute('src', /full\.jpg/)
  await click(p, '原始尺寸')
  await expect(d.locator('.inspect-pixels')).toHaveClass(/zoom/)
  await p.keyboard.press('Escape')
  await click(p, '用这张配图')
  await expect(images.nth(1)).toHaveAttribute('src', new RegExp(record.id))
  expect(await others()).toEqual(earlier)
  expect(audit.queries).toEqual([{ topics: ['class'], mode: 'free', more: true }])
  expect(audit.errors).toEqual([])
})

test('the picture sidebar shows workspace additions separately and starts searching only after explicit opt-in', async ({
  page: p,
}) => {
  const audit = await setup(p, { initial: true })
  await manuscript(p)
  await click(p, '图片')
  const entry = p.locator('.photo-search-entry')
  await expect(entry).toContainText('已入库 1 张')
  await expect(p.locator('.stock-launch')).toContainText('641 张')
  await expect(entry.locator('.photo-strip img').first()).toHaveAttribute('src', new RegExp(record.id))
  const auto = entry.getByRole('switch', { name: '写作时自动联网找图' })
  await expect(auto).not.toBeChecked()
  expect(audit.queries).toEqual([])
  await auto.check()
  await expect.poll(() => audit.queries.length, { timeout: 8000 }).toEqual(1)
  expect(audit.queries[0]).toEqual({ topics: ['class', 'study'], mode: 'free', more: false })
  await click(p, '联网找图')
  await expect(modal(p).getByLabel('按稿自动找图')).toBeChecked()
  await modal(p).getByLabel('按稿自动找图').uncheck()
  await p.keyboard.press('Escape')
  await expect(auto).not.toBeChecked()
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  expect(audit.foreign).toEqual([])
  expect(audit.errors).toEqual([])
})
