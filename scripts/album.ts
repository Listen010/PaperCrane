// Export the same audited, bundled collection as a server-free reference.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { zipSync, type Zippable } from 'fflate'
import { localCards, mediumLabels } from '../src/inspiration/match'
import { sourceNames, pageOf } from '../src/inspiration/sources'
import { creditInfo, isEditorial, stockLicenses } from '../src/inspiration/stock'
import { drawScene } from '../src/inspiration/scenes'

const version = JSON.parse(await readFile('package.json', 'utf8')).version
const prefix = 'PaperCrane-' + version + '-gallery'
const destination = resolve(process.argv[2] || 'release')
const files: Zippable = {}
const index: object[] = []
const add = async (name: string, data?: string) => {
  const buf = data === undefined ? await readFile('public/' + name) : Buffer.from(data, 'utf8')
  files[prefix + '/' + name] = [buf, { level: name.endsWith('.jpg') ? 0 : 7 }]
}
for (const file of ['LICENSE', 'NOTICE']) await add(file, await readFile(file, 'utf8'))
for (const folder of ['open', 'editorial']) await add(folder + '/CREDITS.txt')
await add('editorial/SCENES.json')
const themes: Record<string, RegExp> = {
  节气节日:
    /中秋|端午|春节|过年|元宵|腊八|新年|佳节|节日|清明|小寒|大寒|立春|春分|谷雨|立夏|芒种|夏至|小暑|立秋|秋分|立冬|大雪|冬至|灯笼|七夕|教师节|儿童节|母亲节|父亲节|重阳|庆祝/,
  科技: /芯片|互联网|科技|计算机|程序员|机器人|数码|科研|人工智能|编程|航天|数字化|手机|硬件|实验室|电力|智能制造/,
  职场: /工作|上班|书桌|会议|团队|协作|办公|招聘|简历|效率|职场|计划|时间管理|数据分析|金融|创业|商业|写作|编辑|新媒体|电商/,
  教育亲子:
    /孩子|亲子|父亲|母亲|家庭|儿童|宝宝|教育|学习|学校|读书|考试|大学|书籍|阅读|图书|校园|毕业|书架|课堂/,
  生活美食:
    /餐饮|家常菜|蛋糕|食品|美食|茶叶|茶杯|饮茶|泡茶|咖啡|菜市|早餐|厨房|水果|蔬菜|火锅|主食|面包|饮品|甜品|点心|下厨|甜食|糕点/,
  运动健康:
    /健康|正念|生活方式|冥想|心理|医疗|科普|药物|养生|身体|健身|体育|骑行|运动|跑步|球场|球赛|篮球|足球|游泳|睡眠|焦虑|减压|徒步|医院|养老/,
  城市出行:
    /城市|街道|街景|火车|旅游|飞机|汽车|地标|建筑|古镇|旅行|桥梁|地铁|公路|故宫|高铁|巴士|车站|小镇|铁路|都市|夜景|社区/,
  山河风光:
    /湖|山峰|山脉|山水|山林|风景|大海|海湾|海岸|海滩|海边|天空|云层|日出|日落|夕阳|晚霞|江河|河流|雨后|草原|田野|春耕|雪景|瀑布|乡村/,
  花鸟动物:
    /花朵|鲜花|花卉|花园|花海|花开|樱花|荷花|梅花|植物|昆虫|动物|熊猫|猫咪|狗狗|宠物|鸟类|小鸟|海鸥|白鹭|蝴蝶|鲸鱼|小鹿|蜜蜂|绿植|树林/,
  文化艺术:
    /文化|写生|艺术|绘画|书法|博物馆|毛笔|手艺|剪纸|古代|文物|瓷器|陶瓷|音乐|国画|传统|水墨|明月|中式|国风|水彩|织物|油画|舞台/,
}
const highlights = [
  '山谷中的黎明',
  '樱花树下',
  '围坐吃火锅',
  '雨后草原',
  '奔向终点',
  '一杯拿铁',
  '家门口的服务站',
  '灯笼高挂',
  '明月',
  '梦想家',
  '健康随访记录',
  '红墙上的初雪',
  '深夜的代码',
  '水墨',
  '退休后的午茶',
  '竹林里的大熊猫',
  '粽叶飘香',
  '春耕',
  '林深见鹿',
  '高铁站的行李箱',
  '烘焙咖啡豆',
  '一份简历，新的开始',
  '纸上山水',
  '芦苇草',
]
const order = (label: string, key: string) => {
  const i = highlights.indexOf(label)
  if (i >= 0) return i - highlights.length
  let h = 531
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}
for (const card of [...localCards].sort((a, b) => order(a.label, a.key) - order(b.label, b.key))) {
  const { source: a, key, label, medium, tags } = card
  const studio = a.provider === 'studio'
  const file = studio
    ? 'studio/' + a.id + '.svg'
    : (isEditorial(a) ? 'editorial/full/' : 'open/') + key + '.jpg'
  const thumb = file.replace('editorial/full/', 'editorial/thumb/')
  if (!/^(?:open|studio|editorial\/full)\/[a-z0-9_\.:-]+\.(?:jpg|svg)$/i.test(file) || file.includes('..'))
    throw Error('无效图像名')
  const drawing = studio ? drawScene(a.id) : undefined
  await add(file, drawing)
  if (file !== thumb) await add(thumb)
  const credit = isEditorial(a)
    ? creditInfo(a)
    : [
        '《' + a.title + '》 ' + a.maker,
        sourceNames[a.provider] + ' · ' + pageOf(a),
        'CC0 · ' + stockLicenses.CC0,
      ].join('\n')
  const subject = tags.join(' ')
  index.push({
    label,
    provider: a.provider,
    origin: sourceNames[a.provider],
    kind: mediumLabels[medium],
    maker: a.maker,
    license: a.license,
    link: pageOf(a),
    terms: stockLicenses[a.license],
    credit,
    tags,
    topics: Object.keys(themes).filter((v) => themes[v].test(subject)),
    file,
    thumb,
    drawing: drawing && 'data:image/svg+xml;base64,' + Buffer.from(drawing).toString('base64'),
    date: a.checked,
  })
}
const page = await readFile('scripts/album.html', 'utf8')
const json = JSON.stringify({ version, items: index, topics: Object.keys(themes) }).replace(/</g, '\\u003c')
if (!page.includes('@@CATALOG@@')) throw Error('缺少图册数据位置')
await add(
  'index.html',
  page.replace('@@CATALOG@@', () => json),
)
const zip = zipSync(
  files,
  process.env.SOURCE_DATE_EPOCH ? { mtime: Number(process.env.SOURCE_DATE_EPOCH) * 1000 } : {},
)
await mkdir(destination, { recursive: true })
await writeFile(join(destination, prefix + '.zip'), zip)
console.log(prefix + '.zip · ' + index.length + ' 张 · ' + (zip.length / 1024 / 1024).toFixed(1) + ' MiB')
