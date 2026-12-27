import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { parseAssets } from '../src/inspiration/sources'
import { parseTech, parseWiki } from '../src/inspiration/trends'
const selection = JSON.parse(readFileSync('src/inspiration/selection.json', 'utf8'))
const clock = Date.parse('2026-12-26T10:00:00Z')
const title = (p: Page) => p.getByLabel('文章标题', { exact: true })
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const click = async (p: Page, name: string) =>
  name === '新建文章' ? modal(p).getByRole('button', { name, exact: true }).click() : button(p, name).click()
const modal = (p: Page) => p.getByRole('dialog').last()
const preview = (p: Page) => modal(p).locator('.idea-paper')
const image = readFileSync('public/art/hill.jpg')
const switchOff = 'papercrane:offline-inspiration'
const stats = {
  items: [
    {
      project: 'zh.wikipedia',
      access: 'all-access',
      year: '2026',
      month: '12',
      day: '25',
      articles: [
        { article: '人工智能', views: 2368, rank: 9 },
        { article: '夏季_(電影)', views: 702, rank: 12 },
      ],
    },
  ],
}
const tech = {
  hits: [
    {
      title: 'Robotics for beginners',
      objectID: '15981',
      _tags: ['story', 'front_page'],
      created_at_i: clock / 1000 - 525,
      points: 781,
    },
  ],
}
const sample = {
  results: [
    {
      taxon: { name: 'Prunus mume', id: 357447 },
      quality_grade: 'research',
      user: { login: 'field-notes' },
      photos: [
        {
          id: 700,
          license_code: 'cc-by-nc',
          url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/700/square.jpg',
          original_dimensions: { width: 1280, height: 720 },
        },
        {
          id: 701,
          license_code: 'cc0',
          url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/701/square.jpg',
          original_dimensions: { width: 1280, height: 720 },
        },
      ],
    },
  ],
}
const events = new Map<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  events.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.setFixedTime(clock)
})
test.afterEach(({ page }) => {
  expect(events.get(page)).toEqual([])
  events.delete(page)
})
async function setup(p: Page, mode: 'local' | 'live' | 'failed' = 'local') {
  const logs: string[] = []
  if (mode === 'local') await p.addInitScript((key) => localStorage.setItem(key, '1'), switchOff)
  if (mode !== 'local')
    await p.addInitScript(() => localStorage.setItem('papercrane:international-inspiration', '1'))
  // Tests never contact external services or reuse an actual workspace.
  await p.route('**/api/status', (route) =>
    route.fulfill({
      json: { papercrane: 1, locked: false, protected: false, inspiration: true, model: null, wechat: null },
    }),
  )
  await p.route(/^https:\/\/|^http:\/\/[^/]+\/api\/inspiration\//, async (r) => {
    const u = new URL(r.request().url())
    const url = u.href
    logs.push(url)
    if (mode !== 'live')
      return r.fulfill({
        status: 503,
        body: 'temporarily unavailable',
        headers: { 'access-control-allow-origin': '*' },
      })
    const headers = { 'access-control-allow-origin': '*' }
    const json = (x: unknown) => r.fulfill({ json: x, headers })
    if (url.endsWith('.jpg')) return r.fulfill({ body: image, contentType: 'image/jpeg', headers })
    if (u.searchParams.get('taxon_id') === '53438' || u.pathname.endsWith('/nature/rose')) {
      const rows = {
        results: [
          { ...sample.results[0], taxon: { name: 'Rosa multiflora', id: 43, ancestor_ids: [53438, 43] } },
        ],
      }
      return u.host === 'api.inaturalist.org'
        ? json(rows)
        : json({ time: clock, items: parseAssets('nature', 'rose', rows, clock) })
    }
    if (u.host === 'api.inaturalist.org') return json(sample)
    if (u.host === 'wikimedia.org') return json(stats)
    if (u.host === 'hn.algolia.com') return json(tech)
    if (u.pathname.endsWith('/wiki')) return json({ time: clock, items: parseWiki(stats, '2026-12-25') })
    if (u.pathname.endsWith('/tech')) return json({ time: clock, items: parseTech(tech, clock) })
    if (u.pathname.endsWith('/search'))
      return json({
        time: clock,
        items: [
          {
            board: 'search',
            label: '足球',
            score: 2400,
            sourceId: 'HK-足球',
            date: '2026-12-26',
            category: '体育',
            region: 'HK',
            posted: clock - 5000,
          },
        ],
      })
    if (u.pathname.includes('/nature/'))
      return json({ time: clock, items: parseAssets('nature', 'plum', sample, clock) })
    return json({ time: clock, items: [] })
  })
  await p.goto('/')
  await expect(title(p)).toBeVisible()
  return logs
}
async function exportFiles(p: Page) {
  await click(p, '导出')
  const zip = p.waitForEvent('download')
  await p.getByRole('button', { name: /发稿包 ZIP/ }).click()
  return unzipSync(readFileSync(await (await zip).path()))
}
test('daily calendar and undo keep the original manuscript intact with no outbound traffic', async ({
  page: p,
}) => {
  const urls = await setup(p)
  await click(p, '设置与帮助')
  await click(p, '新建示例稿')
  const body = p.locator('.tiptap')
  await expect(title(p)).toHaveValue('去山野，找回生活的松弛感')
  const before = await body.innerText()
  await click(p, '今日灵感')
  await click(p, '节气节日')
  await click(p, '节气')
  await click(p, '预览小寒模板')
  await expect(preview(p)).toContainText('等一枝梅开')
  const encoded = await preview(p).locator('img').getAttribute('src')
  expect(encoded?.startsWith('data:image/jpeg')).toBeTruthy()
  await click(p, '换设计')
  await expect(preview(p).locator('img')).not.toHaveAttribute('src', encoded!)
  await click(p, '套用样式')
  await expect(modal(p)).toHaveCount(0)
  await expect(body.locator('img')).toHaveAttribute('src', new URL('art/hill.jpg', p.url()).pathname)
  await click(p, '撤销')
  expect((await body.innerText()).trim()).toBe(before.trim())
  expect(urls).toEqual([])
})
test('new calendar draft, persistent favorite, ZIP credits, no EXIF links or duplicated article images', async ({
  page: p,
}) => {
  await setup(p)
  await click(p, '今日灵感')
  await click(p, '预览小寒模板')
  await expect(preview(p)).toContainText('小寒，等一枝梅开')
  await click(p, '收藏这套模板')
  await expect(modal(p)).toContainText('已收藏')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('小寒，等一枝梅开')
  await p.reload()
  await expect(p.locator('.tiptap img[src]')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await click(p, '收藏')
  await expect(p.locator('.theme-tile').first()).toContainText('小寒 · 节气手记')
  const files = await exportFiles(p)
  const credits = strFromU8(files['credits.txt'])
  expect(credits).toContain('CC0')
  expect(credits).toContain('https://www.inaturalist.org/photos/349972494')
  expect(credits).toContain('封面')
  expect(strFromU8(files['article.html'])).not.toContain('inaturalist-open-data')
  const a = JSON.parse(strFromU8(files['article.papercrane.json'])).article
  expect(a.coverCredits[0].license).toBe('CC0')
  expect(a.body.content[0].attrs.credits[0].id).toBe('349972494')
  expect(a.cover).toBe(a.body.content[0].attrs.src)
  expect(Object.keys(files).filter((s) => s.startsWith('images/'))).toHaveLength(1)
  expect(files['cover.jpg'].byteLength).toBeGreaterThan(5000)
})
test('service notice and invitation have usable fill fields, events cross into the new year', async ({
  page: p,
}) => {
  await setup(p)
  await click(p, '今日灵感')
  await click(p, '节气节日')
  await click(p, '预览元旦模板')
  await click(p, '服务通知')
  await expect(preview(p)).toContainText('恢复常规')
  await expect(preview(p)).toContainText('2027年1月1日')
  await click(p, '活动邀请')
  await click(p, '填空新建')
  await modal(p).getByLabel('填写活动名称').fill('新年读书会')
  await modal(p).getByLabel('填写活动时间').fill('上午十点')
  await modal(p).getByLabel('填写活动地点').fill('城市书屋')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('元旦邀请函｜新年读书会')
  await expect(p.locator('.tiptap table')).toContainText('城市书屋')
})
test('real feed shapes drive dated topic cards, cache reuse and optional offline mode', async ({
  page: p,
}) => {
  const log = await setup(p, 'live')
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await click(p, '预览人工智能模板')
  await expect(modal(p).locator('.daily-source')).toContainText('2026-12-25')
  await expect(modal(p).locator('.daily-source')).toContainText('2,368')
  await click(p, '热点解读')
  await expect(preview(p)).toContainText('{{已核实的时间与事实}}')
  await click(p, '科技话题')
  await expect(preview(p)).toContainText('机器人与自动化')
  if (await button(p, '地区搜索').count()) {
    await click(p, '地区搜索')
    await expect(preview(p)).toContainText('Google 趋势 · 香港')
    await expect(modal(p).locator('.daily-source')).toContainText('2,400+')
  }
  const count = log.filter((s) => s.includes('/wiki') || s.includes('wikimedia.org')).length
  expect(count).toBe(1)
  await p.reload()
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await expect(button(p, '预览人工智能模板')).toBeVisible()
  expect(log.filter((s) => s.includes('/wiki') || s.includes('wikimedia.org')).length).toBe(count)
  await click(p, '更新设置')
  await modal(p).getByRole('switch', { name: '自动更新素材和选题' }).click()
  await expect(modal(p)).toContainText('已停用')
  log.length = 0
  await p.reload()
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await expect(modal(p)).toContainText('联网更新已关闭')
  expect(log).toEqual([])
})

test('inline CC0 photos survive refresh and replacement removes the association', async ({ page: p }) => {
  const log = await setup(p, 'live')
  await click(p, '设置与帮助')
  await click(p, '新建示例稿')
  await p.locator('.tiptap img[src]').first().click()
  await click(p, '图片')
  await p.locator('.images-launch').click()
  await click(p, '自然摄影')
  await modal(p).getByLabel('配图主题').selectOption('plum')
  await modal(p).locator('.asset-tile').filter({ hasText: '摄影' }).first().click()
  await expect(modal(p).locator('.asset-credit')).toContainText('field-notes')
  await expect(modal(p).getByRole('link', { name: /查看原作/ })).toHaveAttribute(
    'href',
    'https://www.inaturalist.org/photos/701',
  )
  await click(p, '替换所选图片')
  await expect(p.locator('.tiptap img[src]')).toHaveAttribute('src', /^data:image\/jpeg/)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  expect(log.filter((s) => s.includes('/700/'))).toHaveLength(0)
  await p.reload()
  await p.locator('.tiptap img[src]').first().click()
  await expect(p.locator('.open-credit')).toContainText('iNaturalist')
  await click(p, '图片')
  await p.locator('.image-grid .image-tile').first().locator('button').first().click()
  await expect(p.locator('.open-credit')).toHaveCount(0)
  expect((await exportFiles(p))['credits.txt']).toBeUndefined()
})
test('an upstream outage still leaves one-click templates and local photos available', async ({
  page: p,
}) => {
  const log = await setup(p, 'failed')
  await click(p, '今日灵感')
  await click(p, '更新设置')
  await expect(modal(p)).toContainText('暂不可用')
  expect(log.length).toBeGreaterThanOrEqual(3)
  await click(p, '热门选题')
  await expect(modal(p)).toContainText('暂时没有符合条件')
  await click(p, '开放图库')
  await click(p, '离线精选')
  await expect(modal(p).locator('.asset-tile')).toHaveCount(selection.length)
  await click(p, '今日推荐')
  await click(p, '预览小寒模板')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('小寒，等一枝梅开')
  await expect(p.locator('.tiptap img[src]')).toHaveAttribute('src', /^data:image\/jpeg/)
})
test('auto format matches existing titles locally without sending draft words', async ({ page: p }) => {
  const log = await setup(p, 'live')
  await click(p, '导入')
  await p
    .getByLabel('粘贴文稿', { exact: true })
    .fill('小寒手记\n01 走进山里\n只留在本地的段落azprivate9。\n02 路边的花\n看见一枝梅花。')
  await expect(modal(p).locator('.auto-daily-hint')).toContainText('已匹配「小寒」')
  await modal(p).getByRole('switch', { name: '匹配题图' }).click()
  await expect(modal(p).locator('.rendered img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await click(p, '排版并新建')
  await expect(title(p)).toHaveValue('小寒手记')
  await expect(p.locator('.tiptap')).toContainText('只留在本地的段落azprivate9。')
  await expect(p.locator('.tiptap img[src]')).toHaveCount(1)
  const files = await exportFiles(p)
  expect(strFromU8(files['credits.txt'])).toContain('inaturalist.org')
  expect(
    log.find((s) => decodeURIComponent(s).includes('azprivate9') || decodeURIComponent(s).includes('小寒')),
  ).toBeUndefined()
})
test('a topic click selects and credits a matching photo, switching formats keeps the same photo', async ({
  page: p,
}) => {
  const log = await setup(p, 'live')
  await click(p, '今日灵感')
  await click(p, '节气节日')
  const requested = () => log.some((url) => url.endsWith('/nature/rose') || url.includes('taxon_id=53438'))
  expect(requested()).toBeFalsy()
  await click(p, '预览情人节模板')
  const source = modal(p).locator('.idea-credit a')
  await expect(source).toHaveAttribute('href', 'https://www.inaturalist.org/photos/701')
  expect(requested()).toBeTruthy()
  expect(log.some((s) => decodeURIComponent(s).includes('情人节'))).toBeFalsy()
  await click(p, '活动邀请')
  await expect(preview(p)).toContainText('情人节邀请函')
  await expect(source).toHaveAttribute('href', 'https://www.inaturalist.org/photos/701')
  await click(p, '图文来信')
  await expect(preview(p)).toContainText('重走第一次见面的路')
  await click(p, '新建文章')
  const files = await exportFiles(p)
  expect(strFromU8(files['credits.txt'])).toContain('Rosa multiflora')
  expect(strFromU8(files['credits.txt'])).not.toContain('/photos/700')
})
test('mobile browse, change photo, fill, preview and create', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await setup(p)
  await click(p, '模板')
  await click(p, '今日灵感')
  await click(p, '预览小寒模板')
  await expect(preview(p)).toBeVisible()
  await click(p, '活动邀请')
  await click(p, '换配图')
  await modal(p).locator('.asset-tile').first().click()
  await click(p, '用作模板配图')
  await expect(preview(p)).toContainText('小寒邀请函')
  const overflow = await modal(p).evaluate((el) =>
    [el, ...el.querySelectorAll('.idea-options,.idea-paper,.dialog-foot,.inspire-nav')]
      .filter((item) => item.scrollWidth > item.clientWidth + 1)
      .map((item) => item.className),
  )
  expect(overflow).toEqual([])
  await click(p, '填空新建')
  await modal(p).getByLabel('填写活动名称').fill('小寒雅集')
  await click(p, '看效果')
  await expect(modal(p).locator('.rendered')).toContainText('小寒雅集')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('小寒邀请函｜小寒雅集')
})
test('a tab left open rolls to Beijing midnight without overwriting an existing draft', async ({
  page: p,
}) => {
  await p.clock.setFixedTime(new Date('2026-12-31T15:59:50Z'))
  await setup(p)
  const original = await title(p).inputValue()
  await expect(p.locator('.launch-text time')).toHaveText('12.31')
  await p.clock.setFixedTime(new Date('2026-12-31T16:01:00Z'))
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(p.locator('.launch-text time')).toHaveText('01.01')
  await expect(p.locator('.launch-text')).toContainText('元旦')
  expect(await title(p).inputValue()).toEqual(original)
})

test('changing a topic invalidates the prior draft while its new local photo is loading', async ({
  page: p,
}) => {
  await setup(p)
  await click(p, '今日灵感')
  const submit = modal(p).getByRole('button', { name: '新建文章', exact: true })
  await expect(submit).toBeEnabled()
  await expect(preview(p)).not.toContainText('小寒，等一枝梅开')
  let release!: () => void
  let held = false
  const gate = new Promise<void>((done) => {
    release = done
  })
  await p.route('**/open/nature-349972494.jpg', async (route) => {
    if (route.request().resourceType() === 'fetch') {
      held = true
      await gate
    }
    await route.continue()
  })
  try {
    await click(p, '预览小寒模板')
    await expect.poll(() => held).toBeTruthy()
    await expect(submit).toBeDisabled()
    await expect(modal(p).getByRole('button', { name: '套用样式', exact: true })).toBeDisabled()
    await expect(modal(p).getByRole('button', { name: '收藏这套模板', exact: true })).toBeDisabled()
  } finally {
    release()
  }
  await expect(preview(p)).toContainText('小寒，等一枝梅开')
  await submit.click()
  await expect(title(p)).toHaveValue('小寒，等一枝梅开')
})
