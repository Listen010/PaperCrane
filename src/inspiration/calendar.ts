import { Solar } from 'lunar-typescript'
import { day, isoDay, type Collection } from './sources'

export type EventType = '节气' | '节日' | '选题'
export type Moment = {
  when: string
  tag: EventType
  name: string
  theme: string
  image: Collection
  line: string
}
type Motif = [name: string, theme: string, image: Collection, line: string]

// Editorial dates, never used to infer the State Council holiday or make-up work schedule.
const fixed: Record<string, Motif> = {
  '01-01': ['元旦', 'red', 'festive', '把新年的第一缕光，留给一件一直想做的小事。'],
  '02-14': ['情人节', 'bloom', 'rose', '喜欢藏在每天都愿意重复的小事里。'],
  '03-08': ['妇女节', 'bloom', 'magnolia', '写下她的名字，听她讲自己的选择。'],
  '03-12': ['植树节', 'hill', 'pine', '这一棵树，会成为谁夏日的阴凉？'],
  '03-15': ['消费者权益日', 'tower', 'book', '把每个决定背后的信息说清楚。'],
  '03-22': ['世界水日', 'sea', 'river', '追一滴水的来路，也看看它将流向哪里。'],
  '04-22': ['世界地球日', 'hill', 'crane', '从每天走过的一小片土地，重新认识地球。'],
  '04-23': ['世界读书日', 'book', 'book', '一本书，两个人，交换一页折过角的故事。'],
  '05-01': ['劳动节', 'red', 'harvest', '今天，把镜头留给每一双认真工作的手。'],
  '05-04': ['青年节', 'orange', 'sunflower', '趁着年轻，出发去试一件还不熟练的事。'],
  '05-12': ['护士节', 'mint', 'lily', '把一声谢谢，送给那些细致的照料。'],
  '05-18': ['国际博物馆日', 'ink', 'porcelain', '从一件器物出发，看见一段时间。'],
  '05-20': ['520', 'bloom', 'rose', '把今天当成一个说出心意的借口。'],
  '06-01': ['儿童节', 'orange', 'butterfly', '找一片草地，认真听完一个孩子的奇思妙想。'],
  '06-05': ['世界环境日', 'hill', 'bamboo', '一条街、一条河，都是我们共同的家。'],
  '08-08': ['全民健身日', 'orange', 'mountain', '约上一个人，一起走出家门。'],
  '09-10': ['教师节', 'book', 'sunflower', '谢谢你，曾经认真回答我的每一个为什么。'],
  '10-01': ['国庆节', 'red', 'mountain', '写一程山河，也写下家门口熟悉的风景。'],
  '10-24': ['程序员节', 'pixel', 'book', '一段好用的程序，常常始于一个小小的麻烦。'],
  '11-11': ['双十一', 'orange', 'festive', '挑几件真正会用到的东西，慢慢选。'],
  '12-24': ['平安夜', 'hill', 'pine', '将温暖的问候送到想念的人身边。'],
  '12-25': ['圣诞节', 'snow', 'pine', '用灯光和一张亲手写的卡片，点亮这个冬日。'],
  '12-31': ['跨年夜', 'dusk', 'moon', '日历翻到最后一页，哪些瞬间值得带到明年？'],
}
const traditional: Record<string, Motif> = {
  '1-1': ['春节', 'red', 'festive', '把春天请进家门，把祝福送到远方。'],
  '1-15': ['元宵节', 'red', 'moon', '花灯点亮，碗里也盛着一轮圆月。'],
  '2-2': ['龙抬头', 'hill', 'spring', '抬头望一眼，新绿已经爬上枝头。'],
  '5-5': ['端午节', 'hill', 'bamboo', '剥开一枚粽子，也就打开了家乡的夏天。'],
  '7-7': ['七夕', 'bloom', 'rose', '今夜，写一封慢一点的信。'],
  '8-15': ['中秋节', 'dusk', 'moon', '隔着不同的窗，望向同一轮月亮。'],
  '9-9': ['重阳节', 'tea', 'daisy', '陪家里的长辈走一段路，听一个从前的故事。'],
  '12-8': ['腊八节', 'red', 'tea', '等一锅粥煮开，年味也就近了。'],
  '12-23': ['北方小年', 'red', 'festive', '从清扫一扇窗开始，迎接新年。'],
  '12-24': ['南方小年', 'orange', 'tea', '备些年货，把屋子收拾得亮堂堂。'],
}
const terms: Record<string, [string, Collection, string]> = {
  立春: ['hill', 'plum', '春天的第一笔，写在还带着寒意的枝头。'],
  雨水: ['mint', 'river', '听屋檐落下的水声，看泥土慢慢松软。'],
  惊蛰: ['hill', 'magnolia', '草木有了动静，日子也跟着醒来。'],
  春分: ['bloom', 'sakura', '将春色平分，一半给远方，一半留在窗前。'],
  清明: ['ink', 'spring', '在一场春雨里，想念那些珍贵的相遇。'],
  谷雨: ['tea', 'peony', '趁着春天尚未走远，泡一杯新茶。'],
  立夏: ['hill', 'lily', '从一树浓荫里，读到夏天的开场。'],
  小满: ['tea', 'harvest', '麦穗渐渐饱满，给日子留一点余地。'],
  芒种: ['tea', 'harvest', '收下这一季的耕耘，再种下新的期待。'],
  夏至: ['mint', 'lotus', '把长长的白昼，分一点给傍晚的散步。'],
  小暑: ['sea', 'lily', '一方树荫，一把蒲扇，一阵经过的风。'],
  大暑: ['hill', 'lotus', '沿着荷叶找一找，哪里藏着一丝凉意？'],
  立秋: ['orange', 'sunflower', '暑气还在，风里已有了下一季的消息。'],
  处暑: ['mint', 'crane', '把燥热留在身后，去水边等一阵风。'],
  白露: ['ink', 'swan', '早起看一看，叶尖上多了一点晶莹。'],
  秋分: ['tea', 'ginkgo', '一边是收获，一边是渐渐变深的秋色。'],
  寒露: ['dusk', 'daisy', '天高露重，适合把脚步放慢一些。'],
  霜降: ['red', 'maple', '叶子写满了颜色，秋天也到了尾声。'],
  立冬: ['ink', 'pine', '季节收藏起热闹，家里亮起暖灯。'],
  小雪: ['snow', 'snow', '还没有落雪的地方，也可以先煮好热茶。'],
  大雪: ['snow', 'snow', '想象窗外的雪，也惦记屋里的暖。'],
  冬至: ['red', 'camellia', '从最长的夜里，等来一点点变长的光。'],
  小寒: ['snow', 'plum', '寒意渐深，梅花先把春天的消息捎来。'],
  大寒: ['ink', 'snow', '冬日的最后一个节气，把春信藏在了枝头。'],
}
export const atChina = (now = Date.now()) => isoDay(now + 8 * 3600000)
export const shiftDate = (date: string, delta: number) =>
  isoDay(Date.parse(date + 'T00:00:00Z') + delta * day)
export const distance = (date: string, from: string) =>
  Math.round((Date.parse(date) - Date.parse(from)) / day)
export function dateText(date: string, year = false) {
  const [y, m, d] = date.split('-').map(Number)
  return (year ? y + '年' : '') + m + '月' + d + '日'
}
export function timeAhead(date: string, today: string) {
  const d = distance(date, today)
  return d === 0 ? '今天' : d === 1 ? '明天' : d === 2 ? '后天' : d < 0 ? -d + ' 天前' : '还有 ' + d + ' 天'
}
export function calendar(start: string, span = 60) {
  const [y, m, d] = start.split('-').map(Number)
  const base = Solar.fromYmd(y, m, d)
  const list: Moment[] = []
  for (let i = 0; i < span; i++) {
    const sun = base.next(i),
      lunar = sun.getLunar(),
      when = sun.toYmd()
    const add = (item: Motif, tag: EventType = '节日') => {
      const [name, theme, image, line] = item
      list.push({ name, when, theme, image, line, tag })
    }
    const key = when.slice(5)
    if (fixed[key]) add(fixed[key])
    if (sun.getWeek() === 0) {
      const n = Math.ceil(sun.getDay() / 7)
      if (sun.getMonth() === 5 && n === 2) add(['母亲节', 'bloom', 'rose', '今天想听听，妈妈小时候的愿望。'])
      if (sun.getMonth() === 6 && n === 3)
        add(['父亲节', 'tower', 'pine', '把一句平日没说出口的感谢，写给爸爸。'])
    }
    const marker = traditional[lunar.getMonth() + '-' + lunar.getDay()]
    if (marker) add(marker) // lunar-typescript represents leap months with a negative index.
    if (lunar.getMonth() === 12 && lunar.getDay() >= 29 && sun.next(1).getLunar().getMonth() === 1)
      add(['除夕', 'red', 'festive', '把一年的奔忙放在门外，围桌坐好。'])
    const term = lunar.getJieQi()
    if (terms[term]) add([term, ...terms[term]], '节气')
    if (key === '12-28') add(['年终盘点', 'dusk', 'harvest', '这一年，有哪些小事悄悄改变了我们？'], '选题')
    if (key === '06-25') add(['毕业季', 'book', 'sunflower', '离开校园前，再走一遍熟悉的路。'], '选题')
    if (key === '09-01') add(['开学季', 'book', 'book', '打开新的一页，写下这一学期的第一个小目标。'], '选题')
  }
  return list
}
export function dailyMoment(when: string): Moment {
  const m = Number(when.slice(5, 7))
  const seasonal: Motif[] = [
    ['冬日手记', 'snow', 'camellia', '把一件温暖的小事，写给今天的你。'],
    ['踏春地图', 'hill', 'sakura', '出门走走，记录这座城市最先开花的地方。'],
    ['夏日清单', 'sea', 'lotus', '挑一个凉快的傍晚，去水边走一段路。'],
    ['秋日散步', 'tea', 'maple', '风吹过时，收下一片属于今天的叶子。'],
  ]
  const season = Math.floor((m % 12) / 3)
  const weekdays: Motif[] = [
    ['周日散步', 'hill', 'deer', '让脚步慢下来，给平常经过的地方拍一张照片。'],
    ['周一新计划', 'mint', 'sunflower', '给这周留一个能做到的小目标。'],
    ['城市观鸟', 'sea', 'sparrow', '抬头看看，日常的屋檐下藏着哪些邻居？'],
    [
      '一周一花',
      'bloom',
      (['camellia', 'magnolia', 'lily', 'daisy'] as const)[season],
      '挑一枝花，写下它身上最先吸引你的细节。',
    ],
    [
      '窗前小景',
      'ink',
      (['pine', 'sakura', 'bamboo', 'maple'] as const)[season],
      '朝窗外看五分钟，你用了几种颜色来记住今天？',
    ],
    [
      '本周回望',
      'book',
      (['swan', 'butterfly', 'crane', 'ginkgo'] as const)[season],
      '给刚刚过去的这个星期，选一个最贴切的关键词。',
    ],
    seasonal[season],
  ]
  const [name, theme, image, line] = weekdays[new Date(when + 'T00:00:00Z').getUTCDay()]
  return { when, name, theme, image, line, tag: '选题' }
}
