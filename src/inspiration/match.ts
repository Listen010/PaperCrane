import { imageNode, nodeText, safeImage, type Node, type Article } from '../content/article'
import {
  assetKey,
  cleanCredits,
  collections,
  type Asset,
  type Collection,
  type PictureSource,
  validAsset,
} from './sources'
import { broadVisualHint, storedSubject, suggestSubjects, type Subject } from './subjects'
import {
  stockIndex,
  isEditorial,
  isSavedPhoto,
  type SavedPhoto,
  type Editorial,
  type Medium,
  type CommunityPicture,
} from './stock'
import snapshots from './selection.json'

export type ArticleImage = Asset | Editorial
export type PhotoCard = {
  source: ArticleImage
  key: string
  label: string
  medium: Medium
  tags: string[]
}
export type PhotoFilter = {
  medium?: Medium
  cc0?: boolean
  noCredit?: boolean
  provider?: ArticleImage['provider']
  limit?: number
}
export const mediumLabels = { photo: '摄影', art: '插画与绘画', new: '社区新作' }
const museumTags: Partial<Record<Collection, string>> = {
  moon: '中秋 月亮 明月 秋月 夜色 月夜',
  mountain: '山水 高山 山峰 风景 自然',
  river: '行舟 江河 江南 泛舟 水乡',
  lake: '西湖 湖泊 山水 江南',
  boat: '船只 小船 海边',
  spring: '春天 山水 春色 春分 春游',
  harvest: '丰收 农田 田野 秋收 秋天',
  festive: '节日 节庆 传统文化',
  sea: '大海 海边 海岸 海洋 海浪',
  porcelain: '陶瓷 传统文化 手艺',
  tea: '茶壶 喝茶 茶道 茶文化 饮茶 瓷器',
  book: '书籍 读书 阅读 传统文化 文房四宝 书房',
  town: '街道 城镇 城市',
  snow: '冬季 冬天 冰雪 大雪',
  garden: '睡莲 池塘 花园 莫奈',
  pine: '松树 书籍 写作 阅读',
  sakura: '春天 赏樱 樱花',
  clouds: '天空 云朵 云层',
  plum: '梅花 冬季 早春',
}
const natureTags: Partial<Record<Collection, string>> = {
  plum: '早春 立春 冬天 花朵',
  camellia: '茶花 山茶花 花朵',
  maple: '秋天 枫叶 红叶 霜降 秋色',
  lotus: '夏至 小暑 夏天 荷塘 莲花 荷叶',
  lily: '荷塘 池塘 夏天 睡莲',
  rose: '玫瑰 七夕 情人节 爱情',
  butterfly: '昆虫 春天 蝴蝶',
  crane: '鸟类 湿地 白鹭',
  swan: '鸟类 湖泊',
  deer: '小鹿 动物 森林',
  sunflower: '夏天 阳光',
  ginkgo: '金秋 秋天 落叶 银杏树',
  bamboo: '竹林 绿色',
  sparrow: '鸟类 小鸟',
  bird: '鸟类 观鸟',
  rabbit: '兔子 玉兔 兔年',
  whale: '海洋 鲸鱼 大海',
}
const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
const unique = (xs: string[]) => Array.from(new Set(xs.filter(Boolean)))
export function cardOf(source: ArticleImage): PhotoCard {
  if (isEditorial(source)) {
    const label = source.title
    const hints =
      source.provider === 'forum' || source.provider === 'kylinFeed'
        ? label.replace(/[0-9０-９]+$/, '')
        : isSavedPhoto(source)
          ? (storedSubject(source.subject, source.title)?.terms.join(' ') ?? '')
          : source.tags
    return {
      source,
      key: assetKey(source),
      label,
      medium: source.medium,
      tags: unique(normalize(hints + ' ' + label).split(/[\s,，·、—]+/)),
    }
  }
  const painting = source.provider === 'museum'
  const subject = collections[source.key][0]
  const pictorial = painting && !['porcelain', 'tea'].includes(source.key)
  const hints = (painting ? museumTags : natureTags)[source.key] ?? ''
  return {
    source,
    key: assetKey(source),
    label: subject + ' · ' + (painting ? '馆藏' : '自然摄影'),
    medium: pictorial ? 'art' : 'photo',
    tags: unique((subject + ' ' + hints + (pictorial ? ' 艺术 绘画' : '')).split(' ')),
  }
}
export const localCards: PhotoCard[] = [
  ...Array.from(stockIndex.values(), cardOf),
  ...(snapshots as unknown[]).filter(validAsset).map(cardOf),
]
export function buildCards(updates: (CommunityPicture | SavedPhoto)[] = [], other: Asset[] = []) {
  if (!updates.length && !other.length) return localCards
  const result = new Map(localCards.map((c) => [c.key, c]))
  for (const source of [...updates, ...other])
    if (!result.has(assetKey(source))) result.set(assetKey(source), cardOf(source))
  return Array.from(result.values())
}
export const noAttribution = (item: PhotoCard) =>
  item.source.license === 'CC0' || item.source.provider === 'studio'
export const qualifies = (item: PhotoCard, filters: PhotoFilter) =>
  (!filters.medium || item.medium === filters.medium) &&
  (!filters.cc0 || item.source.license === 'CC0') &&
  (!filters.noCredit || noAttribution(item)) &&
  (!filters.provider || item.source.provider === filters.provider)

// Synonyms expand recall only within one visual subject. Never send the
// manuscript or raw search strings to an asset provider. Optional online
// discovery uses its own controlled subject vocabulary.
const concepts = [
  '互联网 网络科技 数字化 信息化 数字经济',
  '手机 智能手机 移动端',
  '芯片 半导体 处理器 集成电路 芯片制造',
  '人工智能 大模型 ai aigc 生成式ai 智能体 机器学习 深度学习 语言模型 模型训练 模型推理 智能算法 神经网络 算力',
  '机器人 机器狗 智能机器人 具身智能 人形机器人 机械臂',
  '代码 开发者 编程 写代码 程序员 软件开发 软件工程 软件系统 小程序开发 开发者工具 浏览器调试 前端开发 开源 python javascript',
  '版本发布 软件更新 程序更新 系统更新 产品更新 更新日志 新增功能 编程 软件开发 代码',
  '自动化 智能制造 制造业 生产线 智能工厂 工业制造',
  '电脑 笔记本电脑 计算机 笔电',
  '能源 清洁能源 低碳 节能 新能源 碳中和 风能 绿色能源',
  '光伏 太阳能发电 太阳能',
  '电网 电力 供电 输电',
  '科学 研究 科研 科学家 实验室',
  '太空 航天 火箭 宇航 飞船 卫星',
  '天文 观星 天文学',
  '办公室 上班族 打工人 职场 办公 上班 职业成长',
  '企业 公司 创业 商务 商业',
  '会议室 开会 会议 团队协作 协同办公',
  '写作 创作 作文 投稿 文章创作 作者 文案',
  '复盘 年终总结 工作总结 计划 目标规划 规划 年终盘点 年度回顾 新年计划 年度总结 年度计划',
  '效率 工作效率 时间管理 时间规划 待办 日程管理 专注力',
  '财报 财务 财务报告 资产负债表 财务报表 季报 现金流 财务数据 财报分析 营收',
  '金融 理财 财富 储蓄 攒钱 存款 省钱 预算 金钱 收入 存钱 投资 收益 资产 利率 基金',
  '房产 地产 房地产 楼市 住房 买房 租房 小区 住宅',
  '消费 商店 购物 商场 零售 门店',
  '快递 电商 网购 购物节 双十一',
  '物流 运输 货运 供应链 仓储',
  '读书 阅读 书本 书籍 图书 书单 书评 读书日 读书会',
  '图书馆 藏书室 书屋 书房',
  '学校 校园 开学 开学季 返校',
  '课堂 教室 上课 教师 教学 老师 教育 讲课 教师节',
  '学习 同学 学生 备考 考试 高考 中考 复习 考研 作业 自习 学业',
  '大学 高校 大学生 大学校园',
  '孩子 儿童 亲子 宝宝 小朋友 育儿 家长 孩子们 幼儿 童年 家庭教育 早教',
  '六一 儿童节',
  '心理健康 心理 情绪 焦虑 情绪管理 抑郁 减压 压力 心态 放松 身心健康',
  '睡眠 失眠 熬夜 睡觉 午休 作息 早睡',
  '健康 健康管理 养生 身体健康 保健',
  '药物 药品 药片 用药 吃药 药房',
  '医疗 医护 医院 看病 医生 护理 住院',
  '运动 健身 体育 锻炼 体育锻炼',
  '减肥 减脂 控糖 健康饮食 营养 轻食',
  '跑步 跑者 奔跑 马拉松 跑步机 晨跑 慢跑 夜跑 跑鞋 半马 全马 跑团 越野跑 越野赛 越野马拉松',
  '短跑 接力棒 接力赛 接力跑 跑道 赛跑 跑步 运动会 田径',
  '自行车 骑行 骑车 单车',
  '游泳 泳池 游泳池',
  '足球 世界杯 足球赛',
  '篮球 篮球赛',
  '徒步 登山 爬山 攀登 山野',
  '乡村 乡下 乡间 农村 乡村振兴 田园',
  '农业 农作物 农耕 耕种 农民',
  '田野 农田 田间 稻田',
  '丰收 收获 秋收 收成',
  '水稻 稻谷 稻田 大米',
  '麦田 麦穗 小麦 麦子 夏收',
  '菜园 种菜 蔬菜',
  '番茄 西红柿 番茄酱 新鲜蔬果 蔬果 果蔬 番茄炒蛋',
  '职场 职场新人 新人入职 入职 入职培训 新同事 办公室',
  '博物馆 展厅 展品 看展 艺术展 展览 展览会 展柜 布展 策展',
  '对谈 播客 话筒 访谈 麦克风 访谈节目',
  '咖啡 咖啡馆 咖啡店 拿铁 手冲 美式咖啡 卡布奇诺 coffee',
  '茶叶 茶山 茶园 采茶 春茶 绿茶 茶农 茶芽 新茶 采摘茶叶 茶田',
  '茶文化 茶道 茶壶 茶具 品茶 喝茶 饮茶',
  '奶茶 茶饮 饮品',
  '早餐 早餐店 早饭 早点',
  '烹饪 下厨 做饭 厨房 厨具',
  '食材 备菜 原料 食材清单',
  '美食 风味 小吃 菜谱 食谱 餐桌 食物 美味',
  '甜品 甜点 糕点 蛋糕 甜食 下午茶',
  '面条 拉面 汤面 挂面 面馆 煮面 鸡蛋面 拌面 热干面 细面',
  '饺子 水饺 饺子皮',
  '生日 蛋糕 庆生',
  '春节 新春 新年 过年 红灯笼 年味 除夕 拜年 迎春 年夜饭 春联',
  '元旦 跨年 年末 新年 烟花',
  '元宵 元宵节 花灯 灯会',
  '中秋 中秋节 月亮 团圆 赏月',
  '端午 端午节 龙舟 粽子',
  '春节红包 红包 压岁钱',
  '母亲节 母爱 妈妈 母亲',
  '爱情 婚礼 七夕 表白 结婚 情人节',
  '猫咪 宠物猫 猫猫 小猫 养猫 喵星人',
  '狗狗 宠物狗 小狗 养狗 犬类 汪星人',
  '大熊猫 熊猫 国宝',
  '森林 树林 林间 林地',
  '自然 生态 环保 环境保护 生态保护',
  '鸟类 鸟儿 小鸟 飞鸟 观鸟',
  '夏天 夏日 盛夏 夏季 大暑 小暑 夏至 立夏',
  '春天 春季 春日 春分 立春 踏青 春游',
  '秋天 秋日 秋季 深秋 秋色 金秋 秋分 立秋',
  '冬天 冬季 寒冬 冬日 冬至 立冬 大寒 小寒',
  '冰雪 下雪 降雪 雪景 初雪 小雪 大雪 雪花',
  '荷花 莲花 荷塘 荷叶 赏荷',
  '樱花 樱花季 赏樱',
  '梅花 腊梅 红梅',
  '花朵 鲜花 花卉 花海 赏花 花开',
  '盆栽 绿植 园艺 养花 花盆 盆景 换盆 浇花 花卉养护',
  '夕阳 日落 黄昏 暮色 傍晚 晚霞 落日',
  '清晨 日出 晨光 早晨 黎明 朝阳',
  '夜空 星空 星辰 星星 银河 星河',
  '海边 海滩 海岸 海岛 沙滩 大海 海浪 海水 海滨 海景 大海边',
  '湖水 湖泊 湖畔 湖边 湖面',
  '山水 山峦 群山 山峰 山川 山间',
  '旅行 旅途 旅游 旅程 出游 游记 出发 度假 出行',
  '火车 铁路 列车 高铁 绿皮车',
  '航班 飞机 机场 坐飞机 航空',
  '露营 帐篷 野营',
  '都市 城市 城市风光',
  '老街 巷子 街巷 老城 街景 街道 小巷 老城区 古镇 老街区 城市漫步 古街',
  '古建 古建筑 传统建筑 中式建筑',
  '博物馆 展馆 美术馆',
  '音乐 音符 歌曲 听歌 旋律',
  '摄影 拍照 相机 镜头 摄影课 外拍 取景',
  '绘画 美术 画画 画笔 水彩 写生 素描 美术课 国画 展览 美术展 画展 画室',
  '声音 播客 音频 录音 电台 音乐节目',
  '招聘 求职 简历 面试 人才引进 校招 就业 应聘 入职 离职 转岗 职业规划 职业发展',
  '退休 养老保险 养老金 长者 银发族 银发经济 老年人 适老化',
  '社区服务 社区服务中心 物业服务 便民 社工 居委会 社区活动',
  '展会 展销会 发布会 新品发布 产品发布 产品的发布 新产品发布 线下发布 路演 研讨会',
  '社交媒体 带货 直播电商 直播间 直播带货 电商直播',
  '诈骗 骗局 反诈 电信诈骗 防骗 骗术 诈骗短信 防诈骗 防范诈骗 诈骗分子 反诈宣传',
  '气象预警 暴雨 暴雨预警 风暴 防汛 暴风雨 防台风 强降雨 台风预警 雷电预警',
  '高铁 高铁票 动车 城际列车 城际铁路 春运 铁路出行 回家过年',
  '健康管理 慢病 慢性病 体检 健康档案 健康监测 血压 血糖 慢病管理',
  '家常菜 中餐 一日三餐 家常美食 厨艺 做菜 烹调 美食教程',
  '市集 菜市场 农贸市场 果蔬 买菜 生鲜 农副产品 农产品',
  '茶艺 茶席 饮茶 茶文化 功夫茶 冲茶 泡茶 品茗',
  '毛笔 书法 水墨画 水墨 丹青 国画 笔墨 中国画',
  '复盘 月度总结 年度总结 总结 年终回顾 年度盘点 回顾与总结',
  '故宫 紫禁城 故宫博物院 北京故宫 红墙 宫墙',
  '亲子 亲子游 带娃 遛娃 陪娃 亲子时光 陪孩子',
  '放松身心 情绪管理 心理咨询 心理调节 疗愈 自我关怀 焦虑 内耗',
  '微信 公众号 微信公众号 新媒体 自媒体 内容运营 公众号运营 图文编辑 排版',
].map((v) => v.split(' '))
const related = new Map<string, Set<string>>()
for (const group of concepts)
  for (const term of group) {
    const pool = related.get(term) ?? new Set<string>()
    group.forEach((w) => pool.add(w))
    related.set(term, pool)
  }
// "训练" and "练习" also describe model training, recovery and homework.
// The scene must be supported by a concrete cue such as 篮球 or 芭蕾.
const weak = new Set(
  '生活 工作 温暖 绿色 蓝色 传统 发展 文化 关注 保护 自己 清晰 调整 出发 传统文化 未来 时间 休息 思考 计划 朋友 坚持 记录 运动 训练 练习 健康 科技 创新 旅行 公司 企业 城市 设计 人们 快乐 选择 成长 希望 体验 关系 假期 空间 创意 中国 红色 黄色 色彩 收获 机会 新年 放松 交通 自然 管理 周末 团队 节奏 倒计时 科普 讨论 声音 目标 时代 伙伴 实习期 发布 经验 居民朋友 介绍 读者 热气腾腾 通道 提醒 速度 镜头 产品 日历 地点 时间安排 预约 说明 联系 交流 参与 编辑 夜色 反馈 工具 研发 忙碌 郊外 等待 桌面 楼梯 作者 留言 常见问题 途经 现场'.split(
    ' ',
  ),
)
const places =
  '北京 上海 香港 深圳 成都 重庆 武汉 南京 杭州 苏州 西安 青岛 广州 大连 天津 西湖 三峡 云南 四川 西藏 新疆 内蒙古 甘肃 厦门 大理 丽江 黄山 长城 日本 北海道 新西兰 美国 英国 韩国 法国 意大利'.split(
    ' ',
  )
function wordsFor(card: PhotoCard) {
  const tags = new Set(card.tags)
  // Online captions have no editorial tags. Only use exact words present in
  // their titles. A short generic title cannot introduce an unrelated subject.
  if (card.source.provider === 'forum' || card.source.provider === 'kylinFeed')
    for (const term of related.keys()) if (card.label.includes(term)) tags.add(term)
  return tags
}
const dictionaries = new WeakMap<PhotoCard[], ReturnType<typeof makeDictionary>>()
function makeDictionary(cards: PhotoCard[]) {
  const occurrences = new Map<string, { card: PhotoCard; exact: boolean }[]>()
  for (const card of cards) {
    const tags = wordsFor(card)
    const words = new Set(tags)
    for (const word of tags) related.get(word)?.forEach((w) => words.add(w))
    for (const word of words) {
      if (word.length < 2 || word.length > 26 || (/^[0-9]+$/.test(word) && word !== '520')) continue
      const pairs = occurrences.get(word) ?? []
      pairs.push({ card, exact: tags.has(word) })
      occurrences.set(word, pairs)
    }
  }
  // Twenty pictures from the same search carry the same tags. Counting
  // them twenty times would progressively devalue that topic in future drafts.
  const rarity = new Map<string, number>()
  for (const [word, rows] of occurrences) {
    const count = new Set(
      rows.map(({ card }) => (isSavedPhoto(card.source) ? 'topic:' + card.source.subject : card.key)),
    ).size
    rarity.set(word, 1 + Math.min(2.1, Math.log(1 + 110 / count) * 0.5))
  }
  const pattern = Array.from(occurrences.keys())
    .sort((a, b) => b.length - a.length)
    .map((w) => {
      if (w === '520') return '(?<![a-z0-9])520(?![a-z0-9元个张次万亿斤件天人台公里米])'
      const escaped = w.replace(/[.*+?^{}()|[\]\\$]/g, '\\$&')
      return /^[a-z]+$/.test(w) ? '(?<![a-z])' + escaped + '(?![a-z])' : escaped
    })
    .join('|')
  return { occurrences, rarity, pattern: new RegExp(pattern || '(?!)', 'gu') }
}
function dictionary(cards: PhotoCard[]) {
  let d = dictionaries.get(cards)
  if (!d) {
    d = makeDictionary(cards)
    dictionaries.set(cards, d)
  }
  return d
}

export type PhotoChoice = { card: PhotoCard; score: number; matches: string[] }
type Section = { start: number; after: number; heading: string; text: string; caption: string }
export type PhotoSlot = Section & { choices: PhotoChoice[] }
export type Placement = { after: number; card: PhotoCard; src: string }
export function existingPictureKeys(article: Article) {
  const used = new Set<string>()
  const add = (credits: PictureSource[]) => credits.forEach((v) => used.add(assetKey(v)))
  function scan(n: Node) {
    if (n.type === 'image') add(cleanCredits(n.attrs?.credits))
    n.content?.forEach(scan)
  }
  scan(article.body)
  add(cleanCredits(article.coverCredits))
  return used
}
// Reading prompts and credits near the end of an article are not evidence of
// an editorial subject. Keep the paragraph intact and exclude it from scoring.
function boilerplate(s: string) {
  if (s.length > 120) return false
  return (
    /^(?:(?:撰文|审核|摄影|咨询电话|热线|责编|文字|编审|主持|策划|统筹|联系电话|地址|版权声明)\s*[：:/／|｜]|本文(?:作者|来源|转载|首发)|图片来源|图文来源|参考资料[：:]|免责声明[：:]|编辑[：:]|供稿[：:]|转载(?:请|自)|扫码关注|长按(?:上方|下方|识别|二维码)|点击(?:下方|上方|阅读原文)|欢迎关注|往期(?:回顾|推荐))/.test(
      s,
    ) ||
    /(?:点[个一下击]{0,3}[“「"]?在看|关注(?:我们|本|该|这个|我的|我们的)?(?:微信)?公众号|长按.{0,6}二维码|扫描.{0,6}二维码|点个赞|点赞.{0,8}(?:转发|收藏|在看))/.test(
      s,
    )
  )
}
const hasImage = (n: Node): boolean => n.type === 'image' || !!n.content?.some(hasImage)
function regions(article: Article) {
  const nodes = article.body.content ?? []
  const sections: Section[] = []
  let heading = '',
    text = '',
    start = 0,
    after = -1,
    covered = false
  const finish = () => {
    if (!covered && after >= 0 && text.trim())
      sections.push({ start, after, heading, text, caption: nodeText(nodes[after]).trim().slice(0, 72) })
    text = ''
    heading = ''
    after = -1
    covered = false
  }
  for (const [i, node] of nodes.entries()) {
    if (node.attrs?.pcBand) continue
    if (node.type === 'heading') {
      finish()
      start = i
      heading = nodeText(node).trim()
      continue
    }
    if (hasImage(node)) {
      covered = true
      if (!heading && text) {
        finish()
        start = i + 1
      }
      continue
    }
    if (!['paragraph', 'blockquote', 'bulletList', 'orderedList'].includes(node.type ?? '')) continue
    const value = nodeText(node).trim()
    if (
      !value ||
      node.attrs?.variant === 'caption' ||
      (node.attrs?.variant === 'note' && (after >= 0 || heading)) ||
      boilerplate(value)
    )
      continue
    if (!heading && text && (text.length >= 150 || (text.length >= 22 && value.length >= 22))) {
      finish()
      start = i
    }
    if (after < 0) after = i
    text += ' ' + value
  }
  finish()
  return sections.slice(0, 128)
}
// An address or booking instruction rarely needs an illustration. Do
// not let an incidental transport noun displace the article's main subject.
const logistics =
  /(?:服务热线|咨询热线|联系方式|预约|咨询|报名|购票|联系|投递|入场|交通|到达|乘车|出行|停车|导航|付款|支付|入馆|离馆|退场|集合|如何参加|如何参与)(?:电话|须知|地址|时间|方式|提醒|办法|通道|指引|指南|路线|热线|入口|流程|信息|说明)?[】\]：:]?\s*$/
export function articleSubjects(article: Article, extra: Subject[] = []) {
  const parts = regions(article).filter((s) => !logistics.test(s.heading))
  if (!parts.length && !article.title.trim()) return []
  return suggestSubjects(article.title, parts, 3, extra)
}
function rankSection(
  title: string,
  part: Section,
  dict: ReturnType<typeof makeDictionary>,
  filter: PhotoFilter,
  first: boolean,
  used?: ReadonlySet<string>,
) {
  if (logistics.test(part.heading) && !/铁路|地铁|公交|高铁|停车|交通|出行|路线|自驾|旅行/.test(title))
    return []
  const candidates = new Map<string, PhotoChoice>()
  const parts = [normalize(part.heading), normalize(part.text.slice(0, 12000)), normalize(title)]
  const location = places.filter((place) => parts.some((t) => t.includes(place)))
  const hasTitle = parts[0].length > 0
  const leadIn =
    first &&
    (!hasTitle ||
      /(?:安排|简介|前言|序言|开篇|导语|写在前面|背景|概览|看点|日程|亮点|开场|赛事介绍)$/.test(parts[0]))
  const context = parts.join(' ')
  const headline = parts[0] + ' ' + parts[2]
  const culinary =
    /餐厅|厨房|食谱|番茄|菜谱|做饭|西红柿|美食|下厨|烹饪|菜肴|做菜|面条|鸡蛋|一日三餐|几顿饭/.test(context)
  const transit = /交通|轨道|公交|出行|通勤|列车|乘车|换乘|线路|车票|铁道|航运|港口|货运|物流|航线/.test(
    headline,
  )
  const hitSet = new Set<string>()
  for (const [idx, text] of parts.entries()) {
    if (idx === 2 && !first && !hitSet.size) continue
    const frequency = new Map<string, number>()
    // URLs, image paths and e-mail addresses are not article subjects.
    for (const [word] of text
      .replace(/https?:\/\/\S+|[\w.-]+@[\w.-]+|(?:点击|点开|点此|戳)?[“「"]?阅读原文[”」"]?/g, ' ')
      .matchAll(dict.pattern)) {
      if (frequency.size > 60) break
      if (
        /^[一二三四五六七八九十]{1,2}月$/.test(word) &&
        !/花期|赏花|花开|春风|秋天|冬日|盛夏|四季|踏青|初春|春日/.test(context)
      )
        continue
      if (word === '520' && idx === 1 && !/表白|情人|浪漫|爱情|我爱你|送花/.test(text)) continue
      if (word === '实验' && culinary && !/化学|科学|物理|显微镜|实验室|研究所|科研|生物学/.test(context))
        continue
      if (
        word === '装修' &&
        /展览|展厅|博物馆|展馆|美术馆|书店|画展/.test(headline) &&
        !/家装|室内设计|住宅/.test(headline)
      )
        continue
      if (word === '阅读' && /阅读量|阅读数|阅读时长/.test(text) && !/书籍|读书|书店|书单/.test(headline))
        continue
      // A scale model is a poor illustration of a statistical or ML model.
      if (
        word === '模型' &&
        /人工智能|机器学习|训练数据|(?:财务|统计|数据|预测|算法|大)模型|模型(?:训练|推理|参数)/.test(context)
      )
        continue
      frequency.set(word, (frequency.get(word) ?? 0) + 1)
    }
    for (const [word, count] of frequency) {
      const entries = dict.occurrences.get(word)!
      const rare = dict.rarity.get(word)!
      const factor =
        idx === 0
          ? 4.4
          : idx === 1
            ? 2.05
            : leadIn && !hitSet.size
              ? 3.5
              : leadIn && word.length >= 4
                ? 3.15
                : leadIn
                  ? 1.8
                  : 0.75
      for (const { card, exact } of entries) {
        if (used?.has(card.key) || !qualifies(card, filter)) continue
        if (
          idx === 1 &&
          /^(?:地铁|公交|地铁站|通勤|车站|打车|导航|停车场|码头|港口)$/.test(word) &&
          !parts[0].includes(word) &&
          !parts[2].includes(word) &&
          !transit
        )
          continue
        if (idx === 2 && !leadIn && !hitSet.has(card.key)) continue
        // A qualifying subject narrows which visual interpretation makes sense.
        if (
          card.tags.includes('无人机') &&
          /相机|摄影|拍照|取景|外拍/.test(word) &&
          !/无人机|航拍|飞行|航空/.test(context)
        )
          continue
        if (
          card.tags.includes('直播带货') &&
          /^直播/.test(word) &&
          !/带货|电商|店铺|购物|商品|下单|促销|商家|主播选品/.test(context)
        )
          continue
        if (
          card.tags.includes('种植') &&
          card.tags.includes('咖啡') &&
          !/庄园|种植|咖啡果|产地|农业|采摘|咖啡树|咖农/.test(context)
        )
          continue
        if (card.tags.includes('宠物') && /机器人|机器狗|机器犬/.test(context) && !/宠物|领养/.test(context))
          continue
        if (
          card.tags.includes('动物') &&
          /^(?:游泳|游泳池|泳池)$/.test(word) &&
          !/企鹅|动物|海洋生物|水族馆/.test(context)
        )
          continue
        if (
          card.tags.includes('水果') &&
          /宠物|领养|救助站|苹果公司|芯片|手机|macbook|iphone|耳机/.test(context) &&
          !/水果|种植|果园|果蔬|苹果树|果汁/.test(context)
        )
          continue
        if (card.tags.includes('宠物') && !/萌宠|猫|狗|毛孩|宠物|犬类/.test(context)) continue
        if (
          /^(?:电脑|手机|耳机|相机)$/.test(word) &&
          /无需|不必|需要自带|准备好|自行携带|自备|请携带/.test(context) &&
          !parts[2].includes(word)
        )
          continue
        if (
          word === '清明' &&
          card.tags.includes('茶园') &&
          /青团|扫墓|祭扫|追思/.test(context) &&
          !/茶叶|采茶|春茶|茶园/.test(context)
        )
          continue
        if (location.length && card.tags.some((w) => places.includes(w) && !location.includes(w))) continue
        // A named landmark is more specific than the city it belongs to.
        if (parts.some((t) => /故宫|紫禁城/.test(t)) && word === '北京' && !card.tags.includes('故宫'))
          continue
        if (card.tags.includes('小熊猫') && !parts.some((t) => t.includes('小熊猫'))) continue
        if (
          card.tags.includes('大熊猫') &&
          parts.some((t) => t.includes('小熊猫')) &&
          !parts.some((t) => t.includes('大熊猫'))
        )
          continue
        if (
          (card.source.provider === 'forum' || card.source.provider === 'kylinFeed') &&
          (!exact || weak.has(word))
        )
          continue
        const confidence = exact ? 1 : 0.54
        if (weak.has(word) && !exact) continue
        if (idx < 2) hitSet.add(card.key)
        const result = candidates.get(card.key) ?? { card, score: 0, matches: [] }
        const primary = normalize(card.label).includes(word) ? 1.28 : 1
        if (idx < 2 && exact && places.includes(word)) result.score += 2 * rare
        result.score +=
          factor *
          rare *
          primary *
          confidence *
          (weak.has(word) ? 0.31 : 1) *
          (1 + Math.min(count - 1, 3) * 0.12) *
          (word.length > 2 ? 1.16 : 1)
        if (!result.matches.includes(word)) result.matches.push(word)
        candidates.set(card.key, result)
      }
    }
  }
  const results = Array.from(candidates.values()).filter((c) => {
    const meaningful = c.matches.filter((w) => !weak.has(w))
    if (c.score < 2.1 || !meaningful.length) return false
    // In a longer passage a single incidental object (e.g. “手机只剩一格
    // 信号” on a hike) is rarely a good summary of the whole section.
    const word = meaningful[0]
    if (
      meaningful.length === 1 &&
      !headline.includes(word) &&
      /^(?:装修|公园|春天|下雨|散步|客厅|早晨|桌面|午后|手机|录音|清晨|夜晚|骑车|工程师|相机)$/.test(word) &&
      parts[1].indexOf(word) === parts[1].lastIndexOf(word)
    )
      return false
    if (
      meaningful.length === 1 &&
      !parts[0].includes(word) &&
      !parts[2].includes(word) &&
      parts[1].length > 65 &&
      parts[1].indexOf(word) === parts[1].lastIndexOf(word)
    )
      return false
    return true
  })
  for (const r of results) {
    if (r.card.source.license === 'CC0') r.score *= 1.04
    if (isSavedPhoto(r.card.source) && r.card.source.license === 'CC0') {
      const precise = r.matches.some((w) => !weak.has(w) && r.card.tags.includes(w) && parts[0].includes(w))
      r.score *= precise ? 1.32 : 1.17
    }
    if (r.card.medium === 'photo') r.score *= 1.012
    if (r.card.source.provider === 'forum' || r.card.source.provider === 'kylinFeed') r.score *= 0.89
  }
  // Equal saved results keep gallery order (newest first), not the hash
  // order of their image bytes. Keep built-in results deterministic.
  return results
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const savedA = isSavedPhoto(a.card.source),
        savedB = isSavedPhoto(b.card.source)
      if (savedA || savedB) return Number(savedB) - Number(savedA)
      return a.card.key.localeCompare(b.card.key)
    })
    .slice(0, 40)
}
// Anchor a suggestion to the paragraph that actually mentions its subject.
// Never split a paragraph, quotation or list. If the heading is the only
// match, keep the first paragraph with it before inserting the picture.
function anchor(article: Article, part: Section, choice: PhotoChoice) {
  const nodes = article.body.content ?? []
  let best = 0,
    after = part.after,
    caption = part.caption
  if (!part.heading) return { after, caption }
  for (let i = part.after; i < nodes.length; i++) {
    const n = nodes[i]
    if (n.type === 'heading' || hasImage(n)) break
    if (
      !['paragraph', 'blockquote', 'bulletList', 'orderedList'].includes(n.type ?? '') ||
      n.attrs?.variant === 'caption'
    )
      continue
    const value = nodeText(n).trim()
    if (boilerplate(value)) continue
    const normalized = normalize(value)
    const score = choice.matches.reduce(
      (sum, m) => sum + (normalized.includes(m) ? (weak.has(m) ? 0.25 : 1) : 0),
      0,
    )
    if (score > best) {
      best = score
      after = i
      caption = value.slice(0, 72)
    }
  }
  return { after, caption }
}
export function matchArticle(article: Article, cards = localCards, filter: PhotoFilter = {}): PhotoSlot[] {
  const used = existingPictureKeys(article),
    dict = dictionary(cards)
  const parts = regions(article)
  const plans = parts
    .map((part, i) => ({ ...part, choices: rankSection(article.title, part, dict, filter, i === 0) }))
    .filter((p) => p.choices.length)
    .sort((a, b) => b.choices[0].score - a.choices[0].score || a.after - b.after)
  const selected: PhotoSlot[] = []
  const topics = new Set<string>()
  const nodes = article.body.content ?? []
  const illustrated = (i: number) => !!nodes[i] && !nodes[i].attrs?.pcBand && hasImage(nodes[i])
  for (const p of plans) {
    if (selected.length >= Math.min(6, filter.limit ?? 4)) break
    // Score against the best eligible match before removing used photos.
    // Repeated trials cannot promote a previously rejected weak association.
    const picks = p.choices.filter((c) => !used.has(c.card.key) && c.score >= p.choices[0].score * 0.32)
    if (!picks.length) continue
    if (!p.heading && topics.has(picks[0].matches[0])) continue
    if (
      !p.heading &&
      p.text.length < 65 &&
      !picks[0].matches.some((term) => normalize(p.text).includes(term)) &&
      selected.some((s) => s.choices[0].matches.some((term) => picks[0].matches.includes(term)))
    )
      continue
    if (!p.heading && p.text.length < 75) {
      // Re-running a trial must keep the same breathing room as the first
      // pass. A photo inserted after a neighbour is one row past that text.
      if (
        illustrated(p.after - 1) ||
        illustrated(p.after + 1) ||
        (nodes[p.after + 1]?.type === 'paragraph' && illustrated(p.after + 2))
      )
        continue
      if (selected.some((s) => Math.abs(s.after - p.after) <= 1 && s.text.length < 75)) continue
    }
    selected.push({ ...p, ...anchor(article, p, picks[0]), choices: picks })
    used.add(picks[0].card.key)
    topics.add(picks[0].matches[0])
  }
  return selected.sort((a, b) => a.after - b.after)
}
const concreteCoverCue = (word: string) =>
  !weak.has(word) &&
  !broadVisualHint(word) &&
  !/^(一封信|来信|寄语|致辞|日记|指南|新同事|分享|小结|活动|回顾|报告|开放日|家庭|成长|家人|读者来信)$/.test(
    word,
  )

// A cover can reflect the headline even if every body section is a
// schedule or already illustrated. The in-text matcher stays conservative.
export function matchCovers(article: Article, cards = localCards, filter: PhotoFilter = {}) {
  const direct = rankSection(
    article.title,
    { start: 0, after: 0, text: '', heading: '', caption: '' },
    dictionary(cards),
    filter,
    true,
    existingPictureKeys(article),
  )
  const slots = matchArticle(article, cards, { ...filter, limit: 4 })
  // A letter is a format, and an audience isn't necessarily the subject.
  // Keep a concrete headline (even a seasonal event) first. Where the
  // headline is broad, prefer evidence in an actual section heading.
  const focus =
    direct[0] && !direct[0].matches.some(concreteCoverCue)
      ? slots.find((s) =>
          s.choices[0].matches.some((word) => concreteCoverCue(word) && normalize(s.heading).includes(word)),
        )?.choices[0]
      : undefined
  const options = [
    ...(focus ? [focus] : []),
    ...(focus ? [] : direct.slice(0, 1)),
    ...slots.map((s) => s.choices[0]),
    ...direct.slice(focus ? 0 : 1),
    ...slots.flatMap((s) => s.choices),
  ]
  const distinct = new Map<string, PhotoChoice>()
  for (const entry of options) if (!distinct.has(entry.card.key)) distinct.set(entry.card.key, entry)
  return [...distinct.values()].slice(0, Math.max(0, Math.min(20, filter.limit ?? 4)))
}
export function placeImages(article: Article, places: Placement[], cover = false): Article {
  if (!places.length) return article
  const nodes = article.body.content ?? []
  const byIndex = new Map<number, Placement>(),
    keys = existingPictureKeys(article)
  for (const p of places) {
    if (
      !nodes[p.after] ||
      !Number.isInteger(p.after) ||
      !['paragraph', 'blockquote', 'bulletList', 'orderedList'].includes(nodes[p.after].type ?? '') ||
      hasImage(nodes[p.after]) ||
      keys.has(p.card.key) ||
      byIndex.has(p.after) ||
      !safeImage(p.src) ||
      !p.src.startsWith('data:image/')
    )
      throw Error('配图或落点无效，请重新匹配')
    byIndex.set(p.after, p)
    keys.add(p.card.key)
  }
  const content = nodes.flatMap((n, i) => {
    const at = byIndex.get(i)
    return at ? [n, imageNode(at.src, at.card.label, 100, [at.card.source])] : [n]
  })
  const first = Array.from(byIndex.values()).sort((a, b) => a.after - b.after)[0]
  return {
    ...article,
    body: { ...article.body, content },
    ...(cover && !article.cover ? { cover: first.src, coverCredits: [first.card.source] } : {}),
  }
}
export function searchCards(cards: PhotoCard[], value: string, filters: PhotoFilter = {}) {
  const terms = normalize(value)
    .split(/[\s,，、]+/)
    .filter(Boolean)
  const rated = cards
    .filter((c) => qualifies(c, filters))
    .map((card) => {
      let score = 0
      for (const term of terms) {
        if (normalize(card.label) === term) score += 14
        else if (normalize(card.label).includes(term)) score += 9
        else if (card.tags.includes(term)) score += 7
        else if (card.tags.some((t) => t.includes(term))) score += 4
        else if (card.tags.some((t) => related.get(t)?.has(term))) score += 3
        else if (normalize(card.source.maker).includes(term)) score += 1
        else return { card, score: -1 }
      }
      if (terms.length && score > 0 && isSavedPhoto(card.source)) score += 0.1
      return { card, score }
    })
    .filter((row) => row.score >= 0)
  return rated.sort((a, b) => b.score - a.score).map((row) => row.card)
}
