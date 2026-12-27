// Validate every thumbnail / full image pair in a clean checkout. No third
// party network or credentials are needed for a build or to regenerate credits.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { bitmapDimensions } from '../server/pictureCache.mjs'
import { editorialCatalog } from '../src/inspiration/editorialCatalog.ts'
import { verifiedScenes } from '../src/inspiration/verifiedScenes.ts'
import { subjectFor } from '../src/inspiration/subjects.ts'
import { sceneCatalog } from '../src/inspiration/sceneCatalog.ts'
import { assetKey } from '../src/inspiration/sources.ts'
import { creditInfo, stockLicenses, stockIndex } from '../src/inspiration/stock.ts'
const policies = {
  aosc: [
    ['bbs.aosc.io', 'github.com'],
    ['CC0', 'CC-BY-4.0', 'CC-BY-SA-4.0'],
  ],
  kylin: [['www.ubuntukylin.com'], ['CC-BY-SA-3.0']],
  kde: [['github.com'], ['CC-BY-SA-4.0']],
  wordpress: [['wordpress.org'], ['CC0']],
  commonsLocal: [['commons.wikimedia.org'], ['CC0']],
  doodles: [['opendoodles.s3-us-west-1.amazonaws.com'], ['CC0']],
  studio: [['www.apache.org'], ['Apache-2.0']],
}
const base = 'public/editorial/'
const receipts = JSON.parse(await readFile(base + 'SCENES.json', 'utf8'))
const originals = new Set(),
  images = new Set(),
  names = new Set()
const lines = [
  '纸鹤排版 · 文章配图逐图来源和许可',
  'full 和 thumb 是同一作品的正文版和预览版。图像已缩放、压缩或转码，Open Doodles 插画另加背景和配色。保留署名及上游许可。SA 作品的改编图沿用原许可。',
  '图片的著作权许可不代表肖像、商标或其他第三方权利的授权。摄影与插画均不代表作者或上游平台为文章背书。',
  '另有 CC0 自然摄影与馆藏作品，详见 ../open/CREDITS.txt。纸鹤独立绘制的场景说明见文末。代码许可见项目 LICENSE，素材许可逐项列明。',
  '许可链接\n' +
    Object.entries(stockLicenses)
      .map(([license, url]) => license + '  ' + url)
      .join('\n'),
]
assert.equal(Object.keys(receipts).length, verifiedScenes.length)
assert.equal(
  stockIndex.size,
  editorialCatalog.length + sceneCatalog.length + verifiedScenes.length,
  '重复的作品标识',
)
for (const item of stockIndex.values()) {
  const key = assetKey(item)
  const url = new URL(item.link)
  const [sites, licenses] = policies[item.provider] ?? [[], []]
  assert.ok(/^[a-z0-9_-]+$/i.test(key) && key.length < 160, key)
  assert.ok(
    item.tags.trim() && item.maker.trim() && item.title.trim() && ['photo', 'art'].includes(item.medium),
    key,
  )
  assert.ok(
    sites.includes(url.hostname) &&
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      licenses.includes(item.license) &&
      /^\d{4}-\d\d-\d\d$/.test(item.checked),
    key,
  )
  if (item.provider === 'kylin') assert.match(item.record, /^[a-z]+\/[A-Za-z0-9_-]+\.(jpe?g|png)$/, key)
  if (item.provider === 'studio') {
    lines.push(key + ' · ' + creditInfo(item))
    continue
  }
  const proof = receipts[key]
  if (verifiedScenes.includes(item)) {
    assert.ok(proof && subjectFor(item.subject))
    assert.equal(proof.license, 'CC0')
    assert.equal(proof.licenseUrl, 'https://creativecommons.org/publicdomain/zero/1.0/')
    assert.equal(proof.creator, item.maker)
    assert.equal(proof.page, item.link)
    assert.equal(proof.sha256, item.original)
    assert.equal(proof.verified.slice(0, 10), item.checked)
    assert.match(item.original, /^[a-f0-9]{64}$/)
  } else assert.match(item.original, /^[a-f0-9]{40}$/, key)
  assert.ok(!originals.has(item.original), key)
  originals.add(item.original)
  const name = key + '.jpg'
  names.add(name)
  let sum
  for (const folder of ['full', 'thumb']) {
    const bytes = await readFile(base + folder + '/' + name)
    if (proof)
      assert.equal(
        createHash('sha256').update(bytes).digest('hex'),
        folder === 'full' ? proof.localSha256 : proof.previewSha256,
        key,
      )
    const shape = bitmapDimensions(bytes)
    assert.equal(shape?.type, 'image/jpeg', key)
    assert.ok(!bytes.includes(Buffer.from('Exif\0\0')), key)
    if (folder === 'full') {
      assert.equal(item.width, shape.width, key)
      assert.equal(item.height, shape.height, key)
      assert.ok(
        shape.width >= (proof ? 720 : 850) &&
          shape.height >= 420 &&
          Math.max(shape.width, shape.height) >= 850,
        key,
      )
      sum = createHash('sha256').update(bytes).digest('hex')
      assert.ok(!images.has(sum), '重复文件 ' + name)
      images.add(sum)
    } else {
      assert.ok(shape.width >= 160 && shape.width <= 600 && shape.width < item.width, key)
    }
  }
  lines.push(
    name + '\n' + creditInfo(item) + '\n许可记录日期 ' + item.checked + ' UTC\n正文图 SHA-256 ' + sum,
  )
}
for (const folder of ['full', 'thumb']) {
  const actual = (await readdir(base + folder)).filter((n) => !n.startsWith('.'))
  assert.deepEqual(actual.sort(), [...names].sort(), '发现未登记或缺失的图片')
}
const file = base + 'CREDITS.txt'
const credits = lines.join('\n\n') + '\n'
if (process.argv.includes('--write')) await writeFile(file, credits)
else if ((await readFile(file, 'utf8')) !== credits)
  throw Error('图片与许可清单不一致。核实后执行 npm run editorial -- --write 更新清单')
console.log('配图核验通过，' + images.size + ' 组图片，' + sceneCatalog.length + ' 幅原创场景。')
