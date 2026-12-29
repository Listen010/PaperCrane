import test from 'node:test'
import assert from 'node:assert/strict'
import { imageNode, para, titleNode, type Node } from '../src/content/article'
import { byTheme, themes } from '../src/content/themes'
import { arrange, blockSummary, designOf, opensWithPhoto } from '../src/lib/arrangement'

const plan = (nodes: Node[], s = byTheme('tower').settings) => arrange(nodes.map(blockSummary), s)
const intro = para('开馆后的第一个周末，许多读者来了。')
const picture = (attrs: Record<string, unknown> = {}): Node => ({
  type: 'image',
  attrs: { src: 'data:image/jpeg;base64,AAAA', percent: 100, alt: '读者进馆', ...attrs },
})

test('portrait suggestions use a slimmer column next to short text and balance neighbouring landscapes without cropping', () => {
  const photo = (width: number, height: number) =>
    picture({ credits: [{ width, height, license: 'CC0', title: '在图书馆' }] })
  const portrait = photo(540, 960),
    landscape = photo(960, 640)
  const s = byTheme('orange').settings
  const short = plan([portrait, intro], s),
    long = plan(
      [
        portrait,
        para('这是一段篇幅稍长的介绍，在整个春天里，一起读书、听音乐，也可以在窗边喝杯茶，享受独处的时光。'),
      ],
      s,
    )
  assert.ok(short[0].column!.width < long[0].column!.width)
  assert.equal(short[0].column!.width + short[1].column!.width, 96)
  assert.equal(short[0].column?.ratio, undefined)
  assert.equal(plan([landscape, intro], s)[0].column?.width, designOf(s).measure)
  const pair = plan([portrait, landscape], s)
  assert.equal(pair[0].column!.width, 30)
  assert.equal(pair[1].column!.width, 68)
  assert.equal(pair[1].column?.ratio, undefined)
})

test('consecutive photos reserve an opening for odd counts and never consume neighbouring prose', () => {
  for (const { settings } of themes) {
    const s = { ...settings, arrangement: 'side' as const }
    for (const count of [2, 3, 4, 5, 12]) {
      const nodes = [intro, ...Array.from({ length: count }, () => picture()), intro]
      const slots = plan(nodes, s)
      assert.equal(slots[0].column, undefined)
      assert.equal(slots.at(-1)?.column, undefined)
      if (count % 2) assert.deepEqual(slots[1], {})
      for (let i = 1 + (count % 2); i < count; i += 2) {
        const [left, right] = [slots[i].column!, slots[i + 1].column!]
        assert.equal(left.start, true)
        assert.equal(right.start, false)
        assert.equal(left.kind, 'duo')
        assert.equal(right.kind, 'duo')
        assert.equal(left.width + right.width, 98)
        assert.equal(right.offset, designOf(s).stagger)
        assert.equal(left.ratio, undefined)
        assert.equal(right.ratio, undefined)
      }
    }
  }
})

test('protected photos split a series, caption authorship survives raw and summarized inputs', () => {
  const cc0 = { license: 'CC0', width: 640, height: 480, title: '共同阅读' }
  const cc = picture({ credits: [cc0] })
  const side = byTheme('tower').settings
  assert.equal(plan([cc, intro], side)[0].column?.kind, 'aside')
  assert.equal(plan([cc, intro], side)[0].column?.ratio, undefined)
  const cover = byTheme('ink').settings
  for (const source of [
    { focusX: 0 },
    { focusY: 77 },
    { percent: 0 },
    { caption: '开幕式现场' },
    { alt: 'Screenshot_0423' },
    { alt: '活动QR_Code' },
    { alt: '小程序码' },
    { alt: '课程表' },
    { alt: 'poster_final' },
    { credits: [cc0, { license: 'CC-BY-SA-4.0' }] },
    { credits: [{ ...cc0, height: 1900 }] },
    { credits: [{ ...cc0, width: 4800 }] },
    { credits: [{ ...cc0, title: '参观路线图' }] },
    { credits: [null] },
    { src: '' },
    { src: 'https://example.org/photo.jpg' },
  ]) {
    const p = picture(source)
    assert.equal(opensWithPhoto(cover, p, intro), false)
    assert.ok(plan([intro, cc, p, cc, intro], side).every((f) => !f.column && !f.inset))
    assert.equal(plan([cc, cc, p, cc, cc], side).filter((f) => f.column?.kind === 'duo').length, 4)
  }
  const original = imageNode('/art/sea.jpg')
  for (const caption of [
    para('图一 阅读现场'),
    para('图源：图书馆'),
    para('摄影 / 小何'),
    para('▲ 现场照片'),
    para('入场时刻', 'caption'),
  ]) {
    assert.equal(opensWithPhoto(cover, original, caption), false)
    assert.equal(opensWithPhoto(cover, blockSummary(original), blockSummary(caption)), false)
    assert.ok(plan([intro, original, caption, cc], side).every((f) => !f.column && !f.inset))
  }
  assert.equal(opensWithPhoto(cover, original, intro), true)
  assert.equal(opensWithPhoto(cover, original, titleNode('图书馆的春天')), true)
  assert.equal(opensWithPhoto(cover, original, { type: 'photoSet' }), false)
  for (const row of [cc, { type: 'photoSet' }]) {
    const slots = plan([row, original, intro], cover)
    assert.equal(slots[1].column?.kind, row.type === 'image' ? 'duo' : undefined)
    assert.equal(slots[2].column, undefined)
  }
})
