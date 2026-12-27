import { isPlatform, platformNames, type Platform } from './china.ts'
import { agent, day, isoDay, readJson, readLimited, type ReadJson } from './sources.ts'

export const boards = { wiki: '中文维基阅读榜', tech: 'Hacker News 科技话题', search: 'Google 趋势' }
export type Board = keyof typeof boards
export type Category =
  '生活' | '教育' | '职场' | '观察' | '时令' | '文娱' | '阅读' | '出行' | '自然' | '体育' | '科技'
export type Trend = {
  board: Board | Platform | 'own'
  category: Category
  label: string
  sourceId: string
  score: number
  rank?: number
  date: string
  region?: 'HK' | 'TW'
  posted?: number
}
export const trendsTTL = 60 * 60 * 1000
export const wikiUrl = (date: string) =>
  'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/zh.wikipedia/all-access/' +
  date.replaceAll('-', '/')
export const techUrl = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30'
export const area = (t: Trend) => (t.region === 'HK' ? '香港' : t.region === 'TW' ? '台湾' : '')
export const boardName = (t: Trend) =>
  t.board === 'own'
    ? '自拟选题'
    : isPlatform(t.board)
      ? platformNames[t.board]
      : boards[t.board] + (t.region ? ' · ' + area(t) : '')
export const sourceOf = (t: Trend) =>
  isPlatform(t.board) || t.board === 'own'
    ? ''
    : t.board === 'search'
      ? 'https://trends.google.com/trending?geo=' + (t.region === 'TW' ? 'TW' : 'HK')
      : t.board === 'wiki'
        ? 'https://zh.wikipedia.org/wiki/' + encodeURIComponent(t.sourceId)
        : 'https://news.ycombinator.com/item?id=' + encodeURIComponent(t.sourceId)
export const trendInfo = (t: Trend) =>
  t.board === 'own'
    ? '本地生成'
    : isPlatform(t.board)
      ? '榜单第 ' + t.rank + ' 位'
      : t.board === 'search'
        ? '搜索量约 ' + t.score.toLocaleString('zh-CN') + '+'
        : t.board === 'wiki'
          ? '浏览 ' + t.score.toLocaleString('zh-CN') + ' 次 · 第 ' + t.rank + ' 名'
          : '讨论帖 ' + t.score.toLocaleString('zh-CN') + ' 分'
export const recent = (t: Trend, now: number) => {
  if (t.board !== 'wiki' && t.posted !== undefined)
    return t.posted <= now && now - t.posted <= (t.board === 'search' ? 1 : 2) * day
  const diff = Date.parse(isoDay(now)) - Date.parse(t.date)
  return diff >= 0 && diff <= (t.board === 'wiki' ? 3 : 2) * day
}

// An editorial allow-list. Do not turn an arbitrary news title, a person's
// name, or a graphic event into a commercial headline automatically.
const culture: [Category, RegExp][] = [
  [
    '时令',
    /^(?:春节|春節|除夕|元宵[節节]|清明[節节]?|端午[節节]|七夕[節节]?|中秋[節节]|重[陽阳][節节]|冬至|夏至|[聖圣][誕诞][節节]|元旦|新年|万圣节|世界[读讀][书書]日|[復复]活[節节]|感恩[節节]|[母父][親亲][節节]|二十四[節节][氣气]|立春|立夏|立秋|立冬|情人[節节]|[節节][禮礼]日)$/,
  ],
  [
    '文娱',
    /_\((?:\d{4}年)?(?:[中美日英法德港台韓韩国國灣湾大陆陸]{0,5})?(?:[電电]影|[電电][視视][劇剧]|[動动][畫画]|[電电][視视][動动][畫画]|[動动][畫画][電电]影)\)$/,
  ],
  [
    '阅读',
    /_\((?:小[說说]|[書书]籍|散文|[詩诗]集|漫画|漫畫)\)$|(?:[圖图][書书][館馆]|博物[館馆]|[書书]展|[讀读][書书][節节])$/,
  ],
  [
    '出行',
    /(?:地[鐵铁]|地[鐵铁]\d{1,2}[號号][線线]|高速[鐵铁]路|高[鐵铁]|國家公園|国家公园|[園园]博[會会]|[風风]景[區区]|[動动]物[園园]|植物[園园])$/,
  ],
  [
    '自然',
    /(?:流星雨|月全[食蝕]|日全[食蝕]|彗星|[極极]光|星座|太[陽阳]系|航天器|[銀银]河系|月球|[櫻樱]花|[銀银]杏|[紅红][葉叶]|[鯨鲸][魚鱼])$/,
  ],
  [
    '体育',
    /(?:世界[杯盃]|[錦锦][標标][賽赛]|[網网]球公[開开][賽赛]|[馬马]拉松|[廣广]州[運运][動动][會会]|[奧奥]林匹克[運运][動动][會会]|[籃篮]球[聯联][賽赛]|足球[聯联][賽赛])$/,
  ],
  [
    '科技',
    /^(?:人工智[能慧]|生成式人工智[能慧]|[機机]器人|量子[計计]算[機机]?|[開开]源[軟软][體件]|[電电][動动][汽車车]{1,2}|太空望[遠远][鏡镜]|ChatGPT|Linux|Python_\(programming_language\))$/i,
  ],
]
const reject =
  /死|杀|殺|暴|毒|袭|襲|[戰战][爭争役]|[軍军]事|災|灾|成人|情色|色情|性侵|赌博|賭|選舉|选举|总统|總統|[黨党]|[抗抵]议|恐怖|炸|案$|列表|爭議|争议|事故|[對对]撞|[罷罢]免|[瘟疫]情/
const safeTopic = /^[\p{L}\p{N}·_，、！：；《》.（）()\-]{1,38}$/u
type ArticleStat = { article: string; views: number; rank: number }
type WM = {
  items?: {
    project: string
    access: string
    year: string
    month: string
    day: string
    articles?: ArticleStat[]
  }[]
}
export function parseWiki(raw: unknown, date: string): Trend[] {
  const row = (raw as WM)?.items?.[0]
  if (
    !row ||
    row.project !== 'zh.wikipedia' ||
    row.access !== 'all-access' ||
    [row.year, row.month, row.day].join('-') !== date ||
    !Array.isArray(row.articles)
  )
    throw Error('阅读榜尚未发布')
  const found: Trend[] = []
  for (const a of row.articles.slice(0, 1000)) {
    const id = a?.article
    if (
      typeof id !== 'string' ||
      !safeTopic.test(id) ||
      reject.test(id) ||
      !Number.isSafeInteger(a.views) ||
      a.views <= 0 ||
      !Number.isInteger(a.rank) ||
      a.rank < 1 ||
      a.rank > 1000
    )
      continue
    const category = culture.find(([, pattern]) => pattern.test(id))?.[0]
    if (!category) continue
    const label = id
      .replace(/_\([^)]+\)$/, '')
      .replaceAll('_', ' ')
      .trim()
    if (
      !label ||
      label.length > 20 ||
      found.some((x) => x.label === label) ||
      found.filter((x) => x.category === category).length >= 3
    )
      continue
    found.push({ board: 'wiki', category, label, sourceId: id, score: a.views, rank: a.rank, date })
  }
  // Surface a mix of interests before showing another item of the same kind.
  const primary = found.filter((t, i) => found.findIndex((a) => a.category === t.category) === i)
  return [...primary, ...found.filter((t) => !primary.includes(t))].slice(0, 9)
}

const tags: [string, RegExp][] = [
  ['机器人与自动化', /\brobot(?:s|ics|ic)?\b/i],
  ['开源软件', /\bopen[ -]?source\b|github|gitlab|\bfoss\b/i],
  [
    '人工智能',
    /\b(?:AI|LLMs?|GPT[-\d.]*|ChatGPT|Claude|OpenAI|Gemini|Anthropic|DeepSeek|machine learning|neural networks?|inference|AI agents?)\b/i,
  ],
  ['消费电子', /\b(?:smartphone|laptop|Android|iPhone|MacBook|smartwatch|iPad|USB[- ]C)\b/i],
  ['芯片与算力', /\b(?:GPU[s]?|CPU[s]?|chips?|Nvidia|semiconductors?|TSMC)\b/i],
  ['太空探索', /\b(?:NASA|rocket|moon|Mars|satellite|spacecraft|SpaceX|Artemis)\b/i],
  ['阅读与写作', /\b(?:fiction|libraries|books?|writing|kindle|e-books?)\b/i],
  ['产品设计', /\b(?:UX|typography|design system|user interface|fonts?)\b/i],
  [
    '能源与出行',
    /\b(?:EV|electric vehicles?|electric cars?|batteries|battery|solar energy|wind power|trains?|bikes?|cycling)\b/i,
  ],
  [
    '数字生活',
    /\b(?:social media|social network|smart home|smart devices|photos|digital cameras?|e-ink|eink)\b/i,
  ],
  ['浏览器', /\b(?:browser[s]?|Firefox|Chrome|Safari|Chromium|WebKit|Ladybird)\b/i],
  ['操作系统', /\b(?:NixOS|Linux|Unix|macOS|Windows|Ubuntu|Debian|KDE)\b/i],
  [
    '软件开发',
    /\b(?:programming|programmers?|developers?|databases?|Rust|Go(lang)?|JavaScript|TypeScript|Python|CSS|SQLite)\b/i,
  ],
]
type Hit = { _tags?: string[]; points: number; objectID: string; title: string; created_at_i: number }
export function parseTech(raw: unknown, now: number): Trend[] {
  const hits = (raw as { hits?: Hit[] })?.hits
  if (!Array.isArray(hits)) throw Error('科技话题格式有变')
  const result: Trend[] = []
  for (const h of hits.slice(0, 35)) {
    const time = h?.created_at_i * 1000
    if (
      !Array.isArray(h?._tags) ||
      !h._tags.includes('front_page') ||
      !h._tags.includes('story') ||
      typeof h.title !== 'string' ||
      !Number.isSafeInteger(time) ||
      time > now ||
      now - time > 2 * day ||
      !Number.isSafeInteger(h.points) ||
      h.points < 10 ||
      typeof h.objectID !== 'string' ||
      !/^\d{1,14}$/.test(h.objectID) ||
      /suicide|accident|election|murder|attack|terror|death|\bwar\b|breach|backdoor|exploit|malware|vulnerability|lawsuit|leak|politic|gambling|sexual|porn/i.test(
        h.title,
      )
    )
      continue
    const tag = tags.find(([, p]) => p.test(h.title))
    if (!tag || result.some((a) => a.label === tag[0])) continue
    result.push({
      board: 'tech',
      category: tag[0] === '阅读与写作' ? '阅读' : tag[0] === '太空探索' ? '自然' : '科技',
      label: tag[0],
      sourceId: h.objectID,
      score: h.points,
      date: isoDay(time),
      posted: time,
    })
  }
  return result.slice(0, 6)
}
export async function readTrends(board: Board, now: number, read: ReadJson = readJson): Promise<Trend[]> {
  if (board === 'search') return readSearch(now)
  if (board === 'tech') return parseTech(await read(techUrl), now)
  for (let n = 1; n <= 3; n++) {
    const date = isoDay(now - n * day)
    try {
      return parseWiki(await read(wikiUrl(date)), date)
    } catch (e) {
      // Only try earlier dates when a daily report is not yet available.
      if (n === 3 || !(e instanceof Error && ['阅读榜尚未发布', '上游尚未发布'].includes(e.message))) throw e
    }
  }
  return []
}

// RSS is fetched by the self-hosted server. Only read the query, date and
// approximate search volume. Embedded news items, article text and photos
// are neither displayed nor re-distributed by PaperCrane.
const searchCategories: [Category, RegExp, string?][] = [
  ['科技', /^(?:artificial intelligence|ai|人工智[慧能]|生成式ai|chatgpt|gemini|deepseek)$/i, '人工智能'],
  [
    '科技',
    /^(?:[機机]器人|自[動动][駕驾][駛驶]|[電电][動动][車车]|半[導导][體体]|[56]g|[電电]子[書书]|[無无]人[機机]|[智知][慧能]手機|量子[電电][腦脑]|[飛飞]行[計计]程[車车]|[開开]源[軟软][體件]|[數数]位相[機机]|[擴扩][增展][實实]境)$/i,
  ],
  [
    '出行',
    /^(?:[臺台][鐵铁]|港[鐵铁]|捷[運运]|高[鐵铁]|公共交通|自行[車车]|[單单][車车]|[郵邮][輪轮]|[露野]營|[賞赏][櫻樱]|[賞赏][楓枫]|自[駕驾][遊游]|旅[遊游]|[環环]島|行山|登山|展[覽览]|[煙烟][花火]|花市|[燈灯][會会])$/,
  ],
  [
    '体育',
    /\b(?:nba|nfl|mlb|premier league|formula 1|tennis|football|fifa|basketball|world cup|f1|badminton)\b/i,
    '热门赛事',
  ],
  [
    '体育',
    /^(?:足球|[籃篮]球|羽毛球|游泳|[網网]球|棒球|高[爾尔]夫|[賽赛][車车]|[馬马]拉松|英超|西甲|意甲|[歐欧]冠|中超|(?:世界|[亞亚]洲)[盃杯]|[奧奥][運运][會会]?)$/,
  ],
  [
    '阅读',
    /^(?:[書书]展|[讀读][書书][會会]|[電电]子[書书]|[圖图][書书][館馆]|博物[館馆]|[讀读][書书][節节]|文博[會会])$/,
  ],
  [
    '文娱',
    /^(?:音[樂乐][節节]|音[樂乐][會会]|[動动][畫画]|[電电]影|跨年演唱[會会]|金[馬马][獎奖]|[奧奥]斯卡|演唱[會会]|舞[臺台][劇剧]|爵士[樂乐]|求婚|婚[禮礼])$/,
  ],
  [
    '时令',
    /^(?:跨年|跨年[煙烟][花火]|年[宵貨货]|春[聯联]|[紅红]包|平安夜|[聖圣][誕诞][樹树]|[歲岁]末|[新農农][曆历]新年|[龍龙]舟|月[餅饼]|[湯汤][圓圆]|粽子|[櫻樱]花季|夏令[營营]|[開开][學学]|[畢毕][業业]季)$/,
  ],
  ...culture.filter(([name]) => name === '时令' || name === '自然' || name === '体育' || name === '出行'),
]
export const googleRSS = (geo: 'HK' | 'TW') => 'https://trends.google.com/trending/rss?geo=' + geo
export function parseSearch(xml: string, region: 'HK' | 'TW', now: number) {
  if (!xml.includes('<rss') || !xml.includes(googleRSS(region)) || xml.length > 550000)
    throw Error('订阅格式有变')
  const list: Trend[] = []
  for (const row of xml.split('<item>').slice(1, 36)) {
    const item = row.split('</item>')[0].split('<ht:news_item>')[0]
    const query = item
      .match(/<title>([^<]{1,42})<\/title>/)?.[1]
      ?.trim()
      .replace(/\s+/g, ' ')
    const when = item.match(/<pubDate>([^<]{1,58})<\/pubDate>/)?.[1]
    const count = item.match(/<ht:approx_traffic>([\d,]{1,12})([KM]?)\+?<\/ht:approx_traffic>/i)
    if (!query || !/^[\p{L}\p{N} .-]{2,36}$/u.test(query) || reject.test(query) || !count || !when) continue
    const time = Date.parse(when)
    const score =
      Number(count[1].replaceAll(',', '')) * ({ K: 1000, M: 1000000 }[count[2].toUpperCase()] ?? 1)
    if (!Number.isFinite(time) || time > now || now - time > day || !Number.isSafeInteger(score) || score < 1)
      continue
    const match = searchCategories.find(([, rx]) => rx.test(query))
    if (!match) continue
    const [category, , label = query] = match
    if (label.length > 15 || list.some((t) => t.label === label)) continue
    list.push({
      board: 'search',
      region,
      label,
      sourceId: region + '-' + query,
      category,
      score,
      date: isoDay(time),
      posted: time,
    })
  }
  return list
}
export async function readSearch(
  now: number,
  load = async (url: string) => {
    const r = await fetch(url, {
      headers: { 'User-Agent': agent },
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(8500),
    })
    return new TextDecoder().decode(await readLimited(r, 512000))
  },
) {
  const results = await Promise.allSettled(
    (['HK', 'TW'] as const).map(async (geo) => parseSearch(await load(googleRSS(geo)), geo, now)),
  )
  if (results.every((r) => r.status === 'rejected')) throw Error('搜索榜暂时不可用')
  return results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => b.posted! - a.posted!)
    .slice(0, 7)
}
