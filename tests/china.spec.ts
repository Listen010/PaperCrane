import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { sampleIndex, stamp } from './china-fixture'
import { indexUrl, parseIndex, platformNames, platforms } from '../src/inspiration/china'
const dialog = (p: Page) => p.getByRole('dialog').last()
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const click = async (p: Page, name: string) =>
  name === '新建文章' ? dialog(p).getByRole('button', { name, exact: true }).click() : btn(p, name).click()
const preview = (p: Page) => dialog(p).locator('.idea-paper')
const title = (p: Page) => p.getByLabel('文章标题', { exact: true })
async function setup(
  p: Page,
  mode: 'normal' | 'partial' | 'delayed' | 'off' | 'failed' | 'admin' = 'normal',
) {
  const data = sampleIndex()
  if (mode === 'partial') data.platforms[0].status = 'failed'
  if (mode === 'delayed') data.last_update = '2026-12-26 14:30:00'
  const activity: string[] = []
  const failures: string[] = []
  p.on('pageerror', (e) => failures.push(e.message))
  await p.clock.setFixedTime(stamp)
  if (mode === 'off') await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  if (mode === 'admin')
    await p.addInitScript(() => localStorage.setItem('papercrane:international-inspiration', '1'))
  await p.route('**/api/status', (r) =>
    r.fulfill({
      json: {
        protected: false,
        locked: false,
        papercrane: 1,
        model: null,
        wechat: null,
        inspiration: true,
        chinaOnly: mode === 'admin',
      },
    }),
  )
  await p.route(/^https:\/\/|^http:\/\/[^/]+\/api\/inspiration\//, (r) => {
    const url = r.request().url()
    activity.push(url)
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'ETag',
      ETag: 'W/"demo"',
    }
    if (mode === 'failed') return r.fulfill({ headers, status: 503, body: 'fail' })
    if (url === indexUrl) return r.fulfill({ headers, json: data })
    if (url.endsWith('/api/inspiration/china'))
      return r.fulfill({ headers, json: { checked: stamp, boards: parseIndex(data, stamp) } })
    return r.fulfill({ status: 403, headers, body: 'No external calls allowed' })
  })
  await p.goto('/')
  await expect(title(p)).toBeVisible()
  return { activity, failures }
}
async function files(p: Page) {
  await click(p, '导出')
  const download = p.waitForEvent('download')
  await p.getByRole('button', { name: /发稿包 ZIP/ }).click()
  return unzipSync(readFileSync(await (await download).path()))
}
const localOnly = (s: string) => s === indexUrl || s.endsWith('/api/inspiration/china')
async function storedIndex(p: Page) {
  return p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('papercrane-workspace')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const all = await Promise.all(
      Array.from(db.objectStoreNames).map(
        (key) =>
          new Promise<unknown[]>((resolve, reject) => {
            const op = db.transaction(key).objectStore(key).getAll()
            op.onsuccess = () => resolve(op.result)
            op.onerror = () => reject(op.error)
          }),
      ),
    )
    db.close()
    return /机器人的校园体验日今天开始报名|weibo\?q|example.net\/unlicensed|www.zhihu.com\/question|www.douyin.com\/hot/.test(
      JSON.stringify([all, localStorage, sessionStorage]),
    )
  })
}
test('default mode offers all four source indexes, original templates and zero international lookups', async ({
  page: p,
}) => {
  const { activity, failures } = await setup(p)
  await click(p, '今日灵感')
  await click(p, '预览小寒模板')
  await expect(preview(p)).toBeVisible()
  await click(p, '热门选题')
  for (const [i, platform] of platforms.entries()) {
    const name = platformNames[platform]
    await click(p, name)
    const link = dialog(p).locator('.cn-entry a')
    await expect(link).toHaveText(sampleIndex().platforms[i].items[0].title)
    await expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(new URL((await link.getAttribute('href'))!).hostname).toEqual(
      (platform === 'weibo' ? 's.' : 'www.') + platform + '.com',
    )
    await click(p, '预览' + name + '第1条选题')
    await expect(dialog(p).locator('.cn-source')).toContainText('12-26 17:52 北京时间')
    await expect(preview(p)).not.toContainText(sampleIndex().platforms[i].items[0].title)
    await expect(preview(p).locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  }
  await click(p, '推荐')
  await click(p, '预览机器人与自动化模板')
  await click(p, '热点解读')
  await expect(preview(p)).toContainText('{{已核实的时间与事实}}')
  await click(p, '读者互动')
  await click(p, '换配图')
  await expect(dialog(p).locator('.graphic-tile').first()).toBeVisible()
  await p.getByLabel('搜索国内图形').fill('机器人')
  await p.getByLabel('图形来源').selectOption('tdesign')
  await click(p, '机器人 · 腾讯 TDesign')
  await click(p, '松绿配色')
  await click(p, '用作模板配图')
  await expect(dialog(p).locator('.idea-credit')).toContainText('MIT')
  await click(p, '收藏这套模板')
  await expect(dialog(p)).toContainText('已收藏')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('一起聊聊机器人与自动化')
  await p.reload()
  await expect(p.locator('.tiptap img')).toHaveAttribute('src', /^data:image\/jpeg/)
  const result = await files(p)
  const txt = strFromU8(result['credits.txt'])
  expect(txt).toContain('腾讯 TDesign')
  expect(txt).toContain('Copyright (c) 2021-present TDesign')
  expect(txt).toContain('松绿')
  expect(txt).not.toContain('上游标注 CC0')
  const json = strFromU8(result['article.papercrane.json'])
  expect(JSON.parse(json).article.coverCredits[0].license).toBe('MIT')
  for (const entry of [json, strFromU8(result['article.html']), strFromU8(result['article.txt'])]) {
    expect(entry).not.toMatch(/校园体验日今天开始报名|weibo|douyinhuo|unlicensed|不得带入|第三方热榜/)
  }
  expect(await storedIndex(p)).toBe(false)
  expect(activity.length).toBeGreaterThan(0)
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
  expect(failures).toEqual([])
})
test('offline local graphics cover, PNG divider, provenance and photo gallery work without a remote request', async ({
  page: p,
}) => {
  const { activity, failures } = await setup(p, 'off')
  await click(p, '设置与帮助')
  await click(p, '新建示例稿')
  await click(p, '今日灵感')
  await click(p, '开放图库')
  await click(p, '离线精选')
  await expect(dialog(p).locator('.asset-tile')).toHaveCount(43)
  await click(p, '国内图形')
  await expect(dialog(p).locator('.graphic-caption')).toContainText('774 个图形')
  await p.getByLabel('搜索国内图形').fill('生肖')
  await expect(dialog(p).locator('.graphic-tile')).toHaveCount(12)
  await click(p, '生肖龙 · 字节跳动 IconPark')
  await click(p, '朱砂配色')
  await p.getByLabel('题图文字').fill('龙年故事')
  await expect(dialog(p).locator('.graphic-big img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await click(p, '设为封面')
  await expect(dialog(p)).toHaveCount(0)
  await click(p, '今日灵感')
  await click(p, '开放图库')
  await click(p, '国内图形')
  await p.getByLabel('图形来源').selectOption('tdesign')
  await p.getByLabel('搜索国内图形').fill('灯泡')
  await click(p, '灯泡 · 腾讯 TDesign')
  await click(p, '分隔图')
  await click(p, '插入正文')
  const img = p.locator('.tiptap img[alt="灯泡"]')
  await expect(img).toHaveAttribute('src', /^data:image\/png/)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await img.click()
  await expect(p.locator('.open-credit')).toContainText('MIT · 腾讯 TDesign')
  const result = await files(p)
  const credits = strFromU8(result['credits.txt'])
  expect(credits).toContain('封面  ·  生肖龙')
  expect(credits).toContain('Apache-2.0')
  expect(credits).toContain('灯泡 · 分隔图')
  expect(credits).toContain('MIT License')
  expect(result['cover.jpg'].byteLength).toBeGreaterThan(12000)
  expect(Object.keys(result).some((s) => s.endsWith('.png'))).toBeTruthy()
  expect(activity).toEqual([])
  expect(failures).toEqual([])
})
test('unavailable boards never hide independent sources or cause a foreign request', async ({ page: p }) => {
  const { activity, failures } = await setup(p, 'partial')
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await click(p, '微博')
  await expect(dialog(p)).toContainText('微博榜单暂不可用')
  const upstream = dialog(p).getByRole('link', { name: '前往微博原站' })
  await expect(upstream).toHaveAttribute('href', 'https://s.weibo.com/top/summary?cate=realtimehot')
  await expect(upstream).toHaveAttribute('rel', 'noreferrer')
  await p.getByLabel('输入自己的选题').fill('春日主题摄影')
  await click(p, '生成模板')
  await expect(preview(p)).toContainText('一起聊聊春日主题摄影')
  await expect(btn(p, '推荐')).toHaveAttribute('aria-pressed', 'true')
  await click(p, '百度')
  await expect(preview(p)).toContainText('高铁与春运')
  await click(p, '更新设置')
  await expect(dialog(p)).toContainText('暂不可用')
  await expect(dialog(p).getByRole('switch', { name: '国际图库与选题' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await click(p, '开放图库')
  await click(p, '自然摄影')
  await dialog(p).getByLabel('配图主题').selectOption('plum')
  const image = dialog(p).locator('.asset-big img')
  const photo = await image.getAttribute('src')
  expect(photo?.startsWith(new URL('open/', p.url()).pathname)).toBe(true)
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
  expect(failures).toEqual([])
})
test('dated snapshots can be opened on the source only and are never recommended', async ({ page: p }) => {
  const { activity } = await setup(p, 'delayed')
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await expect(dialog(p)).toContainText('暂时没有符合条件')
  await click(p, '知乎')
  await expect(dialog(p)).toContainText('较早快照')
  await expect(dialog(p).locator('.cn-entry a')).toHaveCount(1)
  await expect(dialog(p).locator('.cn-entry button,.idea-paper')).toHaveCount(0)
  await click(p, '更新设置')
  await expect(dialog(p).getByText('较早快照', { exact: true })).toHaveCount(4)
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
})
test('a full outage leaves offline artwork and templates usable', async ({ page: p }) => {
  const { activity } = await setup(p, 'failed')
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await expect(dialog(p)).toContainText('暂时没有符合条件')
  await click(p, '今日推荐')
  await click(p, '预览小寒模板')
  await expect(preview(p).locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await click(p, '换设计')
  await expect(dialog(p).locator('.idea-credit')).toContainText('本地图形')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('小寒，等一枝梅开')
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
})
test('mobile platform index, user topic, graphic sticker and narrow layout', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 })
  const { activity, failures } = await setup(p)
  await click(p, '模板')
  await click(p, '今日灵感')
  await click(p, '热门选题')
  await click(p, '抖音')
  await click(p, '预览抖音第1条选题')
  await click(p, '自拟选题')
  const input = dialog(p).locator('.cn-source input')
  await input.fill('校园篮球赛里的高光时刻')
  await expect(btn(p, '更新模板')).toBeDisabled()
  await input.fill('班级篮球赛记忆')
  await click(p, '更新模板')
  await expect(preview(p)).toContainText('一起聊聊班级篮球赛记忆')
  await click(p, '开放图库')
  await click(p, '国内图形')
  await p.getByLabel('搜索国内图形').fill('熊猫')
  await click(p, '熊猫 · 字节跳动 IconPark')
  await click(p, '贴纸')
  const overflow = await dialog(p).evaluate((el) =>
    [el, ...el.querySelectorAll('.inspire-nav,.daily-segments,.dialog-foot,.graphic-colors,.graphic-viewer')]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.className),
  )
  expect(overflow).toEqual([])
  await click(p, '插入正文')
  await expect(p.locator('.tiptap img[alt="熊猫"]')).toHaveAttribute('src', /^data:image\/png/)
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
  expect(failures).toEqual([])
})
test('admin mode overrides previous international opt-in', async ({ page: p }) => {
  const { activity } = await setup(p, 'admin')
  test.skip(
    (await p.locator('.save-status').innerText()) === '已存到浏览器',
    'Server administration is a B/S feature',
  )
  await click(p, '今日灵感')
  await click(p, '更新设置')
  await expect(dialog(p)).toContainText('此工作区限定国内来源')
  await expect(dialog(p).getByRole('switch', { name: '国际图库与选题' })).toHaveCount(0)
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
})
test('offline authors can start from a personal subject and generate relevant artwork and copy', async ({
  page: p,
}) => {
  const { activity, failures } = await setup(p, 'off')
  await click(p, '自拟选题 · 离线排版')
  await p.getByLabel('输入自己的选题').fill('校园篮球赛')
  await click(p, '生成模板')
  await expect(preview(p)).toContainText('一起聊聊校园篮球赛')
  await expect(preview(p)).toContainText('配合')
  await expect(dialog(p).locator('.idea-credit')).toContainText('本地图形')
  await click(p, '新建文章')
  await expect(title(p)).toHaveValue('一起聊聊校园篮球赛')
  const pack = await files(p)
  expect(strFromU8(pack['credits.txt'])).toContain('篮球')
  expect(activity).toEqual([])
  expect(failures).toEqual([])
})
test('one-click domestic shortcuts and international opt-in are separate and persist across reload', async ({
  page: p,
}) => {
  const { activity, failures } = await setup(p)
  await click(p, '国内热榜')
  await expect(btn(p, '微博')).toBeVisible()
  await expect(preview(p)).toBeVisible()
  await p.getByLabel('输入自己的选题').fill(sampleIndex().platforms[3].items[0].title)
  await expect(btn(p, '生成模板')).toBeDisabled()
  await click(p, '更新设置')
  const extra = dialog(p).getByRole('switch', { name: '国际图库与选题' })
  await expect(extra).toHaveAttribute('aria-checked', 'false')
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
  await extra.click()
  await expect(extra).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => activity.filter((s) => !localOnly(s)).length).toBeGreaterThan(0)
  await extra.click()
  await expect(extra).toHaveAttribute('aria-checked', 'false')
  await p.reload()
  activity.length = 0
  await click(p, '图片')
  await click(p, '国内图形库')
  await expect(dialog(p).locator('.graphic-tile').first()).toBeVisible()
  expect(activity.filter((s) => !localOnly(s))).toEqual([])
  expect(failures).toEqual([])
})

test('one download pairs the exact preview with two transparent accents and full, local credits', async ({
  page: p,
}) => {
  const { activity, failures } = await setup(p, 'off')
  const draft = await title(p).inputValue()
  await click(p, '图片')
  await click(p, '国内图形库')
  await p.getByLabel('搜索国内图形').fill('机器人')
  await click(p, '机器人 · 腾讯 TDesign')
  await click(p, '鸢尾配色')
  await p.getByLabel('题图文字').fill('校园里的机器人')
  const image = dialog(p).locator('.graphic-big img')
  await expect(image).toHaveAttribute('src', /^data:image\/jpeg/)
  const previewSrc = await image.getAttribute('src')
  async function getPack() {
    const pending = p.waitForEvent('download')
    await click(p, '下载整套')
    const file = await pending
    expect(file.suggestedFilename()).toBe('机器人·鸢尾-配图.zip')
    return unzipSync(readFileSync(await file.path()))
  }
  const images = await getPack()
  expect(Object.keys(images).sort()).toEqual([
    'cover.jpg',
    'credits.txt',
    'divider.png',
    'picture.jpg',
    'sticker.png',
  ])
  expect(Buffer.from(images['cover.jpg']).toString('base64')).toBe(previewSrc?.split(',')[1])
  expect(images['picture.jpg'].byteLength).toBeGreaterThan(8000)
  for (const [file, w, h] of [
    ['divider.png', 1080, 114],
    ['sticker.png', 360, 360],
  ] as const) {
    const stats = await p.evaluate(async (bytes) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + bytes
      await img.decode()
      const el = document.createElement('canvas')
      el.width = img.width
      el.height = img.height
      const ctx = el.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      return [img.width, img.height, ctx.getImageData(0, 0, 1, 1).data[3]]
    }, Buffer.from(images[file]).toString('base64'))
    expect(stats).toEqual([w, h, 0])
  }
  const note = strFromU8(images['credits.txt'])
  for (const item of [
    '鸢尾',
    'MIT License',
    '腾讯 TDesign',
    'sticker.png',
    'divider.png',
    'cover.jpg',
    'picture.jpg',
  ])
    expect(note).toContain(item)
  expect(note).not.toContain('校园里的机器人')
  await click(p, '分隔图')
  expect(Object.keys(await getPack()).sort()).toEqual([
    'credits.txt',
    'divider.png',
    'picture.jpg',
    'sticker.png',
  ])
  expect(await title(p).inputValue()).toBe(draft)
  expect(activity).toEqual([])
  expect(failures).toEqual([])
})
