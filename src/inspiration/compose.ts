import {
  bodyOf,
  divider,
  imageNode,
  para,
  quoteNode,
  text,
  titleNode,
  type Article,
  type Node,
} from '../content/article'
import { byTheme, cleanSettings, mix, type Layout, type Heading } from '../content/themes'
import { dateText, calendar, type Moment } from './calendar'
import { storyFor } from './topics'
import { isPlatform } from './china'
import { boardName, sourceOf, type Category, type Trend } from './trends'
import type { Collection } from './sources'

export type Idea = Omit<Moment, 'tag' | 'image'> & {
  tag: Moment['tag'] | '热点'
  image?: Collection
  trend?: Trend
}
const angles: Record<Category, [string, string, string, string]> = {
  生活: [
    'mint',
    '一件小事，常常最能看出一个人的生活习惯。',
    '最近一次碰到这样的事，你是怎么做的？',
    '如果把经验分享给朋友，哪一步最值得提醒？',
  ],
  教育: [
    'book',
    '每个人都有自己的学习节奏。你是怎样找到它的？',
    '哪一次尝试让你看见了自己的进步？',
    '如果重新开始，你会给自己留一句什么话？',
  ],
  职场: [
    'data',
    '聊聊工作里那些让人少走弯路的小经验。',
    '你和同事是怎么解决这个问题的？',
    '下次再碰到这件事，你想做一点什么改变？',
  ],
  观察: [
    'paper',
    '有些话题，换个角度就会看到不同的细节。',
    '你是从哪里开始注意到这件事的？',
    '还有哪条信息会影响你的判断？',
  ],
  时令: [
    'red',
    '你会用怎样的方式，记住这一天？',
    '你家一直保留着什么习惯？',
    '如果只挑一个瞬间，你想留下什么？',
  ],
  文娱: [
    'dusk',
    '看完之后，有哪个细节一直留在你心里？',
    '你对这个故事的第一印象是什么？',
    '如果换一个视角去看，答案会不同吗？',
  ],
  阅读: ['book', '我们想把这个话题放进本周的共读计划。', '有什么细节值得再读一次？', '你愿意把它推荐给谁？'],
  出行: [
    'tower',
    '一条路线，也是一扇看城市的窗。',
    '你最熟悉的是哪一站？',
    '离开车站，步行十分钟能看到什么？',
  ],
  自然: [
    'sea',
    '从一个日常的小问题开始，抬头看看更大的世界。',
    '你第一次注意到它是什么时候？',
    '你还有哪个问题想请教专业人士？',
  ],
  体育: [
    'orange',
    '一场比赛的看点，往往藏在比分之外。',
    '什么样的配合最让你难忘？',
    '如果站在场边，你最想问什么？',
  ],
  科技: [
    'orbit',
    '聊起新技术，你最在意它能帮自己做什么？',
    '它解决了你日常的哪个小麻烦？',
    '如果只能改进一点，你会选什么？',
  ],
}
// Map a signal to a fixed motif, never a search containing its raw title.
function motifFor(t: Trend): Collection | undefined {
  const l = t.label
  if (/聖誕|圣诞|節禮|节礼|小雪|大雪/.test(l)) return 'snow'
  if (/中秋|元宵|月球|月食|月蝕|太空探索/.test(l)) return 'moon'
  if (/端午/.test(l)) return 'boat'
  if (/冬至|立春/.test(l)) return 'plum'
  if (/七夕|情人[節节]|母[亲親][節节]/.test(l)) return 'rose'
  if (/櫻花|樱花/.test(l)) return 'sakura'
  if (/紅葉|红叶|賞楓|赏枫/.test(l)) return 'maple'
  if (/銀杏|银杏/.test(l)) return 'ginkgo'
  if (/鯨|鲸/.test(l)) return 'whale'
  if (/植物[园園]|花展/.test(l)) return 'garden'
  if (/国家公园|國家公園|登山|马拉松|馬拉松/.test(l)) return 'mountain'
  if (/博物[馆館]/.test(l)) return 'porcelain'
  if (t.category === '阅读') return 'book'
  if (t.category === '出行') return /船|郵輪|邮轮/.test(l) ? 'boat' : 'town'
  if (t.category === '自然') return 'clouds'
  return undefined
}
export function asIdea(trend: Trend, today: string): Idea {
  const [base, line] = angles[trend.category]
  const theme = /聖誕|圣诞|冬至|节礼|節禮/.test(trend.label)
    ? 'snow'
    : trend.category === '文娱'
      ? 'paper'
      : base
  const tech: Record<string, string> = {
    软件开发: 'data',
    数字生活: 'pixel',
    消费电子: 'tower',
    浏览器: 'data',
    开源软件: 'pixel',
    产品设计: 'paper',
    操作系统: 'tower',
    机器人与自动化: 'mint',
    能源与出行: 'sea',
  }
  return {
    tag: '热点',
    when: today,
    theme: Object.hasOwn(tech, trend.label) ? tech[trend.label] : theme,
    name: trend.label,
    image: motifFor(trend),
    line,
    trend,
  }
}
export const idOf = (i: Idea) => (i.trend ? i.trend.board + '-' + i.trend.sourceId : i.when + '-' + i.name)
export const formats = (i: Idea) =>
  i.trend
    ? ['读者互动', '热点解读', '观点征集']
    : i.tag === '节气'
      ? ['节气手记', '活动邀请', '时令清单']
      : i.name === '年终盘点'
        ? ['年末来信', '年度回顾', '来年计划']
        : ['图文来信', '活动邀请', i.tag === '节日' ? '服务通知' : '主题清单']
export function hashSeed(s: string) {
  let n = 7
  for (const c of s) n = (Math.imul(n, 31) + (c.codePointAt(0) ?? 0)) >>> 0
  return n
}
const palettes: Record<string, string[]> = {
  red: ['#b53a32', '#a43339', '#a84b26'],
  hill: ['#29745a', '#2a716b', '#526c35'],
  tea: ['#98682b', '#93603d', '#8c542f'],
  bloom: ['#b84969', '#ad4854', '#a45179'],
  snow: ['#42678a', '#3a7384', '#465f8e'],
  mint: ['#187770', '#2a7655', '#456a39'],
  ink: ['#2c655f', '#465e6b', '#605337'],
  dusk: ['#974829', '#9c5444', '#74476b'],
  book: ['#8a5636', '#466381', '#8b4a56'],
  orbit: ['#5150af', '#35609d', '#6840a2'],
  tower: ['#3557ae', '#265986', '#2b7376'],
  orange: ['#bf5a22', '#b24924', '#a75c1d'],
  sea: ['#1f6b94', '#317181', '#325798'],
}
export function layoutFor(i: Idea, today: string, kind: number, variant: number): Layout {
  const base = byTheme(i.theme).settings
  const colors = palettes[i.theme] ?? [base.accent, '#634aa9', '#465d95']
  const code = (hashSeed(today + '|' + idOf(i)) + variant + kind) % 3
  // Keep the topic and its artwork, but rotate the full set of decorations
  // when the author clicks "换设计". Exclude the starting design from both alternatives.
  const alternatives = (
    i.trend
      ? ['tower', 'orbit', 'data']
      : kind === 1
        ? ['orange', 'book', 'red']
        : kind === 2
          ? ['sea', 'mint', 'hill']
          : ['ink', 'bloom', 'tea']
  ).filter((id) => id !== base.theme)
  const finish = code === 0 ? base : byTheme(alternatives[code - 1]).settings
  const accent = colors[code]
  const heads: Heading[][] = i.trend
    ? [
        ['line', 'marker', 'stroke'],
        ['badge', 'circle', 'number'],
        ['flag', 'fill', 'bracket'],
      ]
    : [
        ['center', 'classic', 'bracket'],
        ['flag', 'line', 'fill'],
        ['circle', 'number', 'badge'],
      ]
  const heading = heads[kind][code]
  const classic = !i.trend && kind === 0
  return cleanSettings({
    ...base,
    titleCard: finish.titleCard,
    chapterCard: finish.chapterCard,
    bodyCard: finish.bodyCard,
    imageFrame: finish.imageFrame,
    transition: finish.transition,
    accent,
    heading,
    headingSize: kind === 2 ? 19 : 21,
    font: classic && code !== 1 ? 'serif' : 'sans',
    titleFont: classic ? 'serif' : 'sans',
    numbering: ['number', 'circle', 'badge'].includes(heading) ? 'decimal' : 'none',
    page: code === 2 && !i.trend ? mix(accent, 0.035) : '#ffffff',
    titleAlign: kind === 0 && code !== 1 ? 'center' : 'left',
    leading: classic ? 2 : 1.85,
    quote: kind === 1 ? 'tint' : code === 0 ? 'center' : code === 1 ? 'card' : 'bar',
    rule: i.tag === '节气' && code === 0 ? 'leaf' : finish.rule,
    indent: false,
    spacing: kind === 0 ? 19 : 16,
    radius: code === 1 ? 8 : 2,
    inset: 4,
  })
}

const phrases: Record<string, [string, string, string, string]> = {
  冬日手记: [
    '冬天，记下三件暖和的小事',
    '把被子拿到阳光里晒一晒',
    '给刚到家的人端一碗热汤',
    '拍下天黑之后，窗户里亮起的第一盏灯',
  ],
  踏春地图: [
    '这张踏春地图，从家门口画起',
    '标出第一个冒芽的路口',
    '在有花香的地方画一颗星',
    '写下哪张长椅最适合晒太阳',
  ],
  夏日清单: [
    '傍晚六点，去河边吹风',
    '到小店挑一瓶喜欢的汽水',
    '沿河岸走到下一座桥',
    '坐下来，等对岸的灯一盏盏亮起',
  ],
  秋日散步: [
    '跟一片叶子走过秋天',
    '从一条有梧桐树的路出发',
    '捡一片落叶，看看叶脉怎样分叉',
    '回家后，把它夹进读到一半的书',
  ],
  腊八节: [
    '腊八，一碗粥里藏着几种年味？',
    '看看家里的米罐，选几样爱吃的杂粮',
    '问问长辈，小时候的腊八粥是甜是咸',
    '给晚归的人留上一碗',
  ],
  北方小年: ['小年到，扫出一屋子年味', '擦亮一扇朝南的窗', '把旧日历翻到最后一页', '掰一块糖瓜，听一声脆响'],
  南方小年: [
    '过小年，厨房先热闹起来',
    '和家人列一张年货单',
    '找回过年才用的那套餐具',
    '给远方的亲友寄一点家乡味',
  ],
  情人节: [
    '想和你重走第一次见面的路',
    '约在第一次见面的地方碰头',
    '讲一件那天记得最清楚的小事',
    '挑一家小店，给今天添一段新回忆',
  ],
  妇女节: [
    '她最想说的那句话',
    '问问她，哪一次选择让她最自豪',
    '听她讲一个正在实现的计划',
    '把话筒交给她，让她自己讲完故事',
  ],
  植树节: [
    '和家门口的一棵树做邻居',
    '认一认每天经过的那棵树',
    '站在树旁，拍下今天的枝头',
    '在日历里约好下次来看它的日子',
  ],
  消费者权益日: [
    '购物前，先把这三个问题问清楚',
    '标价里都包含哪些服务？',
    '退换货的条件和期限写在哪里？',
    '遇到问题，怎样找到负责处理的人？',
  ],
  龙抬头: [
    '二月二，抬头看看春天',
    '找一根刚刚变绿的柳条',
    '看看街边的理发店排了多长的队',
    '问问家里，今天的一道菜有没有特别的名字',
  ],
  世界水日: [
    '一杯水是怎样来到桌上的？',
    '找找这座城市的水源地',
    '在地图上认一认离家最近的河',
    '留意今天有什么水可以再用一次',
  ],
  世界地球日: [
    '给身边的一平方米做个记录',
    '选一小块熟悉的草地',
    '数一数这里长着多少种形状的叶子',
    '给这块小天地留下一张观察笔记',
  ],
  青年节: [
    '趁今天，去试一次',
    '写下一个还没来得及试的念头',
    '找一个愿意同行的伙伴',
    '把第一次尝试的日子定下来',
  ],
  护士节: [
    '谢谢你，多问了那一句',
    '想起一句让自己安心的话',
    '把那份细心说给身边的人听',
    '写一句想送给护理工作者的祝福',
  ],
  国际博物馆日: [
    '如果今天只看一件展品',
    '先把说明牌留到最后，看它的形状和颜色',
    '猜一猜它曾经在谁手里',
    '再读一遍说明牌，看看哪一点最出乎意料',
  ],
  '520': [
    '今天，把喜欢说具体一点',
    '选一张有故事的合影',
    '说清楚那天的哪个瞬间让你心动',
    '把下一次见面的时间也写进去',
  ],
  世界环境日: [
    '一条街的环境观察日记',
    '找出夏天树荫最长的一段路',
    '记下能给水杯续水的地方',
    '把沿途发现分享给常走这条街的朋友',
  ],
  父亲节: [
    '爸，你年轻时的周末怎么过？',
    '一起翻出一张他年轻时的照片',
    '听他讲一件当时最着迷的事',
    '约一个周末，陪他把那件事再做一遍',
  ],
  毕业季: [
    '离校前，再走一次这条路',
    '回到第一次上课的教室',
    '去食堂吃一次最熟悉的饭',
    '在校门口，给身边的人拍一张单人照',
  ],
  全民健身日: [
    '今天，约谁一起动一动？',
    '挑一项两个人都喜欢的运动',
    '在附近找一个方便到达的场地',
    '给下次见面留个固定时间',
  ],
  七夕: [
    '七夕，给你一封手写信',
    '写下第一次记住对方的瞬间',
    '讲一个只属于两个人的笑话',
    '在信末留一个想一起去的地方',
  ],
  开学季: [
    '新学期，先写满这一页',
    '在第一页写下最想弄明白的问题',
    '圈出一门特别期待的课',
    '留出一行，学期末回来填答案',
  ],
  重阳节: [
    '重阳，陪你走一段熟悉的路',
    '听长辈说说这条路从前的样子',
    '在他们喜欢的地方拍一张合照',
    '把洗好的照片亲手送过去',
  ],
  程序员节: [
    '今天，聊聊那段省事的代码',
    '回想一次反复做的琐事',
    '画出让机器代劳的几个步骤',
    '把省下来的时间留给真正想做的事',
  ],
  双十一: [
    '打开购物车之前，先问自己三句话',
    '家里已经有能用的同类物品吗？',
    '买回来，第一次使用会是什么时候？',
    '算上配送和耗材，这件东西实际要花多少？',
  ],
  平安夜: [
    '今晚，给惦记的人报个平安',
    '拍一张回家路上的灯光',
    '留一段简短的语音',
    '问问对方，最近有没有新鲜事',
  ],
  圣诞节: [
    '把冬天的祝福装进一张卡片',
    '找一张喜欢的彩纸对折',
    '画一棵只属于收信人的树',
    '把今年最想谢谢对方的那件事写在里面',
  ],
  周日散步: [
    '这周日，不妨绕一点路',
    '在路口往平时不去的方向走',
    '记下一块有趣的路牌',
    '挑一家没试过的小店坐坐',
  ],
  周一新计划: [
    '星期一，给新的一周排个序',
    '写下这周想完成的一件事',
    '在日历里给它留一段时间',
    '先做一个十分钟就能完成的小步骤',
  ],
  城市观鸟: [
    '你的窗外，今天来了谁？',
    '找一个能看见树梢的安静位置',
    '听一听附近有几种不同的叫声',
    '远远观察，在笔记本上画下它的轮廓',
  ],
  一周一花: [
    '一周一花，留住今天的颜色',
    '走近一点，看看花瓣上的细纹',
    '在不同的光线下各拍一次',
    '想一个跟它的颜色相配的名字',
  ],
  窗前小景: [
    '窗外这幅画，每天都在换',
    '看云在楼顶投下的影子',
    '听听风经过树叶的声音',
    '换一个时刻，再看一眼同一扇窗',
  ],
  本周回望: [
    '这一周，哪件小事值得庆祝？',
    '找到一件已经完成的事',
    '把一句感谢送给帮过你的人',
    '留一个小小的期待给周末',
  ],
  雨水: [
    '雨水，把春天听进耳朵里',
    '留半扇窗，听一阵雨落',
    '去楼下认一认刚长出的嫩芽',
    '备一把伞，也等一个晴天',
  ],
  惊蛰: ['惊蛰，谁先听到了春天？', '沿草地找一找小小的动静', '抬头看鸟儿衔回了什么', '给阳台上的花草松松土'],
  春分: ['春分，把今天分给喜欢的事', '用半天去郊外看花', '留一个午后和朋友喝茶', '等傍晚的光从窗沿慢慢退去'],
  谷雨: [
    '谷雨，留住春天的尾巴',
    '冲一杯春茶，看看茶叶如何舒展',
    '去花市看看盛开的牡丹',
    '给这个春天写一封短笺',
  ],
  立夏: ['立夏，绿荫里有一封信', '尝一颗时令的果子', '听一阵风吹过树冠', '找出收了一冬的凉扇'],
  小满: [
    '小满，给日子留一分余地',
    '把一项快做完的工作收好尾',
    '留出一段不赶时间的午后',
    '和家人分享最近的小小收获',
  ],
  芒种: ['芒种，在忙碌里种下期待', '尝一口青梅的酸甜', '看看餐桌上的粮食来自哪里', '给下半年种一个小目标'],
  小暑: ['小暑，借一把蒲扇的风', '在树下等一次微风', '记下家里做凉面的配方', '去公园看一池睡莲'],
  大暑: [
    '大暑，在荷叶间找一场清凉',
    '清晨去看新开的荷花',
    '切开一个冰凉的西瓜',
    '黄昏坐下来，听蝉声慢慢歇下',
  ],
  立秋: ['立秋，接住夏天的回声', '尝尝当季的新果子', '写下这个夏天最喜欢的一天', '找一片先变色的叶子'],
  处暑: ['处暑，等一阵凉风', '沿水边走一小段路', '抬头看看傍晚的云', '给相册里的夏天收个尾'],
  白露: ['白露，清晨草木间的微光', '在叶尖找一滴露珠', '为出门的人带一件薄衣', '和朋友约一场秋日散步'],
  秋分: ['秋分，收下一半的金黄', '去市场挑一筐秋果', '到树下听一会儿落叶', '分享一件最近有了结果的事'],
  寒露: ['寒露，登高看远山', '约一段不赶路的山间漫步', '拍下路边的一丛菊花', '给晚归的人留一盏灯'],
  霜降: ['霜降，把秋色收进相册', '看一眼树梢的红叶', '挑两颗熟透的柿子', '用照片拼一张秋天的色卡'],
  立冬: ['立冬，家里的灯亮得早了', '给餐桌添一道热菜', '整理一条柔软的围巾', '把冬天的第一声问候送给朋友'],
  小雪: ['小雪，给窗前添一点暖', '洗一只常用的茶杯', '在窗台摆一盆耐寒的绿植', '写下想和谁一起等雪'],
  大雪: ['大雪，等世界安静一点', '找一本想读的书', '把暖色的灯挪到手边', '在页边记下一句读书心得'],
  劳动节: [
    '劳动节，向每一双手道谢',
    '拍一张自己工作的地方',
    '和同行交换一个好用的办法',
    '认真谢谢今天为你提供帮助的人',
  ],
  国庆节: [
    '国庆，写一张家乡的明信片',
    '走进一条熟悉的老街',
    '带朋友尝一口地道的家乡味',
    '把城市的新变化寄给远方的人',
  ],
  儿童节: [
    '儿童节，请小朋友当一天向导',
    '让孩子挑一条好玩的路',
    '听他们介绍最喜欢的玩具',
    '一起画一张今天的地图',
  ],

  年终盘点: [
    '这一年，想留下的三个瞬间',
    '一件做成了的小事',
    '一次被认真对待的瞬间',
    '一个和过去不太一样的自己',
  ],
  跨年夜: [
    '今晚，给明年的自己写张便条',
    '写下一个舍不得忘掉的瞬间',
    '谢谢那个一直陪着你的人',
    '给新年的第一个早晨留一点空白',
  ],
  元旦: [
    '新的一年，从一件小事开始',
    '给自己准备一份喜欢的早餐',
    '向一个想念的人道声新年好',
    '为迟迟没出发的计划定下第一步',
  ],
  小寒: [
    '小寒，等一枝梅开',
    '给手边的杯子续一回热茶',
    '路过花店时，停下来找一枝梅',
    '把一天里最暖的一刻写在纸上',
  ],
  大寒: ['走过大寒，就是春天', '晒一晒柔软的棉被', '把家里最热闹的角落收拾好', '给远方的家人拨一通电话'],
  立春: ['立春，一起去找春天', '沿着河岸看一看柳枝', '去菜场找第一把鲜嫩的绿叶', '在窗边种下一颗种子'],
  除夕: ['除夕，灯火等人归', '为家里的拿手菜拍张照片', '给没能到场的人留一句祝福', '吃完年夜饭，拍一张合照'],
  春节: [
    '新春好，愿每一次相逢都值得期待',
    '把第一声祝福说给身边的人',
    '去走一趟记忆里熟悉的老街',
    '给新日子留个可以实现的小心愿',
  ],
  元宵节: ['元宵，灯火可亲', '一起猜一条灯谜', '盛一碗热腾腾的圆子', '提着灯去街上走一圈'],
  清明: ['清明，写给久别的人', '翻一翻旧相册', '重走一段曾经同行的路', '把想念写给春风'],
  端午节: [
    '端午，粽叶里有家的味道',
    '问一问家里包粽子的手艺',
    '记下最熟悉的一种馅料',
    '把这一口乡味分享给朋友',
  ],
  夏至: ['夏至，把白昼过得长一点', '抬头看一次夏天的云', '沿树荫走一条新路', '等到日落，再挥手回家'],
  中秋节: [
    '中秋，月光落在每一扇窗前',
    '切开一个大家都爱的月饼',
    '把家常话再多说几句',
    '等月亮升起，给远方发张照片',
  ],
  冬至: [
    '冬至，长夜里有一盏灯',
    '吃一顿热乎的家常饭',
    '给早早亮灯的家里打个电话',
    '和想念的人约定下一次见面',
  ],
  世界读书日: [
    '今天，交换一本喜欢的书',
    '找出书架上反复读过的一本',
    '选一页最想和人聊聊的内容',
    '把书递给一个刚好需要它的人',
  ],
  教师节: ['老师，想和您说声谢谢', '想起一间教室的模样', '写下一句影响了自己的话', '把今天的近况告诉老师'],
  母亲节: [
    '今天，想听妈妈讲她的故事',
    '翻一张她年轻时的照片',
    '聊聊她当时最喜欢的歌',
    '一起去做一件她想做的事',
  ],
}
function bullet(lines: string[]): Node {
  return { type: 'bulletList', content: lines.map((l) => ({ type: 'listItem', content: [para(l)] })) }
}
function card(rows: string[][]): Node {
  return {
    type: 'table',
    content: rows.map(([label, value]) => ({
      type: 'tableRow',
      content: [
        { type: 'tableHeader', content: [para(label)] },
        { type: 'tableCell', content: [para(value)] },
      ],
    })),
  }
}
function sourceLine(t: Trend): Node {
  const caption =
    t.board === 'search'
      ? t.date + ' UTC · 数据来源'
      : t.board === 'wiki'
        ? t.date + ' UTC · ' + t.score.toLocaleString('zh-CN') + ' 次浏览'
        : t.date + ' UTC · 话题取自社区讨论'
  return {
    type: 'paragraph',
    attrs: { variant: 'caption' },
    content: [
      text(caption + ' · '),
      { type: 'text', text: boardName(t), marks: [{ type: 'link', attrs: { href: sourceOf(t) } }] },
    ],
  }
}
type Copy = { title: string; nodes: Node[]; digest: string }
function timely(t: Trend, kind: number, hero: Node): Copy {
  const [, intro, first, second] = angles[t.category]
  const [line, q1, q2] = storyFor(t) ?? [intro, first, second]
  const title = t.label
  // Domestic indexes are for discovery only. No imported attribution line,
  // URL, ranking, headline or platform text is serialized into the article.
  const by = isPlatform(t.board) || t.board === 'own' ? [] : [sourceLine(t)]
  if (kind === 1)
    return {
      title: title + '，有哪几个细节值得看？',
      digest: '围绕' + title + '，我们整理了几个值得关注的问题。',
      nodes: [
        hero,
        para('{{用一句话交代背景}}', 'intro'),
        titleNode('先弄清发生了什么'),
        para('{{已核实的时间与事实}}'),
        quoteNode('{{可查证的数据或原话}}'),
        para('资料来自 {{原始出处与日期}}', 'caption'),
        titleNode('和你我有什么关系'),
        para('{{对读者的具体影响}}'),
        titleNode('接下来关注什么'),
        para('{{还需核实的问题}}', 'box'),
        divider(),
        ...by,
      ],
    }
  if (kind === 2)
    return {
      title: '关于' + title + '，想听听你的选择',
      digest: q2,
      nodes: [
        para(t.category + ' · 观点征集', 'tag'),
        hero,
        para('{{提出一个有分歧的问题}}', 'intro'),
        titleNode('两种选择'),
        quoteNode('A　{{第一种选择}}', 'tint'),
        quoteNode('B　{{第二种选择}}', 'card'),
        titleNode('还可以有第三个答案'),
        para('如果都不符合你的想法，也可以在评论里写下理由。', 'tip'),
        ...by,
      ],
    }
  return {
    title: '一起聊聊' + title,
    digest: line,
    nodes: [
      hero,
      para(line, 'intro'),
      titleNode('从你的经历说起'),
      para(q1),
      quoteNode(q2),
      divider(),
      para('欢迎在留言区写下你的答案，也可以提一个你想继续聊的问题。', 'note'),
      ...by,
    ],
  }
}
function seasonal(i: Idea, kind: number, hero: Node): Copy {
  const date = dateText(i.when, true),
    y = i.when.slice(0, 4),
    yearEnd = i.name === '年终盘点'
  const [title, one, two, three] = phrases[i.name] ?? [
    i.name + '，给今天留一页',
    ...(i.tag === '节气'
      ? [
          '看看窗外，记下一种新出现的颜色',
          '问问家人，这个时节最想念什么味道',
          '拍一张同一地点的照片，留给下个节气对照',
        ]
      : ['给今天拍一张值得珍藏的照片', '约一个好久没见的人，聊聊近况', '在日历旁写下一句给自己的话']),
  ]
  if (kind === 1 && yearEnd)
    return {
      title: y + ' 年度回顾｜{{团队名称}}',
      digest: i.line,
      nodes: [
        hero,
        para('这一年 · {{一句话总结}}', 'intro'),
        titleNode('用三组数字回看'),
        card([
          ['足迹', '{{足迹数据}}'],
          ['成果', '{{成果数据}}'],
          ['陪伴', '{{用户数据}}'],
        ]),
        titleNode('难忘的一个瞬间'),
        para('{{年度故事}}'),
        quoteNode('{{想说的感谢}}'),
        titleNode('下一年，我们会继续'),
        para('{{来年计划}}'),
        divider('end'),
      ],
    }
  if (kind === 1)
    return {
      title: i.name + '邀请函｜{{活动名称}}',
      digest: '一起参加「{{活动名称}}」，把这一天过得更有意思。',
      nodes: [
        hero,
        para(i.line, 'intro'),
        titleNode('邀你一起过' + i.name),
        para('{{活动亮点}}'),
        card([
          ['时间', '{{活动时间}}'],
          ['地点', '{{活动地点}}'],
          ['适合', '{{参与对象}}'],
        ]),
        titleNode('怎样参加'),
        para('{{报名方式}}', 'note'),
        para('报名截止 · {{截止时间}}', 'caption'),
        divider(),
        para('{{主办方}}', 'sign'),
      ],
    }
  if (kind === 2 && i.tag === '节日')
    return {
      title: i.name + '服务安排｜{{机构名称}}',
      digest: '请查收{{机构名称}}的' + i.name + '服务时间与联系方式。',
      nodes: [
        hero,
        para(
          '各位朋友，感谢大家一直以来的支持。为方便您提前安排时间，我们整理了' + i.name + '期间的服务信息。',
        ),
        titleNode('开放时间'),
        card([
          ['日期', '{{适用日期}}'],
          ['服务时间', '{{营业时间}}'],
          ['恢复常规', '{{恢复时间}}'],
        ]),
        titleNode('办理提醒'),
        para('{{服务范围与注意事项}}'),
        quoteNode('如有疑问，欢迎通过 {{联系方式}} 与我们联系。', 'card'),
        para('{{机构名称}}', 'sign'),
      ],
    }
  if (kind === 2)
    return {
      title: (yearEnd ? String(Number(y) + 1) + ' 年计划' : i.name + '清单') + '｜三件值得做的事',
      digest: i.line,
      nodes: [
        para(date + ' · ' + i.name, 'tag'),
        hero,
        para(i.line, 'intro'),
        titleNode('{{第一件事}}'),
        para('{{具体安排一}}'),
        titleNode('{{第二件事}}'),
        para('{{具体安排二}}'),
        titleNode('{{第三件事}}'),
        para('{{具体安排三}}'),
        divider(),
        quoteNode('你的清单上，还有哪件事想和我们分享？'),
      ],
    }
  return {
    title: yearEnd ? y + '，' + title : title,
    digest: i.line,
    nodes: [
      hero,
      para(i.line, 'pull'),
      divider(),
      titleNode(
        yearEnd
          ? '翻一翻今年的相册'
          : i.tag === '节气'
            ? '写在' + i.name
            : i.tag === '选题'
              ? '从这三件小事开始'
              : i.name === '消费者权益日' || i.name === '双十一'
                ? '下单前的三个问题'
                : '留给' + i.name + '的三件小事',
      ),
      ...(yearEnd ? [para('如果只能选三张照片，留下这一年的记忆，你会选哪三张？')] : []),
      bullet([one, two, three]),
      quoteNode(
        yearEnd
          ? '在心里选好了吗？给这三张照片，各写下一行字吧。'
          : '如果也有一句话想留给这一天，欢迎写在留言里。',
      ),
      para(date + '  ·  ' + i.name, 'caption'),
    ],
  }
}
export function compose(
  i: Idea,
  today: string,
  kind = 0,
  variant = 0,
  hero = imageNode(byTheme(i.theme).art, i.name),
  cover = hero.attrs?.src as string,
): Article {
  const copy = i.trend ? timely(i.trend, kind, hero) : seasonal(i, kind, hero)
  return {
    title: copy.title,
    author: '',
    date: dateText(i.when, true),
    digest: copy.digest,
    settings: layoutFor(i, today, kind, variant),
    body: bodyOf(copy.nodes),
    cover,
    ...(hero.attrs?.credits ? { coverCredits: hero.attrs.credits } : {}),
  }
}

const festivalAliases: Record<string, string[]> = {
  端午节: ['端午', '龙舟赛', '龙舟竞渡'],
  中秋节: ['中秋', '月饼节'],
  重阳节: ['重阳'],
  国庆节: ['国庆假期', '国庆出行', '欢度国庆'],
  元宵节: ['元宵'],
  腊八节: ['腊八'],
  圣诞节: ['圣诞'],
  春节: ['新春', '过大年'],
  儿童节: ['六一儿童'],
  妇女节: ['三八妇女'],
  劳动节: ['五一假期', '五一劳动'],
  世界读书日: ['读书日'],
  开学季: ['开学第一课'],
  毕业季: ['毕业典礼'],
}
let upcoming: { today: string; events: Moment[] } | undefined
function byName(title: string, i: Idea) {
  if (i.trend) return i.name.length >= 3 && i.trend.category !== '观察' && title.includes(i.name)
  if (i.name === '520') return /(?:^|[^0-9])520(?![0-9元万亿人个])/u.test(title)
  if (
    /^(雨水|大雪|小雪|小满|白露)$/.test(i.name) &&
    !/(节气|时节|物候|二十四节|今日|迎来|已至|将至|节令)/.test(title) &&
    title !== i.name
  )
    return false
  return title.includes(i.name) || !!festivalAliases[i.name]?.some((word) => title.includes(word))
}
// Match only against the local calendar and already loaded topics. No fragment
// of the manuscript is ever used as a third-party search term.
export function matchIdea(a: Article, dates: Moment[], topics: Trend[], today: string) {
  const title = a.title.trim()
  if (!title) return undefined
  // The selection calendar spans 90 days. Editors also prepare features months
  // ahead. Match the next occurrence without adding its date to the manuscript.
  if (upcoming?.today !== today) upcoming = { today, events: calendar(today, 386) }
  const candidates: Idea[] = [...dates, ...upcoming.events, ...topics.map((t) => asIdea(t, today))]
  const explicit = title.match(/(?:^|\D)(20\d{2})(?:年|\D|$)/)?.[1]
  return candidates
    .filter((i) => (!explicit || i.when.startsWith(explicit)) && byName(title, i))
    .sort((a, b) => b.name.length - a.name.length)[0]
}
