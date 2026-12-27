import { writeFileSync } from 'node:fs'
import { byTheme, type Layout } from '../src/content/themes'
import { bodyOf, divider, imageNode, para, quoteNode, titleNode, type Node } from '../src/content/article'
function tpl(name: string, id: string, extra: Partial<Layout>, title: string, content: Node[]) {
  const cover = byTheme(id).art
  return {
    name,
    cover,
    settings: { ...byTheme(id).settings, ...extra },
    sample: { title, author: '', date: '', body: bodyOf([imageNode(cover, name), ...content]) },
  }
}
function pack(name: string, id: string, templates: unknown[], images: unknown[], blocks: unknown[]) {
  writeFileSync(
    'examples/materials/' + id + '.json',
    JSON.stringify(
      {
        format: 'papercrane-pack',
        id,
        version: 1,
        name,
        license: 'Apache-2.0',
        author: '纸鹤排版贡献者',
        templates,
        images,
        blocks,
      },
      null,
      2,
    ) + '\n',
  )
}
pack(
  '四时来信 · 冬日特辑',
  'four-seasons',
  [
    tpl(
      '冬日读书会',
      'snow',
      { heading: 'stroke', accent: '#446183', font: 'serif' },
      '围炉读书会，邀你共读一封冬日来信',
      [
        para('把周末的一个下午留给阅读。带一本喜欢的书，来窗边坐坐。', 'intro'),
        titleNode('本期共读'),
        para('在这里填写书名、作者和分享理由。'),
        quoteNode('请在此填写有授权的书摘，并注明出处。', 'card'),
        titleNode('相聚时间'),
        para('请填写活动日期、地点和报名方式。', 'note'),
        divider('star'),
        para('欢迎转发给想一起读书的朋友。', 'caption'),
      ],
    ),
    tpl(
      '新岁寄语',
      'red',
      { heading: 'center', accent: '#ae322c', quote: 'card', font: 'serif', tracking: 1 },
      '新的一年，愿每次出发都有回响',
      [
        para('把过去一年最值得记住的事，写成一封送给自己的信。'),
        titleNode('想要珍藏的瞬间'),
        para('请填写你的故事。'),
        titleNode('寄给明年的自己'),
        quoteNode('写下一件最想做到的小事。'),
        divider('dots'),
        para('新年快乐', 'pull'),
      ],
    ),
  ],
  [
    { name: '冬日木屋', src: '/art/snow.jpg' },
    { name: '红灯笼', src: '/art/red.jpg' },
  ],
  [
    {
      name: '读书卡片',
      content: [titleNode('本期书单', 2, 'line'), quoteNode('书名 · 作者 · 推荐语', 'card')],
    },
    {
      name: '节日落款',
      content: [divider('star'), para('岁岁平安，常有欢喜', 'pull'), para('图文 / 作者署名', 'sign')],
    },
  ],
)
pack(
  '运营小组 · 每周必备',
  'team-weekly',
  [
    tpl(
      '团队周报',
      'data',
      { heading: 'badge', accent: '#165491', numbering: 'decimal', radius: 5 },
      '这一周，我们一起完成了什么',
      [
        para('请用一句话概括本周的关键进展。', 'intro'),
        titleNode('重要进展'),
        para('请填写项目名称、进展和完成时间。'),
        titleNode('数据回顾'),
        quoteNode('在这里填写可公开的数据和统计口径。'),
        titleNode('下周计划'),
        para('请填写下一步工作与对接方式。'),
        divider('hair'),
        para('本期编辑 / 作者署名', 'sign'),
      ],
    ),
    tpl(
      '社群招募',
      'orange',
      { accent: '#ba5b25', heading: 'marker', quote: 'tint' },
      '周末市集，等你来开张',
      [
        para('带上你的好东西，为周末街角增加一点新鲜感。'),
        titleNode('招募对象'),
        para('请填写摊主类型与报名要求。'),
        titleNode('时间和地点'),
        para('时间、地点、交通提示', 'note'),
        titleNode('如何参与'),
        para('在此填写报名链接，或插入报名二维码。'),
        divider('end'),
      ],
    ),
  ],
  [],
  [
    {
      name: '本周重点',
      content: [titleNode('本周重点', 2, 'badge'), para('用简洁的语言介绍一项重要进展。', 'note')],
    },
    { name: '招募提示', content: [para('报名方式', 'tag'), para('请在这里填写联系信息。', 'caption')] },
  ],
)

pack(
  '填空即用 · 常用通知与专栏',
  'quick-notices',
  [
    tpl(
      '线下活动邀请',
      'orange',
      { heading: 'circle', accent: '#b54a0b', titleAlign: 'center' },
      '{{活动名称}}，等你来参加',
      [
        para('把{{活动时间}}留给一场见面吧。', 'intro'),
        titleNode('这次一起做什么'),
        para('{{活动内容}}'),
        titleNode('相聚指南'),
        para('时间　{{活动时间}}', 'note'),
        para('地址　{{活动地点}}', 'note'),
        titleNode('如何参加'),
        para('{{报名方式}}'),
        divider('star'),
        para('{{主办方}}', 'sign'),
      ],
    ),
    tpl(
      '学校家长通知',
      'book',
      { heading: 'line', accent: '#136579', numbering: 'none' },
      '{{学校名称}} · {{事项}}通知',
      [
        para('各位家长，您好！'),
        para('关于{{事项}}，请您留意以下安排。'),
        titleNode('时间与地点'),
        para('{{时间}}　{{地点}}', 'note'),
        titleNode('请提前准备'),
        para('{{准备事项}}'),
        quoteNode('如需帮助，请联系{{联系人}}。', 'card'),
        divider('hair'),
        para('{{学校名称}}', 'sign'),
        para('{{发布日期}}', 'sign'),
      ],
    ),
    tpl(
      '产品更新日志',
      'orbit',
      { heading: 'badge', accent: '#5c43b9', numbering: 'decimal' },
      '{{产品名称}} {{版本}} 更新了什么',
      [
        para('{{一句话概括}}', 'intro'),
        titleNode('这次的新功能'),
        para('{{新增功能}}'),
        titleNode('体验改进'),
        para('{{优化内容}}'),
        titleNode('怎样升级'),
        para('{{升级方式}}', 'note'),
        divider('dots'),
        para('你希望{{产品名称}}下一版增加什么？欢迎留言。', 'pull'),
      ],
    ),
    tpl(
      '每月好书推荐',
      'tea',
      { heading: 'dot', accent: '#85502d', titleAlign: 'center', numbering: 'none', titleFont: 'serif' },
      '{{月份}}书单｜《{{书名}}》',
      [
        para('本期由{{推荐人}}选书。', 'caption'),
        titleNode('和这本书相遇'),
        para('{{选书缘由}}'),
        quoteNode('{{阅读感受}}', 'card'),
        titleNode('留给读者的问题'),
        para('{{讨论话题}}'),
        divider('leaf'),
        para('下一本，想读什么？', 'pull'),
        para('第 {{期数}} 期 · {{推荐人}}', 'sign'),
      ],
    ),
  ],
  [],
  [
    {
      name: '活动报名卡',
      content: [
        titleNode('报名通道', 2, 'line'),
        para('截止时间　{{截止时间}}', 'note'),
        para('报名方式　{{报名方式}}', 'box'),
      ],
    },
    { name: '统一署名', content: [divider('hair'), para('文字 / {{作者}}　编辑 / {{编辑}}', 'sign')] },
  ],
)
