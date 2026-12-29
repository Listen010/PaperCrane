import { test, expect, type Page } from '@playwright/test'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const field = (p: Page, name: string) => p.getByLabel(name, { exact: true })
const caption = '海浪打湿了石阶，沿着白色灯塔往回走。'
const oneRow = (p: Page, index: number) => p.locator('.tiptap > [data-position="' + index + '"]')
const pics = (p: Page) => p.locator('.tiptap > img')
const names = ['sea', 'dusk', 'tea']

async function upload(p: Page, count: number) {
  await p.addInitScript(() => localStorage.setItem('papercrane:offline-inspiration', '1'))
  await p.goto('/')
  await button(p, '我的文章').click()
  await button(p, '新建文章').click()
  await expect(field(p, '文章标题')).toHaveValue('')
  await field(p, '文章标题').fill('清晨，海风拂面')
  await button(p, '套用山野来信').click()
  await oneRow(p, 0).click()
  await p.keyboard.press('Enter')
  await p.keyboard.insertText(caption)
  await expect(oneRow(p, 1)).toHaveText(caption)
  await oneRow(p, 0).click()
  const choosing = p.waitForEvent('filechooser')
  await button(p, '插入图片').click()
  await (await choosing).setFiles(names.slice(0, count).map((name) => 'public/art/' + name + '.jpg'))
  await expect(pics(p)).toHaveCount(count)
  await expect(oneRow(p, count)).toHaveText(caption)
}

// Check the actual line boxes, not just width declarations or editor classes.
// The 18px stagger is intentional. Rounding in the two engines can differ.
function positions(p: Page, preview = false) {
  return p
    .locator(preview ? '.preview-device .rendered > section' : '.tiptap')
    .first()
    .evaluate((container) => {
      const imgs = Array.from(container.querySelectorAll(':scope > img'))
      const rects = imgs.map((n) => n.getBoundingClientRect())
      const second = rects.at(-2)!,
        last = rects.at(-1)!,
        root = container.getBoundingClientRect()
      const prose = imgs.at(-1)!.nextElementSibling!.getBoundingClientRect()
      return {
        names: imgs.map((n) => n.getAttribute('alt')),
        loaded: imgs.every((n) => (n as HTMLImageElement).naturalWidth > 0),
        preserved: imgs.every((n) => getComputedStyle(n).objectFit !== 'cover'),
        fits: rects.every((r) => r.left >= root.left - 1 && r.right <= root.right + 1),
        paired: second.right < last.left && Math.abs(last.top - second.top - 18) < 1,
        firstWide: rects[0].width > root.width * 0.97,
        proseWide: prose.width > root.width * 0.97 && prose.top >= Math.max(second.bottom, last.bottom) - 1,
      }
    })
}

test('photo composition pairs uploaded images, keeps prose editable and adapts to inset and original settings', async ({
  page: p,
}) => {
  await upload(p, 2)
  const paired = {
    names: names.slice(0, 2),
    loaded: true,
    preserved: true,
    fits: true,
    paired: true,
    firstWide: false,
    proseWide: true,
  }
  await expect.poll(() => positions(p)).toEqual(paired)
  await oneRow(p, 2).click()
  await p.keyboard.insertText('沿途')
  await expect(oneRow(p, 2)).toContainText('沿途')
  await expect(p.locator('.tiptap > img[data-composition="duo"]')).toHaveCount(2)
  await button(p, '全文样式').click()
  await field(p, '编辑宽度').selectOption('375')
  await field(p, '两侧边距数值').fill('24')
  await expect(pics(p).first()).toHaveCSS('display', 'block')
  await field(p, '两侧边距数值').fill('0')
  await expect.poll(() => positions(p)).toEqual(paired)
  await field(p, '图文布局').selectOption('original')
  await expect(pics(p).last()).toHaveCSS('display', 'block')
  await field(p, '图文布局').selectOption('auto')
  await expect.poll(() => positions(p)).toEqual(paired)
  await button(p, '预览').click()
  await button(p, '320 px').click()
  await expect
    .poll(() => p.locator('.preview-device').evaluate((el) => el.clientWidth))
    .toBeLessThanOrEqual(320)
  await expect.poll(() => positions(p, true)).toEqual(paired)
})

test('photo composition keeps an odd image sequence intact after reload and manual changes', async ({
  page: p,
}) => {
  await upload(p, 3)
  const results = {
    names,
    loaded: true,
    preserved: true,
    fits: true,
    firstWide: true,
    paired: true,
    proseWide: true,
  }
  await expect.poll(() => positions(p)).toEqual(results)
  await expect(p.locator('.save-status')).toHaveClass(/clean/)
  await p.reload()
  await expect(oneRow(p, 3)).toHaveText(caption)
  await expect.poll(() => positions(p)).toEqual(results)
  await pics(p).nth(1).click()
  await button(p, '局部样式').click()
  await field(p, '局部相框').selectOption('stamp')
  await expect(pics(p).nth(1)).toHaveCSS('border-left-style', 'dashed')
  await expect(p.locator('.tiptap > [data-composition]')).toHaveCount(0)
  await field(p, '局部相框').selectOption('')
  await expect.poll(() => positions(p)).toEqual(results)
  await button(p, '预览').click()
  await button(p, '320 px').click()
  await expect.poll(() => positions(p, true)).toEqual(results)
})
