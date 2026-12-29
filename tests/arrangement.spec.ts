import { test, expect, type Page } from '@playwright/test'
import { themes } from '../src/content/themes'
const btn = (p: Page, n: string) => p.getByRole('button', { name: n, exact: true }).first()
const field = (p: Page, n: string) => p.getByLabel(n, { exact: true })
const row = (p: Page, i: number) => p.locator('.tiptap > [data-position="' + i + '"]')
const part = (p: Page, i: number) => p.locator('.trial-paper [data-annotation="' + i + '"]')
const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page: p }) => {
  errors.set(p, [])
  p.on('pageerror', (e) => errors.get(p)?.push(e.message))
  await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  await p.goto('/')
  await btn(p, '设置与帮助').click()
  await btn(p, '新建示例稿').click()
  await expect(field(p, '文章标题')).toHaveValue('去山野，找回生活的松弛感')
})
test.afterEach(async ({ page: p }) => {
  expect(errors.get(p)).toEqual([])
})
const loadDraft = async (p: Page, source: string) => {
  await btn(p, '导入').click()
  await field(p, '粘贴文稿').fill(source)
  await expect(p.getByRole('dialog').last().locator('.rendered h1')).toHaveText(source.split('\n')[0])
  await btn(p, '排版并新建').click()
  await expect(field(p, '文章标题')).toHaveValue(source.split('\n')[0])
}

test('composition trial compares the original without modifying it, applies local choices and undoes them together', async ({
  page: p,
}) => {
  const snapshot = () =>
    p
      .locator('.tiptap > [data-position]')
      .evaluateAll((els) => els.map((e) => [e.textContent, e.getAttribute('style')]))
  const before = await snapshot()
  await btn(p, '用本文试排').click()
  await expect(field(p, '试排模板')).toHaveValue('hill')
  await btn(p, '下一套模板').click()
  await expect(field(p, '试排模板')).toHaveValue('sea')
  await btn(p, '上一套模板').click()
  await field(p, '试排模板').selectOption('tower')
  await expect(part(p, 1)).toHaveCSS('display', 'inline-block')
  await btn(p, '原稿').click()
  await expect(part(p, 1)).toHaveCSS('display', 'block')
  await expect(btn(p, '应用到全文')).toBeDisabled()
  await btn(p, '试排效果').click()
  await btn(p, '取消').click()
  expect(await snapshot()).toEqual(before)
  await btn(p, '用本文试排').click()
  await field(p, '试排模板').selectOption('tower')
  await field(p, '试排主标题卡片').selectOption('seal')
  await field(p, '试排分隔样式').selectOption('beads')
  await field(p, '试排自动分隔').selectOption('all')
  await part(p, 0).click()
  await field(p, '试排本图相框').selectOption('film')
  await expect(part(p, 0)).toHaveCSS('padding-top', '16px')
  await expect(part(p, 1)).toHaveCSS('display', 'block')
  await part(p, 1).click()
  await field(p, '试排本段卡片').selectOption('letter')
  await part(p, 2).click()
  await field(p, '试排本节标题').selectOption('ticket')
  await part(p, 9).click()
  await field(p, '试排此处分隔').selectOption('knot')
  await expect(p.locator('.trial-undo')).toContainText('已单独调整 4 处')
  await btn(p, '应用到全文').click()
  await expect(p.locator('.title-card')).toHaveCSS('border-top-style', 'double')
  await expect(row(p, 0)).toHaveCSS('padding-top', '16px')
  await expect(row(p, 1)).toHaveCSS('border-left-style', 'double')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'dashed')
  await expect(row(p, 9).locator('span[style*="border-radius:7px 0"]')).toHaveCount(1)
  await expect(field(p, '分割线样式')).toHaveValue('beads')
  await expect(p.locator('.tiptap [data-transition=above]')).toHaveCount(2)
  await expect(p.locator('.tiptap [data-transition=below]')).toHaveCount(3)
  await btn(p, '撤销').click()
  await expect.poll(snapshot).toEqual(before)
  await expect(field(p, '主标题卡片')).toHaveValue('tab')
})

test('composition photo opener remains clickable across a narrow editor, reload, override and phone preview', async ({
  page: p,
}) => {
  await btn(p, '套用水墨东方').click()
  const order = () =>
    p.locator('.paper').evaluate((el) => {
      const box = (sel: string) => el.querySelector(sel)!.getBoundingClientRect()
      const img = box('.tiptap > img[data-position="0"]'),
        title = box('.title-card'),
        meta = box('.byline'),
        text = box('.tiptap > p')
      return (
        img.height > 20 && img.bottom <= title.top + 0.5 && title.bottom < meta.top && meta.bottom < text.top
      )
    })
  await expect.poll(order).toBe(true)
  await field(p, '编辑宽度').selectOption('375')
  await field(p, '文章标题').click()
  await field(p, '文章标题').fill('当阳光穿过树梢，一段从清晨开始的漫长旅行')
  await field(p, '作者').click()
  await field(p, '作者').fill('旅行编辑部')
  await expect.poll(order).toBe(true)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(field(p, '作者')).toHaveValue('旅行编辑部')
  await expect.poll(order).toBe(true)
  await row(p, 0).click()
  await expect(row(p, 0)).toHaveClass(/ProseMirror-selectednode/)
  await expect.poll(order).toBe(true)
  await btn(p, '全文样式').click()
  await field(p, '图文布局').selectOption('original')
  await expect.poll(order).toBe(false)
  await field(p, '图文布局').selectOption('auto')
  await expect.poll(order).toBe(true)
  await btn(p, '预览').click()
  await btn(p, '320 px').click()
  const preview = p.locator('.preview-device .rendered')
  await expect(preview.locator('img + h1')).toContainText('当阳光穿过树梢')
  await expect(preview.locator('h1 + p')).toContainText('旅行编辑部')
  expect(await preview.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
})

test('composition keeps real image and text side by side in preview and can fall back to original flow', async ({
  page: p,
}) => {
  await btn(p, '套用商务简报').click()
  const fits = (selector: string) =>
    p
      .locator(selector)
      .first()
      .evaluate((el) => {
        const a = el.getBoundingClientRect(),
          b = el.nextElementSibling!.getBoundingClientRect()
        return a.height > 0 && a.right < b.left && Math.abs(a.top + a.bottom - (b.top + b.bottom)) < 3
      })
  await expect.poll(() => fits('.tiptap > img')).toBe(true)
  await expect(row(p, 1)).toHaveAttribute('data-composition', 'aside')
  await expect(row(p, 1)).toHaveCSS('border-left-width', '0px')
  await btn(p, '预览').click()
  await btn(p, '320 px').click()
  await expect.poll(() => fits('.preview-device .rendered img')).toBe(true)
  await p.keyboard.press('Escape')
  await field(p, '图文布局').selectOption('original')
  await expect(row(p, 1)).toHaveCSS('display', 'block')
  await field(p, '图文布局').selectOption('side')
  await field(p, '正文处理').selectOption('all')
  await expect(row(p, 1)).toHaveCSS('border-top-style', 'solid')
  await expect(row(p, 1)).toHaveCSS('display', 'block')
  await field(p, '正文处理').selectOption('plain')
  await expect(row(p, 1)).toHaveCSS('border-top-style', 'none')
  await expect.poll(() => fits('.tiptap > img')).toBe(true)
})

test('composition notice joins fact rows, supports exclusions and copies only the readable rich clipboard content', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const source =
    '春日读书会开放报名\n这个周末，一起到河边的阅览室，读几页喜欢的书。\n活动时间：4 月 18 日 14:00\n活动地点：南岸图书馆二楼\n报名方式：在留言区写下想读的书\n活动费用：免费\n这次我们会把桌子搬到窗边，留出整整一小时安静读书。\n带一本旧书来\n阅读结束后，可以和身边的人交换读完的书。新朋友也欢迎来坐坐。\n温馨提示：请自备水杯，场内不提供一次性用品。'
  await loadDraft(p, source)
  await btn(p, '套用橘子汽水').click()
  await expect(p.locator('.tiptap > [data-feature=facts]')).toHaveCount(4)
  await expect(row(p, 1).locator('span').first()).toHaveText('活动时间：')
  await expect(row(p, 1)).toHaveCSS('border-top-style', 'dashed')
  await expect(row(p, 1)).toHaveCSS('border-bottom-width', '0px')
  await expect(row(p, 2)).toHaveCSS('border-top-width', '0px')
  await expect(row(p, 4)).toHaveCSS('border-bottom-style', 'dashed')
  await expect(row(p, 5)).toHaveCSS('border-left-width', '0px')
  await btn(p, '活动信息').click()
  await btn(p, '局部样式').click()
  await field(p, '局部正文卡片').selectOption('none')
  await expect(row(p, 1)).toHaveCSS('border-left-width', '0px')
  await expect(row(p, 2)).toHaveCSS('border-top-style', 'dashed')
  await field(p, '局部正文卡片').selectOption('')
  await expect(row(p, 2)).toHaveCSS('border-top-width', '0px')
  await btn(p, '更多复制选项').click()
  await btn(p, '带标题和署名复制').click()
  await expect(p.getByRole('status')).toContainText('复制')
  const result = await p.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const html = await (await item.getType('text/html')).text()
    const plain = await (await item.getType('text/plain')).text()
    const doc = new DOMParser().parseFromString(html, 'text/html')
    return {
      labels: [...doc.querySelectorAll('p>span')].map((e) => e.textContent),
      body: doc.body.textContent,
      plain,
      editor: /data-position|data-feature|data-composition|data-annotation|trial-selected/.test(html),
    }
  })
  expect(result.labels).toEqual(
    expect.arrayContaining(['活动时间：', '活动地点：', '报名方式：', '活动费用：']),
  )
  expect(result.editor).toBe(false)
  for (const line of source.split('\n')) expect(result.plain).toContain(line)
  expect(result.body).toContain('活动地点：南岸图书馆二楼')
})

test('composition accents follow edits, even when the next action is to override the heading treatment', async ({
  page: p,
}) => {
  const report =
    '公共阅读服务季度报告\n第一季度，我们把服务延伸到了没有固定阅读场地的社区。\n本季累计接待读者 12.6 万人次\n夜间到馆人数同比增长 38.5%\n新增 18 个社区借阅点\n新增的借阅点由居民志愿者轮班值守，读者可以就近取书。\n服务时间有了哪些变化？\n我们将把试点延长到夏季，听取居民反馈后再确定下一步。\n核心结论：晚间服务最受通勤读者欢迎。'
  await loadDraft(p, report)
  await btn(p, '用本文试排').click()
  await expect(field(p, '试排模板')).toHaveValue('data')
  await expect(part(p, 2).locator('span')).toHaveText('38.5%')
  await btn(p, '应用到全文').click()
  await expect(row(p, 2).locator('span')).toHaveText('38.5%')
  await expect(row(p, 2).locator('span')).toHaveCSS('font-size', '25.6px')
  await row(p, 2).click()
  await p.keyboard.press('End')
  await p.keyboard.press('Backspace')
  await expect(row(p, 2)).not.toHaveAttribute('data-feature', 'metric')
  await p.keyboard.insertText('%')
  await expect(row(p, 2).locator('span')).toHaveText('38.5%')
  await p.getByRole('switch', { name: '主题装饰', exact: true }).click()
  await expect(row(p, 2).locator('span')).toHaveCount(0)
  await p.getByRole('switch', { name: '主题装饰', exact: true }).click()
  await expect(row(p, 2).locator('span')).toHaveText('38.5%')
  await field(p, '主标题卡片').selectOption('simple')
  await expect(p.locator('.title-card span')).toHaveCount(0)
  await field(p, '主标题卡片').selectOption('cap')
  await expect(p.locator('.title-card span').first()).toBeVisible()
})

test('composition mobile trials display all 16 templates, fit narrow screens and reverse local changes', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 })
  await btn(p, '模板').click()
  await btn(p, '用本文试排').click()
  for (const t of themes) {
    await field(p, '试排模板').selectOption(t.id)
    await expect(part(p, 0)).toHaveCount(1)
    await expect(p.locator('.trial-paper h1')).toContainText('去山野，找回生活的松弛感')
    await expect
      .poll(() =>
        p
          .locator('.trial-dialog .trial-paper img')
          .first()
          .evaluate((e) => (e as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0)
    expect(await p.locator('.trial-paper').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
  }
  await p.setViewportSize({ width: 320, height: 640 })
  await field(p, '试排模板').selectOption('book')
  await part(p, 1).click()
  await field(p, '试排本段卡片').selectOption('stitch')
  await expect(part(p, 1)).toHaveCSS('border-left-style', 'dashed')
  await btn(p, '撤回局部调整').click()
  await expect(part(p, 1)).toHaveCSS('border-left-style', 'none')
  const issues = await p
    .locator('.trial-dialog .trial-scroll,.trial-dialog .dialog-body,.trial-side,.trial-dialog .dialog-foot')
    .evaluateAll((els) => els.filter((e) => e.scrollWidth - e.clientWidth > 1).map((e) => e.className))
  expect(issues).toEqual([])
  await btn(p, '应用到全文').click()
  await expect(row(p, 1)).toHaveAttribute('data-composition', 'aside')
  await expect(p.locator('.article-title')).toBeInViewport()
})

test('composition tries local CC0 photos without shifting manual rows, and undoes photos with the template', async ({
  page: p,
}) => {
  const source =
    '人工智能时代的三个日常习惯\n\n01 用人工智能辅助编程\n\n用电脑打开编辑器，写下大模型的第一段代码，重新思考开发流程。\n\n02 午间喝杯咖啡\n\n把刚烘焙的咖啡豆研磨好，给自己冲一杯拿铁。\n\n03 下班去跑步\n\n今晚沿着江边跑步，开始马拉松的训练。'
  const external: string[] = []
  await p.route(/^https?:\/\//, (route) => {
    const url = route.request().url()
    if (new URL(url).origin === new URL(p.url()).origin) return route.continue()
    external.push(url)
    return route.abort()
  })
  await loadDraft(p, source)
  const text = await p.locator('.tiptap').textContent()
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  await btn(p, '用本文试排').click()
  const para = p.locator('.trial-paper p').filter({ hasText: '咖啡豆' })
  await para.click()
  await field(p, '试排本段卡片').selectOption('letter')
  await btn(p, '试配 3 张图').click()
  await expect(p.locator('.trial-paper img')).toHaveCount(3)
  await expect(para).toHaveCSS('border-left-style', 'double')
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  const names = await p.locator('.trial-picture span').allTextContents()
  await btn(p, '更换试配图 1').click()
  await expect(p.locator('.trial-picture span').first()).not.toHaveText(names[0])
  await btn(p, '原稿').click()
  await expect(p.locator('.trial-paper img')).toHaveCount(0)
  await btn(p, '查看试配图 2').click()
  await expect(field(p, '试排本图相框')).toBeVisible()
  await field(p, '试排本图相框').selectOption('stamp')
  await btn(p, '移除试配图 1').click()
  await expect(p.locator('.trial-paper img')).toHaveCount(2)
  await expect(p.locator('.trial-paper img').first()).toHaveCSS('border-top-style', 'dashed')
  await field(p, '试排模板').selectOption('sea')
  await expect(para).toHaveCSS('border-left-style', 'double')
  await expect(p.locator('.trial-paper img').first()).toHaveCSS('border-top-style', 'dashed')
  await btn(p, '应用到全文').click()
  await expect(p.locator('.tiptap img')).toHaveCount(2)
  const photos = p.locator('.tiptap img')
  expect(
    await photos.evaluateAll((els) =>
      els.every(
        (e) =>
          e.getAttribute('src')?.startsWith('data:image/') &&
          JSON.parse(e.getAttribute('data-pc-credits')!)[0]?.license === 'CC0',
      ),
    ),
  ).toBe(true)
  await expect(photos.first()).toHaveCSS('border-top-style', 'dashed')
  await expect(p.locator('.tiptap p').filter({ hasText: '咖啡豆' })).toHaveCSS('border-left-style', 'double')
  await btn(p, '撤销').click()
  await expect(photos).toHaveCount(0)
  expect(await p.locator('.tiptap').textContent()).toBe(text)
  expect(external).toEqual([])
})

test('composition can continue without photos if a bundled image fails to load', async ({ page: p }) => {
  await loadDraft(
    p,
    '人工智能时代的三个日常习惯\n\n01 用人工智能辅助编程\n\n用电脑打开编辑器，写下大模型的第一段代码，重新思考开发流程。\n\n02 午间喝杯咖啡\n\n把刚烘焙的咖啡豆研磨好，给自己冲一杯拿铁。\n\n03 下班去跑步\n\n今晚沿着江边跑步，开始马拉松的训练。',
  )
  await p.route('**/editorial/full/**', (r) => r.abort())
  await btn(p, '用本文试排').click()
  await btn(p, '试配 3 张图').click()
  await expect(p.locator('.trial-photos')).toContainText('未载入')
  await btn(p, '应用到全文').click()
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  await expect(p.locator('.tiptap')).toContainText('打开编辑器')
})

test('composition lets an empty draft adopt all five treatments without inserting the demonstration text or photos', async ({
  page: p,
}) => {
  await btn(p, '新建文章').click()
  await expect(field(p, '文章标题')).toHaveValue('')
  await btn(p, '用本文试排').click()
  await expect(p.locator('.trial-example')).toContainText('不写入')
  await field(p, '试排模板').selectOption('orange')
  await field(p, '试排正文卡片').selectOption('rail')
  await field(p, '试排主标题卡片').selectOption('band')
  await field(p, '试排图片相框').selectOption('film')
  await field(p, '试排自动分隔').selectOption('all')
  await expect(p.locator('.trial-paper h1')).toContainText('读一本喜欢的书')
  await expect(p.locator('.trial-paper img')).toHaveCSS('padding-top', '16px')
  await expect(p.locator('.trial-paper p').filter({ hasText: '集合时间' })).toHaveCSS(
    'border-left-width',
    '3px',
  )
  await btn(p, '仅应用样式').click()
  await expect(field(p, '文章标题')).toHaveValue('')
  await expect(p.locator('.tiptap')).toHaveText('')
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  await expect(field(p, '图片相框')).toHaveValue('film')
  await expect(field(p, '主标题卡片')).toHaveValue('band')
  await expect(field(p, '正文卡片')).toHaveValue('rail')
  await expect(field(p, '自动分隔')).toHaveValue('all')
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(field(p, '文章标题')).toHaveValue('')
  await expect(p.locator('.tiptap img')).toHaveCount(0)
  await expect(p.locator('.tiptap')).toHaveText('')
  await expect(field(p, '图片相框')).toHaveValue('film')
})

test('composition compares three real renderings, aligns a paragraph and keeps the chosen draft reversible', async ({
  page: p,
}) => {
  const before = await p.locator('.tiptap').textContent()
  await btn(p, '用本文试排').click()
  await btn(p, '并排对比').click()
  const dialog = p.getByRole('dialog', { name: '并排对比' })
  const papers = dialog.locator('.compare-paper')
  await expect(papers).toHaveCount(3)
  await expect(papers.nth(1).locator('[data-annotation="1"]')).toHaveCSS('display', 'inline-block')
  await expect(papers.nth(2).locator('img + h1')).toHaveCount(1)
  await expect(papers.locator('h1')).toHaveText(Array(3).fill('去山野，找回生活的松弛感'))
  await btn(p, '对齐章节').click()
  await expect(papers.locator('[data-annotation="2"].aligned')).toHaveCount(3)
  await expect
    .poll(() =>
      papers.evaluateAll((els) =>
        els.every((el) => {
          const gap =
            el.querySelector('.aligned')!.getBoundingClientRect().top - el.getBoundingClientRect().top
          return gap > 28 && gap < 36
        }),
      ),
    )
    .toBe(true)
  await btn(p, '换一组').click()
  await expect(papers.locator('[data-annotation="2"].aligned')).toHaveCount(3)
  await papers.first().locator('[data-annotation="3"]').click()
  await expect(papers.locator('[data-annotation="3"].aligned')).toHaveCount(3)
  const variants = new Set<string>()
  for (let i = 0; i < 8; i++) {
    const first = await field(p, '对比模板 1').inputValue()
    const second = await field(p, '对比模板 2').inputValue()
    expect(first).not.toEqual(second)
    variants.add(first)
    variants.add(second)
    await btn(p, '换一组').click()
  }
  expect(variants.size).toBe(15)
  await field(p, '对比模板 1').selectOption('ink')
  await field(p, '对比模板 2').selectOption('ink')
  await expect(field(p, '对比模板 1')).not.toHaveValue('ink')
  await btn(p, '试排水墨东方').click()
  await expect(dialog).toHaveCount(0)
  await expect(field(p, '试排模板')).toHaveValue('ink')
  await expect(part(p, 3)).toBeInViewport()
  await expect(row(p, 0)).not.toHaveCSS('border-top-style', 'double')
  await btn(p, '应用到全文').click()
  await expect(row(p, 0)).toHaveCSS('border-top-style', 'double')
  await btn(p, '撤销').click()
  await expect(row(p, 0)).not.toHaveCSS('border-top-style', 'double')
  expect(await p.locator('.tiptap').textContent()).toEqual(before)
})

test('composition keeps manual and temporary changes through mobile comparisons, enlargement and Escape', async ({
  page: p,
}) => {
  const source =
    '人工智能时代的三个日常习惯\n\n01 用人工智能辅助编程\n\n用电脑打开编辑器，写下大模型的第一段代码，重新思考开发流程。\n\n02 午间喝杯咖啡\n\n把刚烘焙的咖啡豆研磨好，给自己冲一杯拿铁。\n\n03 下班去跑步\n\n今晚沿着江边跑步，开始马拉松的训练。'
  await loadDraft(p, source)
  await p.setViewportSize({ width: 320, height: 640 })
  await btn(p, '模板').click()
  await btn(p, '用本文试排').click()
  await btn(p, '试配 3 张图').click()
  const paragraph = p.locator('.trial-paper p').filter({ hasText: '咖啡豆' })
  await paragraph.click()
  await field(p, '试排本段卡片').selectOption('letter')
  await btn(p, '并排对比').click()
  const dialog = p.getByRole('dialog', { name: '并排对比' })
  const visible = dialog.locator('.compare-paper:visible')
  await expect(visible).toHaveCount(2)
  await expect(visible.locator('img')).toHaveCount(6)
  await field(p, '对比模板 1').selectOption('tower')
  await btn(p, '对齐配图').click()
  await expect(visible.locator('img.aligned')).toHaveCount(2)
  const wide = () =>
    dialog
      .locator('.dialog-body,.compare-grid,.compare-toolbar,.compare-column:visible,.compare-paper:visible')
      .evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))
  await expect.poll(wide).toEqual([])
  await btn(p, '放大商务简报').click()
  await expect(visible).toHaveCount(1)
  await expect(visible.locator('p').filter({ hasText: '咖啡豆' })).toHaveCSS('border-left-style', 'double')
  await expect.poll(wide).toEqual([])
  await btn(p, '缩回商务简报').click()
  await expect(visible).toHaveCount(2)
  await p.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(paragraph).toHaveCSS('border-left-style', 'double')
  await expect(p.locator('.trial-picture')).toHaveCount(3)
  await btn(p, '取消').click()
  await expect(p.locator('.tiptap img')).toHaveCount(0)
})
