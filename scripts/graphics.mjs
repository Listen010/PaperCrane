// Regenerate the offline Chinese illustration set from pinned npm packages.
// This script runs at release time, never inside the editor or the B/S server.
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const require = createRequire(import.meta.url)
const park = require('@icon-park/svg')
const metadata = require('@icon-park/svg/icons.json')
const read = (path) => readFile(path, 'utf8')
const root = 'src/inspiration/'
const providers = {
  iconpark: ['@icon-park/svg', '1.4.2', 'Apache-2.0', 'https://iconpark.oceanengine.com/'],
  tdesign: ['tdesign-icons-svg', '0.4.8', 'MIT', 'https://tdesign.tencent.com/icons'],
}
const notices = []
for (const [name, version, license, url] of Object.values(providers)) {
  const dir = 'node_modules/' + name + '/'
  const pkg = JSON.parse(await read(dir + 'package.json'))
  if (pkg.name !== name || pkg.version !== version || pkg.license !== license)
    throw Error('请先核对新版本的图形许可 ' + name)
  const legal = await read(dir + 'LICENSE')
  if (legal.length < 900 || !legal.includes(license === 'MIT' ? 'MIT License' : 'Apache License'))
    throw Error('未找到许可证')
  notices.push(
    [
      name + '@' + version + ' · ' + license,
      url,
      pkg.repository.url,
      'Modified by PaperCrane Contributors. Selected, normalized and recolored for locally rendered compositions. See credits.txt for the motifs actually used.',
      legal,
    ].join('\n'),
  )
}
const groups = {
  食品: '美食',
  天气: '自然',
  '能源 & 生命': '自然',
  动物: '萌宠',
  生活: '日常',
  交通旅游: '出行',
  建筑: '城市',
  体育运动: '运动',
  多媒体音乐: '文娱',
  时间日期: '节日',
  '测量 & 试验': '科普',
}
const chosen = {
  节日: 'red-envelope red-envelopes gift gift-bag gift-box fireworks christmas-tree crown crown-two crown-three birthday-cake mail envelope envelope-one sun moon heart like love-and-help diamond diamond-necklace pinwheel',
  科技: 'chip cpu computer robot robot-one robot-two code-laptop laptop-computer laptop-one phone headset headphone-sound keyboard keyboard-one camera camera-two rocket planet earth drone drone-one data-display microscope experiment experiment-one pad',
  阅读: 'book book-one book-open bookshelf bookmark bookmark-one read-book parenting-book desk-lamp desk-lamp-one school classroom bachelor-cap bachelor-cap-one pencil write pen pen-tool brush newspaper backpack brain',
  职场: 'briefcase calculator calculator-one folder folder-open document certificate chart-line chart-pie chart-histogram cooperation broadcast communication microphone comment comments message loud-sound broadcast-radio mail-edit notebook people-group planner',
  日常: 'hat scarf high-heeled-shoes clothes-sweater full-dress-longuette clothes-windbreaker shopping shopping-cart baby-bottle baby-car-seat baby-app bike car subway camera-one bag handbag wallet umbrella',
  文娱: 'game-console game-console-one gamepad game-handle game-three',
}
const assign = new Map()
for (const [group, names] of Object.entries(chosen)) for (const id of names.split(' ')) assign.set(id, group)
const tdesign = {
  节日: 'gift=礼物 heart=爱心 star=星星 star-1=星饰 smile=笑脸 mail=来信 calendar=日历',
  科技: 'robot=机器人 robot-1=智能机器人 robot-2=机器助手 rocket=火箭 laptop=电脑 mobile=手机 mouse=鼠标 lightbulb=灯泡 lightbulb-circle=灵感 ai-education=智能教育 terminal=终端',
  阅读: 'education=教育 book-open=翻开的书 book=图书 pen-quill=羽毛笔 pen-brush=毛笔 pen=笔 bookmark=书签 ai-book-open=智能阅读 translate=翻译笔记',
  自然: 'cloudy-sunny=多云 cloudy-day=云隙日光 cloudy-rain=阵雨 cloud=云朵 cloudy-night=云月 rain-light=小雨 rain-heavy=大雨 rainbow=彩虹 moon=月亮 moon-rising=月升 moon-fall=月落 snowflake=雪花 sun-rising=日出 sun-fall=日落 sunny=太阳 forest=森林 thunder=闪电',
  城市: 'city-ancient=古城 city-ancient-1=城楼 city-ancient-2=旧城 city=都市 houses=民居 houses-1=住宅 houses-2=街区 tower-clock=钟楼 tower=高塔 town=小镇 lighthouse=灯塔 lighthouse-1=海边灯塔 teahouse=茶室 shop=商店 shop-2=小店 temple=古建',
  美食: 'rice-ball=饭团 lemon=柠檬 lemon-slice=柠檬片 tea=茶盏 watermelon=西瓜 bean=豆子 cabbage=卷心菜 chinese-cabbage=白菜 pear=梨 peach=桃子 shrimp=虾 sandwich=三明治 hamburger=汉堡 sausage=香肠 meat-pepper=辣椒 corn=玉米 tomato=番茄 milk=牛奶 tangerinr=橘子',
  职场: 'chart-pie=饼图 chart-line-board=演示文稿 chart-line=趋势图 chart-bar=柱状图 chart-analytics=数据分析 chart-radar=雷达图 mind-map=思维导图 certificate=证书 user-business=商务 sticky-note=便利贴',
  文娱: 'film=电影 film-1=影片 theaters=影院 music=音乐 music-1=音符 music-2=乐曲 piano=钢琴 gamepad=游戏手柄 gamepad-1=游戏机 video-camera=摄像机 tv=电视 palette=调色板 palette-1=绘画',
  出行: 'earth=地球 map=地图 map-location=城市定位 map-route-planning=出行计划 flight-takeoff=起飞 flight-landing=降落 street-road=公路 traffic=交通 subway-line=地铁 ticket=车票 location=目的地',
  日常: 'wallet=钱包 home=居家 chat-heart=关心 chat=对话 pin=图钉 notification=铃铛 camera=照相机',
  萌宠: 'fish=小鱼 cat=猫咪',
}
// Use a strict SVG subset even for the vetted releases. No scripts, styles,
// active content, remote resources, 'use', arbitrary XML or embedded HTML.
function shapes(svg, provider) {
  const body = svg
    .slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'))
    // Some exports wrap the entire 48×48 viewBox in an identical clipping
    // rectangle with a randomized id. Remove only this redundant full clip.
    .replace(
      /^<g clip-path="url\(#(icon-[a-f0-9]+)\)">([\s\S]+)<\/g><defs><clipPath id="\1"><rect width="48" height="48" fill="#778899"\/><\/clipPath><\/defs>$/,
      '$2',
    )
    .replace(/ id="[^"]*"/g, '')
    .replace(/[\r\n]/g, '')
    .replaceAll('currentColor', '#112233')
    .replaceAll('transparent', '#445566')
  const tags = body.match(/<\/?(?:g|path|rect|circle|ellipse|line|polygon|polyline)\b[^<>]*>/g)
  if (!tags || body.replace(/\s/g, '') !== tags.join('').replace(/\s/g, '') || body.length > 12000) return
  for (const tag of tags) {
    if (
      !/^<\/?(?:g|path|rect|circle|ellipse|line|polygon|polyline)(?:\s+(?:fill|fill-rule|fill-opacity|clip-rule|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-miterlimit|stroke-opacity|stroke-dasharray|stroke-dashoffset|opacity|transform|d|x|y|x1|x2|y1|y2|r|rx|ry|cx|cy|points|width|height)="[A-Za-z0-9 .,+()#-]+")*\s*\/?>$/.test(
        tag,
      ) ||
      /url\(|javascript/i.test(tag)
    )
      return
  }
  return provider === 'tdesign' ? '<g transform="scale(2)">' + body + '</g>' : body
}
const catalog = [],
  layers = {}
function add(provider, id, title, group, maker, tags, svg) {
  if (!/^[a-z][a-z0-9-]{0,50}$/.test(id) || !title || !group || !maker) throw Error('Bad icon ' + id)
  const body = shapes(svg, provider)
  if (!body) return
  const key = provider + '-' + id
  if (layers[key]) throw Error('Duplicate ' + key)
  catalog.push([provider, id, title, group, maker, tags])
  layers[key] = body
}
for (const { name: id, title, categoryCN, author, tag } of metadata) {
  const group = id.endsWith('-zodiac') ? '节日' : assign.get(id) || groups[categoryCN]
  if (
    !group ||
    categoryCN === '品牌' ||
    /精灵球|小度|死亡之星|军舰|病毒|核电|监狱|枪|牌照|白酒|可乐|主机手柄|AirPods|iMac|任天堂|高脚杯裂开|苹果手机/.test(
      title,
    ) ||
    /logo|airpods|pok[eé]|gopro|brand|apple-watch|iwatch|iphone|ipad|nintendo/.test(id)
  )
    continue
  const key = id
    .split('-')
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join('')
  if (typeof park[key] !== 'function') continue
  const svg = park[key]({
    theme: 'multi-color',
    size: 48,
    strokeWidth: 2.4,
    fill: ['#112233', '#445566', '#778899', '#aabbcc'],
  })
  add(
    'iconpark',
    id,
    title.replace(/(\D)\d$/, '$1'),
    group,
    author || 'IconPark',
    tag.filter((t) => t !== title).join(' '),
    svg,
  )
}
for (const [group, icons] of Object.entries(tdesign)) {
  for (const pair of icons.split(' ')) {
    const [id, title] = pair.split('=')
    const svg = await read('node_modules/tdesign-icons-svg/src/' + id + '.svg')
    add('tdesign', id, title, group, 'TDesign', '', svg)
  }
}
for (const p of Object.keys(providers)) {
  const count = catalog.filter((row) => row[0] === p).length
  if (count < 60) throw Error('Insufficient graphics ' + p + ' ' + count)
  console.log(p, count)
}
const file = JSON.stringify(layers)
const sha = createHash('sha256').update(file).digest('hex')
const note = '// Generated by npm run graphics. Modified SVG artwork, see public/graphics/LICENSES.txt.\n'
await mkdir('public/graphics', { recursive: true })
await writeFile('public/graphics/LICENSES.txt', notices.join('\n\n' + '='.repeat(75) + '\n\n'))
await writeFile(
  root + 'glyphs.ts',
  note +
    'export const glyphs: [string,string,string,string,string,string][] = ' +
    JSON.stringify(catalog) +
    '\n' +
    'export const atlasChecksum = ' +
    JSON.stringify(sha) +
    '\n',
)
await writeFile(root + 'layers.json', file + '\n')
await writeFile(
  root + 'legal.ts',
  note +
    'export const graphicLicenses=' +
    JSON.stringify(notices.join('\n\n' + '='.repeat(75) + '\n\n')) +
    '\n',
)
