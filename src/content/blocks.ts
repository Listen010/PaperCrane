import { divider, imageNode, para, quoteNode, text, titleNode, type Node } from './article'
import { headings, quotes, rules } from './themes'
export const paragraphVariants = {
  intro: '导语文字',
  note: '浅色正文',
  box: '描边正文',
  pull: '居中金句',
  caption: '图片说明',
  tip: '虚线提示',
  sign: '右侧署名',
  tag: '关注标签',
}
export function table(rows: Node[][][], grid = false, header = false): Node {
  return {
    type: 'table',
    attrs: { variant: grid ? 'grid' : null },
    content: rows.map((cells, i) => ({
      type: 'tableRow',
      content: cells.map((content) => ({ type: header && !i ? 'tableHeader' : 'tableCell', content })),
    })),
  }
}
const art = (name: string) => imageNode('/art/' + name + '.jpg', name)
export function layouts() {
  return [
    {
      name: '图文并排',
      label: '左图右文',
      kind: 'left',
      content: [
        table(
          [[[art('hill')], [para('山里的第一天', 'intro'), para('点击文字开始编辑，选中图片即可替换。')]]],
          true,
        ),
      ],
    },
    {
      name: '文左图右',
      label: '左文右图',
      kind: 'right',
      content: [table([[[para('与海风相遇', 'intro'), para('把故事写在这里。')], [art('sea')]]], true)],
    },
    {
      name: '并排双图',
      label: '双图拼接',
      kind: 'pair',
      content: [table([[[art('sea')], [art('hill')]]], true)],
    },
    {
      name: '三图布局',
      label: '三列相册',
      kind: 'trio',
      content: [table([[[art('bloom')], [art('orange')], [art('tea')]]], true)],
    },
    {
      name: '四宫格',
      label: '四格画廊',
      kind: 'grid',
      content: [
        table(
          [
            [[art('hill')], [art('sea')]],
            [[art('dusk')], [art('snow')]],
          ],
          true,
        ),
      ],
    },
    {
      name: '图片与图注',
      label: '附注大图',
      kind: 'caption',
      content: [art('ink'), para('图 / 在此填写图片说明', 'caption')],
    },
    {
      name: '双栏对照',
      label: '左右对比',
      kind: 'compare',
      content: [
        table(
          [
            [
              [para('方案一', 'intro'), para('第一栏内容')],
              [para('方案二', 'intro'), para('第二栏内容')],
            ],
          ],
          true,
        ),
      ],
    },
    {
      name: '活动信息',
      label: '活动信息',
      kind: 'events',
      content: [
        titleNode('活动详情'),
        table(['时间', '地点', '报名方式'].map((t) => [[para(t, 'intro')], [para('点击填写')]])),
      ],
    },
    {
      name: '表格',
      label: '数据表格',
      kind: 'table',
      content: [
        table(
          [
            ['项目', '数量', '备注'],
            ['示例一', '12', '说明'],
            ['示例二', '30', '说明'],
          ].map((r) => r.map((t) => [para(t)])),
          false,
          true,
        ),
      ],
    },
    {
      name: '问答',
      label: '对话问答',
      kind: 'qa',
      content: [titleNode('Q  从哪里开始？', 3), quoteNode('A  在这里输入回答。', 'tint')],
    },
    {
      name: '时间轴',
      label: '活动流程',
      kind: 'timeline',
      content: ['09:00　现场签到', '10:00　主题分享', '11:00　自由交流'].flatMap((t) => [
        titleNode(t, 3, 'line'),
        para('在这里补充详细安排。'),
      ]),
    },
    {
      name: '引导关注',
      label: '文末关注',
      kind: 'footer',
      content: [divider('end'), para('喜欢这篇文章，欢迎分享', 'pull'), para('关注我们 · 见字如面', 'tag')],
    },
  ]
}
export const styles = { 标题: headings, 正文: paragraphVariants, 引用: quotes, 分割线: rules }
export type StyleType = keyof typeof styles
export function sampleStyle(type: StyleType, variant: string, value?: string): Node {
  if (type === '标题') return titleNode(value ?? '章节小标题', 2, variant)
  if (type === '引用') return quoteNode(value ?? '在此写下一段值得记住的话。', variant)
  if (type === '分割线') return divider(variant)
  return para(
    value ??
      (
        {
          intro: '写在故事开始之前',
          pull: '在山野，遇见自己',
          sign: '图文 / 作者署名',
          caption: '图 / 在这里填写图片说明',
          tag: '关注我们',
        } as Record<string, string>
      )[variant] ??
      '在这里输入一段正文，文字将随全文主题一起换色。',
    variant,
  )
}
export function styleSelection(current: Node, type: StyleType, variant: string): Node | undefined {
  const inner = current.type === 'blockquote' && current.content?.length === 1 ? current.content[0] : current
  if (type === '分割线') return current.type === 'horizontalRule' ? divider(variant) : undefined
  if (!inner || !['paragraph', 'heading'].includes(inner.type ?? '')) return
  const children = inner.content?.length ? inner.content : [text(type === '标题' ? '小标题' : '点击编辑文字')]
  if (type === '引用')
    return { type: 'blockquote', attrs: { variant }, content: [{ type: 'paragraph', content: children }] }
  return {
    type: type === '标题' ? 'heading' : 'paragraph',
    attrs: { ...(type === '标题' ? { level: 2 } : {}), variant },
    content: children,
  }
}
