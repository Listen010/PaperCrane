import { fonts } from '../content/themes'
import { cleanGraphic, design, glyphMap, palettes, type Graphic } from './graphic'
import { hashSeed, idOf, type Idea } from './compose'
import { subject } from './topics'
import { isPlatform } from './china'
import { assetKey } from './sources'

// Use an editorial label or the author’s own short subject, never a raw news title.
// A leading "+" selects TDesign. No network queries are constructed from text.
const motifs: [RegExp, string, number][] = [
  [/跨年|元旦|年末|年终|新年|来年/, 'fireworks +calendar gift-box fireworks', 0],
  [/春节|除夕|小年|年货|拜年|元宵/, 'red-envelopes fireworks chinese-pavilion +gift', 0],
  [/中秋|月亮|月色|月食/, '+moon-rising moon +moon +moon-fall', 6],
  [/端午|龙舟/, 'rowing +rice-ball', 2],
  [/七夕|情人节|婚礼|相处|心意|父亲|母亲/, '+heart heart envelope +chat-heart', 5],
  [/教师节|学习|阅读|写作|读书/, '+book-open +pen-quill read-book book-open', 2],
  [/考试|毕业|高考/, 'bachelor-cap +education write certificate', 1],
  [/人工智能|机器人/, 'robot-one +robot-1 robot-two +robot +robot-2', 1],
  [/开源|软件|编程/, 'code-laptop +terminal keyboard', 6],
  [/芯片/, 'cpu chip', 1],
  [/星空|航天|太空|探索/, 'rocket planet +rocket earth', 3],
  [/智能出行|新能源/, 'car green-new-energy', 2],
  [/消费电子|数字生活/, 'phone +mobile drone +laptop', 3],
  [/春运|高铁/, 'high-speed-rail train +ticket', 1],
  [/交通|地铁/, 'subway bus-two +subway-line bike', 1],
  [/博物馆|文博/, 'museum-one museum-two +temple', 6],
  [/传统文化|古城/, 'chinese-pavilion +city-ancient-1 +pen-brush', 0],
  [/假期|出游|漫游|旅行|旅游|国庆/, '+map-location hot-air-balloon +flight-takeoff +city-ancient', 2],
  [/徒步|户外|野营/, 'tent mountain +forest compass-one', 2],
  [/冰雪运动/, 'skiing-nordic skating hockey', 1],
  [/足球/, 'soccer soccer-one football', 2],
  [/篮球/, 'basketball basketball-stand play-basketball', 4],
  [/乒乓球/, 'tabletennis', 0],
  [/球场/, 'badminton volleyball tennis', 1],
  [/跑步|赛场|运动/, 'gold-medal sport torch +star', 4],
  [/天气/, '+cloudy-sunny +rainbow +cloudy-rain sunny', 1],
  [/下雪|雪景|小雪|大雪|小寒|大寒|冬至|立冬/, 'snowflake snow +snowflake', 1],
  [/花开|春分|立春|谷雨|惊蛰|植树/, 'blossom +forest bloom seedling', 2],
  [/夏至|小暑|大暑|立夏|荷花/, 'lotus +watermelon +sunny', 2],
  [/立秋|秋分|白露|寒露|霜降/, 'leaf +pear leaves', 4],
  [/宠物|养宠|动物/, 'cat panda +cat +fish', 7],
  [/影视|电影|综艺/, 'movie-board movie film +film +theaters', 3],
  [/音乐|听歌/, 'headset-one +music-1 piano record-disc', 3],
  [/游戏/, 'gamepad +gamepad-1 game-console', 3],
  [/摄影|相机/, 'camera +camera camera-two', 1],
  [/风味|美食|火锅/, 'hot-pot teapot +tea +rice-ball +shrimp', 4],
  [/茶器/, 'teapot +teahouse +tea', 2],
  [/穿搭/, 'hat clothes-sweater +shop-2', 5],
  [/居家/, 'sofa +home +houses-2', 2],
  [/消费体验/, 'shopping-cart +shop +wallet', 4],
  [/亲子|家庭/, 'parenting-book +heart +home', 5],
  [/求职|工作|职场/, 'briefcase +chart-line-board +user-business +chart-analytics', 6],
  [/开学|校园|儿童节/, 'backpack school +education classroom', 1],
  [/观察/, '+lightbulb +chat notebook +pen-quill', 6],
]
const defaults: Record<string, [string, number]> = {
  时令: ['+calendar envelope fireworks', 0],
  教育: ['+education backpack', 1],
  职场: ['briefcase +chart-bar', 6],
  自然: ['+forest +cloudy-day', 2],
  科技: ['cpu +robot', 1],
  文娱: ['movie-board +music', 3],
  生活: ['+home +tea', 2],
  体育: ['gold-medal sport', 4],
  阅读: ['+book-open +pen-quill', 6],
  出行: ['+map hot-air-balloon', 2],
  观察: ['+lightbulb', 6],
}
export function artFor(idea: Idea, date: string, variant = 0): Graphic | undefined {
  const target = idea.trend?.board === 'own' ? (subject(idea.name)?.[1] ?? idea.name) : idea.name
  const result = motifs.find(([match]) => match.test(target))
  const [keys, tint]: [string, number] = result
    ? [result[1], result[2]]
    : idea.trend
      ? defaults[idea.trend.category]
      : ['', 0]
  if (!keys) return
  const ids = keys
    .split(' ')
    .map((k) => glyphMap.get(k.startsWith('+') ? 'tdesign-' + k.slice(1) : 'iconpark-' + k))
    .filter((g) => !!g)
  if (!ids.length) return
  const seed = hashSeed(date + '-' + idOf(idea))
  const motif = ids[(seed + variant) % ids.length]
  return design(motif, (tint + variant) % palettes.length)
}
export function graphicFor(idea: Idea, date: string, variant: number) {
  if (isPlatform(idea.trend?.board) || idea.trend?.board === 'own') return artFor(idea, date, variant)
  // Preserve the existing lead image for the local calendar and saved presets.
  if (variant % 3 === 1) return artFor(idea, date, Math.floor(variant / 3))
}

type Atlas = Record<string, string>
let atlas: Promise<Atlas> | undefined
function load() {
  return (atlas ??= import('./layers.json')
    .then((m) => m.default as Atlas)
    .catch((e) => {
      atlas = undefined
      throw e
    }))
}

const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
const star = (x: number, y: number, r: number, fill: string) =>
  '<path fill="' +
  fill +
  '" transform="translate(' +
  x +
  ' ' +
  y +
  ') scale(' +
  r / 20 +
  ')" d="M0-20Q2-2 20 0Q2 2 0 20Q-2 2-20 0Q-2-2 0-20Z"/>'
function render(asset: Graphic, paths: string, side: boolean) {
  const [, ink, paper, mid, accent, light] = palettes[asset.tint]
  const colors = paths
    .replaceAll('#112233', ink)
    .replaceAll('#445566', mid)
    .replaceAll('#778899', ink)
    .replaceAll('#aabbcc', accent)
  const logo = (x: number, y: number, r: number) =>
    '<g fill="none" transform="translate(' +
    (x - r) +
    ' ' +
    (y - r) +
    ') scale(' +
    r / 24 +
    ')">' +
    colors +
    '</g>'
  const wrap = (width: number, height: number, body: string) =>
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '" viewBox="0 0 ' +
        width +
        ' ' +
        height +
        '">' +
        body +
        '</svg>',
    )
  if (asset.look === 'divider') {
    const rules = repeat(
      2,
      (i) =>
        '<g transform="translate(' +
        i * 1080 +
        ' 0) scale(' +
        (1 - 2 * i) +
        ' 1)"><path d="M93 57H414" stroke="' +
        mid +
        '" stroke-width="3" stroke-linecap="round"/>' +
        star(449, 57, 12, accent) +
        '</g>',
    )
    return wrap(1080, 114, rules + logo(540, 57, 47))
  }
  if (asset.look === 'sticker')
    return wrap(
      360,
      360,
      '<circle cx="180" cy="180" r="166" fill="' +
        paper +
        '"/><circle cx="180" cy="180" r="143" fill="' +
        light +
        '"/>' +
        logo(180, 180, 109) +
        star(297, 73, 20, accent) +
        star(56, 259, 16, mid),
    )
  const x = side ? 812 : 540
  const group = glyphMap.get(asset.provider + '-' + asset.id)!.group
  const type =
    group === '节日'
      ? 'festival'
      : ['科技', '职场', '阅读', '文娱'].includes(group)
        ? 'orbit'
        : ['自然', '萌宠', '城市', '出行'].includes(group)
          ? 'outdoors'
          : group === '运动'
            ? 'sport'
            : 'dining'
  let bg =
    '<defs><pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="1.5" fill="' +
    ink +
    '" opacity=".27"/></pattern></defs>'
  bg += '<rect width="1080" height="460" fill="' + paper + '"/>'
  const circle = (cx: number, y: number, r: number, color: string, opacity = 1) =>
    '<circle cx="' + cx + '" cy="' + y + '" r="' + r + '" fill="' + color + '" opacity="' + opacity + '"/>'
  const shape = (d: string, fill: string, opacity = 1) =>
    '<path d="' + d + '" fill="' + fill + '" opacity="' + opacity + '"/>'
  const line = (d: string, c: string, w = 2, opacity = 1) =>
    '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" opacity="' + opacity + '"/>'
  const pattern = 'url(#dots)'
  if (type === 'outdoors') {
    bg += circle(x + 190, 91, 64, accent)
    bg += shape('M0 285Q188 193 298 270T640 154Q804 55 1080 196V460H0Z', mid, 0.25)
    bg += shape('M0 328C260 441 392 157 615 273C821 379 870 146 1080 154V460H0Z', mid, 0.46)
    bg += shape('M0 461V349Q245 390 576 312T1080 289V460Z', mid, 0.82)
    bg += shape('M0 460V424C224 345 520 499 813 383T1080 362V460Z', ink)
    bg += shape('M0 460V330Q440 324 621 417L1080 328V460Z', pattern)
    bg += repeat(6, (i) => line('M' + (x - 342 + i * 14) + ' ' + (86 + i * 4) + 'q36 -6 71 0', light, 2))
    bg += line('M' + (x - 295) + ' 150q19 -1 23 8q7 -13 23 -14m20 1q10 0 13 5q3 -8 15 -10', ink, 3)
  } else if (type === 'festival') {
    bg += circle(x, 227, 272, mid, 0.18) + circle(x, 227, 240, pattern)
    bg += repeat(
      24,
      (i) =>
        '<path transform="translate(' +
        x +
        ' 227) rotate(' +
        i * 15 +
        ')" fill="' +
        mid +
        '" opacity=".2" d="M0 0L-14-362 14-362Z"/>',
    )
    bg += repeat(
      2,
      (n) =>
        '<g transform="translate(' +
        1080 * n +
        ' 0) scale(' +
        (1 - n * 2) +
        ' 1)">' +
        circle(70, 435, 165, mid) +
        circle(234, 525, 191, mid) +
        circle(73, 434, 135, ink, 0.76) +
        line('M0 393Q77 348 111 398Q188 352 250 405L317 405', light, 3, 0.77) +
        line('M81 0V120', ink) +
        circle(81, 122, 17, accent) +
        circle(81, 144, 8, mid) +
        '</g>',
    )
  } else if (type === 'orbit') {
    bg +=
      circle(x + 150, 415, 305, mid, 0.26) +
      circle(x + 138, 388, 264, pattern) +
      circle(x - 148, 43, 162, mid, 0.43)
    bg += repeat(
      2,
      (i) =>
        '<ellipse cx="' +
        x +
        '" cy="230" rx="' +
        (399 + i * 97) +
        '" ry="' +
        (122 + i * 32) +
        '" transform="rotate(-18 ' +
        x +
        ' 230)" fill="none" stroke="' +
        ink +
        '" opacity=".65" stroke-width="2"/>',
    )
    bg += circle(x - 257, 206, 34, accent) + circle(x + 220, 307, 16, ink)
    bg += repeat(11, (i) => line('M' + (x - 491 + i * 16) + ' 360l85 -150', ink, 2, 0.17))
  } else if (type === 'sport') {
    bg += shape('M0 370L1080 20V170L0 460Z', accent) + shape('M0 460L1080 88V460Z', mid)
    bg += shape('M200 460L1080 234V460Z', ink) + shape('M0 355L1080 15V130L0 449Z', pattern)
    bg += repeat(10, (i) => line('M0 ' + (250 + i * 8) + 'L720 ' + (i * 8 - 50), ink, 2, 0.32))
    bg += repeat(5, (i) => line('M436 ' + (454 + i * 13) + 'L1110 ' + (233 + i * 13), light, 3, 0.8))
  } else {
    bg += circle(x - 207, 40, 192, accent, 0.63) + circle(x + 260, 285, 241, mid, 0.68)
    bg += circle(x + 259, 285, 218, pattern)
    bg += shape('M0 333Q84 281 222 361T526 380T858 345T1080 307V460H0Z', ink, 0.86)
    bg += repeat(18, (i) => line('M' + i * 68 + ' 350l75 120', light, 2, 0.21))
  }
  if (side)
    bg +=
      '<defs><linearGradient id="left"><stop stop-color="' +
      paper +
      '"/><stop offset=".75" stop-color="' +
      paper +
      '" stop-opacity=".97"/><stop offset="1" stop-color="' +
      paper +
      '" stop-opacity="0"/></linearGradient></defs><path fill="url(#left)" d="M0 0H666V460H0Z"/>'
  const badge =
    circle(x + 9, 241, 173, ink, 0.87) +
    circle(x, 227, 173, light) +
    '<circle cx="' +
    x +
    '" cy="227" r="160" fill="none" stroke="' +
    ink +
    '" opacity=".25" stroke-width="2"/>' +
    logo(x, 226, 115) +
    star(x + 150, 97, 32, accent) +
    star(x - 154, 345, 22, mid) +
    star(x - 204, 309, 14, ink) +
    star(x + 193, 137, 12, ink)
  return wrap(1080, 460, bg + badge)
}
const memo = new Map<string, string>()
export async function artwork(asset: Graphic, side = false) {
  if (!cleanGraphic(asset)) throw Error('无法核对图形许可')
  const id = assetKey(asset) + (side ? '/cover' : '')
  const cached = memo.get(id)
  if (cached) return cached
  const paths = (await load())[asset.provider + '-' + asset.id]
  if (!paths) throw Error('未找到所选的本地图形')
  const src = render(asset, paths, side)
  if (memo.size >= 120) memo.delete(memo.keys().next().value!)
  memo.set(id, src)
  return src
}
export async function inlineGraphic(asset: Graphic, title = '') {
  const img = new Image()
  const text = asset.look === 'picture' ? Array.from(title.trim()).slice(0, 32).join('') : ''
  img.src = await artwork(asset, !!text)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const g = canvas.getContext('2d')!
  g.drawImage(img, 0, 0)
  if (text) {
    const [, ink, , mid] = palettes[asset.tint]
    const letters = Array.from(text)
    const lines =
      letters.length <= 8
        ? [text]
        : [
            letters.slice(0, Math.ceil(letters.length / 2)).join(''),
            letters.slice(Math.ceil(letters.length / 2)).join(''),
          ]
    let size = 106
    g.textBaseline = 'middle'
    do {
      g.font = 'bold ' + size + 'px ' + fonts.sans
      if (lines.every((l) => g.measureText(l).width < 512)) break
      size -= 2
    } while (size >= 28)
    g.fillStyle = mid
    g.fillRect(65, 210 - (lines.length * size * 1.26) / 2, 59, 7)
    g.fillStyle = ink
    for (const [i, line] of lines.entries())
      g.fillText(line, 62, 252 + (i - (lines.length - 1) / 2) * size * 1.26, 515)
  }
  return canvas.toDataURL(asset.look === 'picture' ? 'image/jpeg' : 'image/png', 0.95)
}
