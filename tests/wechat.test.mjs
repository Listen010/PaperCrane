import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createWeChat } from '../server/wechat.mjs'
import { stockIndex, stockLicenses } from '../src/inspiration/stock.ts'
import { demo, bodyOf, imageNode, para } from '../src/content/article.ts'
const img = 'data:image/jpeg;base64,' + readFileSync('public/art/dusk.jpg').toString('base64')
const env = {
  WECHAT_APP_ID: 'trial-example',
  WECHAT_APP_SECRET: 'never-forward-to-browser',
  WECHAT_ACCOUNT_NAME: '测试号',
}
const draft = { ...demo(), rev: 1, id: 'aaaa1111bbbb2222' }
const input = { confirm: true, images: [img], cover: img, rev: 1, digest: '街角的咖啡' }

test('sync issues only stable_token, uploadimg, add_material, and draft/add with the approved revision', async () => {
  const calls = []
  const mock = async (url, opts) => {
    assert.equal(url.origin, 'https://api.weixin.qq.com')
    calls.push(url.pathname)
    assert.equal(opts.method, 'POST')
    assert.equal(opts.redirect, 'error')
    if (url.pathname === '/cgi-bin/stable_token') {
      assert.equal(JSON.parse(opts.body).force_refresh, false)
      return Response.json({ access_token: 'example-token', expires_in: 7200 })
    }
    assert.equal(url.searchParams.get('access_token'), 'example-token')
    if (url.pathname === '/cgi-bin/media/uploadimg') {
      assert.equal(opts.body.get('media').type, 'image/jpeg')
      return Response.json({ url: 'http://mmbiz.qpic.cn/uploaded-example' })
    }
    if (url.pathname === '/cgi-bin/material/add_material') {
      assert.equal(url.searchParams.get('type'), 'image')
      assert.ok(opts.body.get('media').size > 200)
      return Response.json({ media_id: 'cover-ID' })
    }
    assert.equal(url.pathname, '/cgi-bin/draft/add')
    const [article] = JSON.parse(opts.body).articles
    assert.equal(article.thumb_media_id, 'cover-ID')
    assert.equal(article.title, draft.title)
    assert.match(article.content, /mmbiz\.qpic\.cn\/uploaded-example/)
    assert.doesNotMatch(article.content, /data:image|\/art\/|纸鹤编辑部|<h1|secret/)
    return Response.json({ media_id: 'saved-ID' })
  }
  const client = createWeChat(env, mock)
  assert.equal((await client.sync(draft, input)).mediaId, 'saved-ID')
  assert.equal((await client.sync(draft, input)).reused, true)
  assert.equal(calls.length, 4)
  await client.sync({ ...draft, rev: 2 }, { ...input, rev: 2 })
  assert.equal(calls.length, 7)
})
test('preflight refuses missing confirmation, stale versions, incomplete inputs and external images before any uploads', async () => {
  assert.equal(createWeChat({}), null)
  const client = createWeChat(env, async () => assert.fail('unexpected outbound request'))
  for (const patch of [{ rev: 0 }, { confirm: false }, { images: [] }, { cover: 'not-an-image' }])
    await assert.rejects(client.sync(draft, { ...input, ...patch }), (e) => [400, 409].includes(e.status))
  for (const patch of [
    { title: '很多字'.repeat(12) },
    { author: '作者'.repeat(10) },
    { body: bodyOf([imageNode('https://example.org/p.jpg')]) },
    { body: bodyOf([para('测试'.repeat(10050))]) },
  ])
    await assert.rejects(client.sync({ ...draft, ...patch }, input), { status: 400 })
})
test('upstream error is safe for display and will not leak access keys or retry writes', async () => {
  let count = 0
  const client = createWeChat(env, async () => {
    count++
    return Response.json({ errcode: 40164, errmsg: 'secret=' + env.WECHAT_APP_SECRET })
  })
  await assert.rejects(
    client.sync(draft, input),
    (e) => e.status === 502 && e.message.includes('IP') && !e.message.includes(env.WECHAT_APP_SECRET),
  )
  assert.equal(count, 1)
})
test('the WeChat draft payload attaches one valid license after source URLs are replaced with uploaded URLs', async () => {
  const art = [...stockIndex.values()].find((v) => v.provider === 'kylin')
  const stored = {
    ...draft,
    cover: img,
    coverCredits: [art],
    body: bodyOf([para('范例'), imageNode(img, '标题', 100, [art])]),
  }
  let content
  const client = createWeChat(env, async (url, options) => {
    switch (url.pathname) {
      case '/cgi-bin/stable_token':
        return Response.json({ access_token: 'example-token', expires_in: 7200 })
      case '/cgi-bin/media/uploadimg':
        return Response.json({ url: 'https://mmbiz.qpic.cn/papercrane-example' })
      case '/cgi-bin/material/add_material':
        return Response.json({ media_id: 'cover-ID' })
      case '/cgi-bin/draft/add':
        content = JSON.parse(options.body).articles[0].content
        return Response.json({ media_id: 'mock-draft-ID' })
      default:
        assert.fail('unexpected API call')
    }
  })
  await client.sync(stored, input)
  assert.match(content, /mmbiz\.qpic\.cn\/papercrane-example/)
  assert.ok(
    content.includes(art.maker) && content.includes(art.link) && content.includes(stockLicenses[art.license]),
  )
  assert.equal((content.match(/CC BY-SA 3.0/g) ?? []).length, 1)
  assert.ok(content.includes('Ubuntu Kylin community contributors'))
  assert.doesNotMatch(content, /data:image|credits=|\/editorial\/full\//)
})

test('swipe sets flatten for draft sync with all image positions, captions and commercial credits', async () => {
  const art = [...stockIndex.values()].find((a) => a.license.startsWith('CC-BY-'))
  const storage = {
    ...draft,
    body: bodyOf([
      para('开头'),
      {
        type: 'photoSet',
        attrs: { layout: 'swipe', ratio: '4:3' },
        content: [
          { type: 'image', attrs: { src: img, alt: '花开', credits: [art], caption: '第一天，花开。' } },
          { type: 'image', attrs: { src: '/art/hill.jpg', alt: '山谷', caption: '第二天，抵达山谷。' } },
        ],
      },
      para('后来'),
    ]),
  }
  let upload = 0,
    content = ''
  const client = createWeChat(env, async (url, opts) => {
    if (url.pathname.endsWith('stable_token'))
      return Response.json({ access_token: 'example-token', expires_in: 7200 })
    if (url.pathname.endsWith('uploadimg'))
      return Response.json({ url: 'https://mmbiz.qpic.cn/test-' + ++upload })
    if (url.pathname.endsWith('add_material')) return Response.json({ media_id: 'cover' })
    assert.equal(url.pathname, '/cgi-bin/draft/add')
    content = JSON.parse(opts.body).articles[0].content
    return Response.json({ media_id: 'draft-42' })
  })
  await client.sync(storage, { ...input, images: [img, img] })
  assert.equal(upload, 2)
  assert.match(content, /开头.*test-1.*第一天，花开。.*test-2.*第二天，抵达山谷。.*CC BY.*后来/s)
  assert.doesNotMatch(content, /overflow-x|scroll-snap|data:image|\/art\/|左右滑动/)
})
