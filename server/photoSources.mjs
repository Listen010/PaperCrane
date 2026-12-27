import { createHash } from 'node:crypto'
import { readLimited, sourceAgent } from '../src/inspiration/sources.ts'
import { safeLabel, stockIndex, stockPage } from '../src/inspiration/stock.ts'
import { setTimeout as delay } from 'node:timers/promises'

const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
const by = 'https://creativecommons.org/licenses/by/4.0/'
const wp = 'https://wordpress.org/photos/'
const smart = 'https://smart.servier.com/'
const wiki = 'https://commons.wikimedia.org/w/api.php'
const mb = 1024 * 1024
const entities = { amp: '&', lt: '<', gt: '>', nbsp: ' ', apos: "'", quot: '"' }
const cleanText = (value) =>
  typeof value === 'string'
    ? value
        .slice(0, 6000)
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (_, code) => {
          if (code.startsWith('#')) {
            const point = code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
            return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ''
          }
          return entities[code] || ' '
        })
        .replace(/\s+/g, ' ')
        .trim()
    : ''
const ratioScore = (w, h) => (w / h >= 1.19 && w / h <= 2.2 ? 9 : w / h >= 0.86 ? 5 : 0)
const skip =
  /\b(?:logo|billboard|trademark|mural|screenshots?|portrait|selfie|advertisement|watermark|copyright|pixabay|unsplash|pexels|statue|museum|postcard|engraving|exhibition|sculpture|historical|vintage|old photo|poster|doll|military|cemetery|funeral|dead|corpse|injured|bleeding|wound|surgery|dissection|gore|autopsy|sexual|nude|naked|politician|rally|manifestation|weapon|gun|beer|wine|casino|nipples?|nazi|hate|vector|rendering|anatomical model|icons?|emoji|map of|people|faces?|man|men|woman|women|nurses?|patients?|doctors?|babies|baby|boys?|girls?|children|child|kids?|teenagers?|teens?|pupils?|teachers?|students?|schoolchildren|classmates?|crowds?|persons?|policeman|protest|passport|bank card|license plate|qr code|advertising|election|assault|violence|microsoft|apple inc|macbook|iphone|ipad|google|samsung|huawei|sony|tesla|starbucks|coca cola)\b/i
const english = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const position = (text, phrase) => {
  const phraseWords = english(phrase)
  if (phraseWords.endsWith('y')) {
    const pluralAt = (' ' + text + ' ').indexOf(' ' + phraseWords.slice(0, -1) + 'ies ')
    if (pluralAt >= 0) return pluralAt
  }
  for (const end of ['', 's', 'es']) {
    const at = (' ' + text + ' ').indexOf(' ' + phraseWords + end + ' ')
    if (at >= 0) return at
  }
  return -1
}
// Prefer a pictured subject to a small prop or a word that describes
// the background. Captions alone cannot provide a model or property release.
const ignoredContext = {
  board:
    /\b(lime|drink|beverage|food|cocktail|tree|play structure|menu|bar|cafe|restaurant|breakfast|food|signboard|street)\b/,
  parcel: /\b(fast food|pizzas?|cake|dumpster|burger|cartons of|candy|flowers|toy|snacks?|chocolate)\b/,
  fruit: /\b(tree|orchard|branch|leaves|fruit dove|seedling|garden|blossom|artificial|plastic|wax|candy)\b/,
  microscope:
    /\b(schematic|vintage|optical alignment|diagram|specimen|under (?:a |the )?microscope|microscope images?)\b/,
  notes:
    /\b(plush|toy|mug|out of focus|drawing|plushie|for sale|kindle|tattoo|bottle|watch|teddy|heater|reception)\b/,
  campus: /\b(view of|looking out|sunset|night sky|pond|flower|garden|bird|statue|sunrise)\b/,
  solar: /\b(mountain|peak|snow capped|skyline|lake|cityscape)\b/,
  mask: /\b(facial|costume|counterfeit|halloween|mask for|respirator valve|statue)\b/,
  hygiene: /\b(legs|dirt|soil|barefoot|garden|path|outside|village|outdoor)\b/,
  fitness: /\b(outdoor|park path|lakeside|view of)\b/,
  kid: /\b(shop|dolls|statues|souvenirs|market|for sale|branded|gun|toys in a store)\b/,
  code: /\b(banknotes?|currency|money|registration|qr|barcode|note of|bottle|souvenirs?|banner)\b/,
  books:
    /\b(skeleton|dinosaur|fossil|plaque|motif|sculpture|wall mural|empty shel(?:ves|f)|empty book(?:shelf|case)|empty rack|lunch|snack|fries|food|drink|chicken|pizza)\b/,
  keyboard:
    /\b(eyeglasses|smartphone|milk tea|food|plate|salad|sandwich|snack|breakfast|cake|sauce|pizza|fruits?|vegetables?|banana|muffins?|popcorn|snacks?)\b/,
  wheel:
    /\b(train|coach|tram|bus|subway|airplane|accessible|accessibility|symbol|sign|ramp|disabled parking)\b/,
  hire: /\b(restaurant|dinner|dining|banquet|reception hall|buffet|hotel room|wedding|breakfast)\b/,
  meeting: /\b(restaurant|dinner|dining|banquet|reception hall|wedding|breakfast)\b/,
  report: /\b(flowers|cathedral|street|map|trail|route|train|restaurant|department|medieval)\b/,
}
function relevance(topic, caption, revision) {
  const text = english(caption)
  if (!text || skip.test(text) || ignoredContext[topic.key]?.test(text)) return 0
  if (
    !['cat', 'dog'].includes(topic.key) &&
    /\b(cats?|dogs?|kittens?|pupp(?:y|ies)|birds?|butterfl(?:y|ies)|spiders?|lizards?|bees?|termites?|turtles?|squirrels?|insects?|monkeys?)\b/.test(
      text,
    )
  )
    return 0
  if (
    topic.key === 'class' &&
    (/\b(walkway|courtyard|exterior|hallway|corridor|entrance|facade|outside|demolished|school year|year \d+|grade \d+|assembly|ceremony|group photo)\b/.test(
      text,
    ) ||
      (!/\b(empty|vacant|unoccupied|deserted|stacked desks|uninhabited)\b/.test(text) &&
        // This specific Commons revision has also been inspected for an empty room.
        revision !== 'ec033ac761c5df33aae4e858fcce569ff54c6813'))
  )
    return 0
  if (
    topic.key === 'keyboard' &&
    /\b(music|musical|studio|piano|melody|midi|synthesizer|instrument|typewriter|typewriters)\b/.test(text)
  )
    return 0
  if (
    topic.key === 'coffee' &&
    /\b(planting|plant|seedling|crop|farm|tree|leaf|leaves|tube|tubes)\b/.test(text)
  )
    return 0
  if (topic.key === 'notes' && /\b(laptop|computer|notebook pc)\b/.test(text)) return 0
  if (topic.key === 'scope' && /\b(piggy bank|mechanic|engine)\b/.test(text)) return 0
  if (
    ['laptop', 'distance'].includes(topic.key) &&
    /\b(cat|dog|pet|plush|sandwiches|heater|background|sleeve|ram|umbrella|bag|terrace|banner|mascot|cables|mountain|motherboard)\b/.test(
      text,
    )
  )
    return 0
  if (
    topic.key === 'home' &&
    /\b(bus|boat|trailer|motor home|caravan|airstream|van|ship|yacht|car seats?)\b/.test(text)
  )
    return 0
  if (
    topic.key === 'robot' &&
    /\b(toy|doll|rusty|waste|station|statue|trash|garbage|graffiti|decoration|archivista|archives?|library|warehouse aisle|robot like|figure|robot mascot|cleaning robot|robot vacuum)\b/.test(
      text,
    )
  )
    return 0
  if (
    topic.key === 'kitchen' &&
    /\b(coffee shop|industrial|commercial kitchen|street food|shop kitchen|abandoned)\b/.test(text)
  )
    return 0
  if (
    topic.key === 'desk' &&
    /\b(charging|watch|magsafe|puck|classroom|school|cat|pets?|dog|toy|plush|whiteboard|reception desk|information desk|front desk)\b/.test(
      text,
    )
  )
    return 0
  if (topic.key === 'office' && /\b(post office|ticket office|government office)\b/.test(text)) return 0
  if (topic.key === 'temp' && /\b(outdoor|pool|oven|garden|weather|room temp)\b/.test(text)) return 0
  const boost =
    topic.key === 'chip' &&
    /\b(close up|printed circuit|integrated circuit|microprocessor|electronics)\b/.test(text)
      ? 13
      : topic.key === 'books' && /\b(books|library|reading|bookcase)\b/.test(text)
        ? 9
        : topic.key === 'code' && /\b(mountains?|outdoor|balcony|sunset)\b/.test(text)
          ? -8
          : topic.key === 'office' && /\b(floor to ceiling|natural light|bright)\b/.test(text)
            ? 6
            : topic.key === 'notes' && /\b(pen|pencil|notepad|meeting|planner|journal)\b/.test(text)
              ? 19
              : topic.key === 'run' && /\b(stadium|athletic|track and field)\b/.test(text)
                ? 12
                : topic.key === 'kid' && /\b(wooden|cubes|colorful|building blocks)\b/.test(text)
                  ? 9
                  : ['laptop', 'distance'].includes(topic.key) &&
                      /\b(monitor|workspace|office|table|notes)\b/.test(text)
                    ? 15
                    : topic.key === 'desk' && /\b(office|laptop|ergonomic|monitors|computer)\b/.test(text)
                      ? 15
                      : topic.key === 'kitchen' &&
                          /\b(modern|bright|minimalist|home|utensils|cooking)\b/.test(text)
                        ? 10
                        : topic.key === 'office' &&
                            /\b(desks|ergonomic|computers|chairs|open plan|workstations)\b/.test(text)
                          ? 14
                          : topic.key === 'code' &&
                              /\b(code on screen|code editor|computer screen)\b/.test(text)
                            ? 12
                            : topic.key === 'meeting' && /\b(chairs|table)\b/.test(text)
                              ? 6
                              : 0
  const at = topic.focus.map((t) => position(text, t)).filter((n) => n >= 0)
  if (at.length && Math.min(...at) > 90) return 0
  return at.length
    ? 25 + boost + Math.max(0, 12 - Math.floor(Math.min(...at) / 4)) + Math.min(3, at.length)
    : 0
}

function wpCandidates(rows, topic) {
  if (!Array.isArray(rows)) throw Error('WordPress 返回格式变化')
  const found = []
  for (const row of rows.slice(0, 24)) {
    const ref = row?.slug
    if (
      typeof ref !== 'string' ||
      !/^[a-z0-9]{10}$/.test(ref) ||
      row.type !== 'photo' ||
      row.status !== 'publish' ||
      row.link !== wp + 'photo/' + ref + '/' ||
      stockIndex.has('wordpress-' + ref)
    )
      continue
    const media = row._embedded?.['wp:featuredmedia']?.[0]
    const url = media?.source_url,
      dims = media?.media_details
    if (
      typeof url !== 'string' ||
      !url.startsWith('https://pd.w.org/') ||
      !/^https:\/\/pd\.w\.org\/20\d\d\/(?:0[1-9]|1[0-2])\/[a-z0-9]{10,32}\.\d{4,12}(?:-scaled)?\.jpe?g$/.test(
        url,
      ) ||
      !url.split('/').pop().startsWith(ref) ||
      !dims
    )
      continue
    const caption = cleanText(row.content?.rendered)
    const value = relevance(topic, caption)
    if (
      !value ||
      row.class_list?.some?.((s) =>
        /^photo_(?:category-people|tag-(?:logo|portrait|boy|girl|child|nude|men|people|face|person|woman|brand|man))$/.test(
          s,
        ),
      )
    )
      continue
    const scaled = Object.values(dims.sizes ?? {})
      .filter(
        (s) =>
          Number.isInteger(s?.width) &&
          Number.isInteger(s.height) &&
          Math.min(s.width, s.height) >= 400 &&
          Math.max(s.width, s.height) >= 680 &&
          Math.max(s.width, s.height) <= 1600 &&
          Math.abs(s.width / s.height - dims.width / dims.height) < 0.02 &&
          s.source_url === url.replace(/(?:-scaled)?(\.jpe?g)$/, '-' + s.width + 'x' + s.height + '$1'),
      )
      .sort(
        (a, b) => Math.abs(Math.max(a.width, a.height) - 1280) - Math.abs(Math.max(b.width, b.height) - 1280),
      )
    const bitmap = scaled[0]?.source_url ?? (dims.width * dims.height <= 10_000_000 ? url : null)
    if (!bitmap || dims.width / dims.height < 0.45 || dims.width / dims.height > 2.6) continue
    found.push({
      provider: 'wpLive',
      ref,
      license: 'CC0',
      medium: 'photo',
      bitmap,
      original: url,
      caption,
      score: value + ratioScore(dims.width, dims.height) + 4,
    })
  }
  return found
}
function wpCheck(row, html) {
  for (const match of html.matchAll(
    /<script[^>]+\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    let ld
    try {
      ld = JSON.parse(match[1])
    } catch {
      continue
    }
    if (
      ld?.['@type'] !== 'ImageObject' ||
      ld.license !== cc0 ||
      ld.acquireLicensePage !== wp + 'license/' ||
      ld.contentUrl !== row.original ||
      ld.creator?.['@type'] !== 'Person'
    )
      continue
    const maker = cleanText(ld.creator.name)
    if (!safeLabel(maker) || maker !== cleanText(ld.creditText)) continue
    return { ...row, maker, proof: 'WordPress ImageObject', licenseUrl: ld.license }
  }
}

function wikiImage(url, original, title) {
  if (
    typeof url !== 'string' ||
    url.length > 1500 ||
    !(
      url.startsWith('https://upload.wikimedia.org/wikipedia/commons/') ||
      (original && url.startsWith('https://thumb.wikimedia.org/wikipedia/commons/thumb/'))
    )
  )
    return
  const parsed = new URL(url)
  if (
    parsed.href !== url ||
    parsed.hash ||
    Array.from(parsed.searchParams.keys()).some(
      (k) => !['utm_source', 'utm_campaign', 'utm_content'].includes(k),
    )
  )
    return
  const path = parsed.pathname
  const match = path.match(
    /^\/wikipedia\/commons\/(thumb\/)?([a-f0-9])\/([a-f0-9]{2})\/([^/]+\.jpe?g)(?:\/(\d{3,4})px-([^/]+\.jpe?g))?$/i,
  )
  if (!match || match[2] !== match[3][0] || /%2f|%5c|%00/i.test(path)) return
  const [, thumb, , , name, size, filename] = match
  if (decodeURIComponent(name).replaceAll('_', ' ') !== title.slice(5).normalize('NFC')) return
  if (thumb) {
    if (
      !original ||
      !size ||
      Number(size) > 1920 ||
      filename !== name ||
      new URL(original).pathname !== path.replace('/thumb/', '/').split('/' + size + 'px-')[0]
    )
      return
  } else if (size || (original && path !== new URL(original).pathname)) return
  return url
}

function wikiCandidates(payload, topic) {
  if (payload?.error || !payload || (!payload.query && !payload.batchcomplete))
    throw Error('维基共享资源暂不可用')
  const found = []
  for (const file of payload.query?.pages ?? []) {
    // Mislabeled devices/landscapes, a warehouse view and an occupied classroom. Reject
    // them even if listed under another category or renamed.
    if (
      [163317666, 151790570, 151279039, 194786842].includes(file?.pageid) ||
      stockIndex.has('commonsLocal-' + file?.pageid)
    )
      continue
    const item = file?.imageinfo?.[0],
      meta = item?.extmetadata
    if (
      !meta ||
      file.ns !== 6 ||
      !Number.isSafeInteger(file.pageid) ||
      file.pageid <= 0 ||
      typeof file.title !== 'string' ||
      !/^File:.+\.jpe?g$/i.test(file.title) ||
      item.mime !== 'image/jpeg'
    )
      continue
    const license = meta.License?.value,
      uri = meta.LicenseUrl?.value
    const zero =
      license === 'cc0' &&
      meta.LicenseShortName?.value === 'CC0' &&
      String(meta.AttributionRequired?.value) === 'false' &&
      /^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?(?:deed\.en)?$/.test(uri)
    const credit =
      license === 'cc-by-4.0' &&
      meta.LicenseShortName?.value === 'CC BY 4.0' &&
      String(meta.AttributionRequired?.value) === 'true' &&
      /^https?:\/\/creativecommons\.org\/licenses\/by\/4\.0\/?$/.test(uri)
    if (
      (!zero && !credit) ||
      meta.Restrictions?.value !== '' ||
      meta.Attribution?.value ||
      cleanText(meta.Credit?.value) !== 'Own work' ||
      !/^[a-f0-9]{40}$/i.test(item.sha1)
    )
      continue
    const maker = cleanText(meta.Artist?.value)
    if (!safeLabel(maker) || /unknown|anonymous/i.test(maker)) continue
    const caption =
      file.title.slice(5).replace(/\.jpe?g$/i, '') +
      ' ' +
      cleanText(meta.ImageDescription?.value).slice(0, 200)
    const value = relevance(topic, caption, item.sha1)
    if (
      !value ||
      item.width / item.height < 0.45 ||
      item.width / item.height > 2.6 ||
      Math.min(item.width, item.height) < 400 ||
      Math.max(item.width, item.height) < 680
    )
      continue
    let original, bitmap
    try {
      original = wikiImage(item.url, undefined, file.title)
      if (!original) continue
      bitmap =
        wikiImage(item.thumburl, original, file.title) ??
        (item.size < 6 * mb && item.width * item.height <= 10000000 ? original : null)
    } catch {
      continue
    }
    if (!bitmap) continue
    found.push({
      provider: 'commons',
      ref: String(file.pageid),
      maker,
      license: zero ? 'CC0' : 'CC-BY-4.0',
      medium: 'photo',
      original,
      bitmap,
      caption,
      score: value + ratioScore(item.width, item.height),
      proof: 'Commons imageinfo · Own work',
      licenseUrl: zero ? cc0 : by,
      revision: item.sha1,
    })
  }
  return found
}

function smartCandidates(rows, topic) {
  if (!Array.isArray(rows)) throw Error('Servier 返回格式变化')
  const found = []
  for (const row of rows.slice(0, 12)) {
    const ref =
      typeof row?.url === 'string' &&
      row.url.match(/^https:\/\/smart\.servier\.com\/smart_image\/([a-z0-9][a-z0-9-]{0,89})\/$/)?.[1]
    if (!ref || row.type !== 'post' || row.subtype !== 'smart_image') continue
    const caption = cleanText(row.title)
    if (
      position(english(caption), topic.medical) < 0 ||
      /\b(?:pathology|tumou?r|disease|cancer|defect|surgery|disorder|broken|failure|necrosis|attack|infarction|severe|dissection|virus)\b/i.test(
        caption,
      )
    )
      continue
    found.push({
      provider: 'servier',
      ref,
      license: 'CC-BY-4.0',
      maker: 'Servier Medical Art',
      medium: 'art',
      caption,
      score: english(caption) === topic.medical ? 42 : 20,
    })
  }
  return found
}
function smartCheck(row, html) {
  const bitmap = html.match(
    /<meta property="og:image" content="(https:\/\/smart\.servier\.com\/wp-content\/uploads\/20\d\d\/\d\d\/[a-zA-Z0-9_-]{1,160}\.png)"/,
  )?.[1]
  if (
    !bitmap ||
    !html.includes('rel="canonical" href="' + stockPage(row) + '"') ||
    !html.includes('href="' + bitmap + '" download ') ||
    !/<a href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"[^>]*rel="license[^"]*"[^>]*>CC BY 4\.0/i.test(
      html,
    )
  )
    return
  return { ...row, original: bitmap, bitmap, proof: 'Servier Medical Art · rel=license', licenseUrl: by }
}

// Search hints for sparse categories. Page numbers grant no rights. The API
// must still return a matching subject, author, own-work declaration, file,
// current license and a safe download URL, just as for a category result.
const examples = {
  scope: [163317761, 162681760],
  fruit: [201135653],
  pressure: [141838568, 141838569, 141838572],
  cowork: [19906378, 41096025, 164339098, 198767953],
  heart: [163322046],
  mask: [61262686],
  temp: [57012789],
  hygiene: [147334825],
  class: [3207934],
  meeting: [30683162, 185065037],
  hire: [185065037, 30683162],
}
const alternateQueries = {
  meeting: 'meeting room',
  hire: 'meeting room',
  keyboard: 'keyboard',
  office: 'workspace',
  desk: 'workspace',
  laptop: 'workspace',
  code: 'workspace',
  distance: 'workspace',
  cowork: 'workspace',
  meds: 'pill',
  board: 'chalkboard',
  clinic: 'hospital',
  eyes: 'medical',
  tea: 'cup of tea',
  coffee: 'espresso',
  fruit: 'fresh fruits',
  kitchen: 'cooking',
  meal: 'dinner',
  studio: 'conference hall',
  chip: 'motherboard',
  ai: 'circuit board',
  wifi: 'ethernet',
  painting: 'paintbrush',
  books: 'books',
  report: 'spreadsheet',
  security: 'key',
  dental: 'toothpaste',
}
const wikiParams = {
  action: 'query',
  format: 'json',
  formatversion: '2',
  uselang: 'en',
  prop: 'imageinfo',
  iiprop: 'url|size|mime|extmetadata|sha1',
  iiurlwidth: '1280',
  iiextmetadatafilter:
    'ImageDescription|License|LicenseShortName|LicenseUrl|UsageTerms|Restrictions|Artist|Credit|Attribution|AttributionRequired|Copyrighted',
}
const contentTypes = {
  json: ['application/json', 3 * mb],
  html: ['text/html', 2 * mb],
  photo: ['image/jpeg', 6 * mb],
  art: ['image/png', 4 * mb],
}
export function createPhotoSources({ request = fetch, contact = '', interval = 220 } = {}) {
  // One request per origin at a time. Cache only the bounded candidate
  // descriptions, never upstream pages or unapproved image bytes.
  const queues = new Map(),
    cooldown = new Map(),
    entries = new Map()
  const agent = sourceAgent(contact)
  async function read(url, mode, signal, metadata) {
    // Commons moved resized files to thumb.wikimedia.org. Keep media
    // throttling and backoff shared for both old and new thumbnail URLs.
    const site = new URL(url).origin
    const origin = site === 'https://thumb.wikimedia.org' ? 'https://upload.wikimedia.org' : site
    const scheduled = (queues.get(origin) ?? Promise.resolve()).then(async () => {
      signal.throwIfAborted()
      if ((cooldown.get(origin) ?? 0) > Date.now()) throw Error('上游繁忙')
      const [mime, limit] = contentTypes[mode]
      const response = await request(url, {
        headers: { 'User-Agent': agent, Accept: mime },
        referrerPolicy: 'no-referrer',
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(mode === 'photo' || mode === 'art' ? 11000 : 7400),
        ]),
      })
      if ([429, 503].includes(response.status)) {
        const retry = response.headers.get('retry-after')
        const seconds = Number(retry) || (Date.parse(retry) - Date.now()) / 1000 || 60
        cooldown.set(origin, Date.now() + Math.max(60, seconds) * 1000)
      }
      if (
        !response.ok ||
        response.redirected ||
        response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== mime
      ) {
        await response.body?.cancel().catch(() => {})
        throw Error('来源返回内容不符')
      }
      if (metadata) {
        const pages = Number(response.headers.get('x-wp-totalpages'))
        if (Number.isSafeInteger(pages) && pages >= 1) metadata.pages = Math.min(pages, 4)
      }
      const data = Buffer.from(await readLimited(response, limit))
      if (mode === 'json') return JSON.parse(data.toString('utf8'))
      if (mode === 'html') return data.toString('utf8')
      return data
    })
    const rest = scheduled
      .catch(() => {})
      .then(() =>
        interval > 0
          ? delay(origin === 'https://upload.wikimedia.org' ? Math.max(2000, interval) : interval)
          : undefined,
      )
    queues.set(origin, rest)
    rest.then(() => {
      if (queues.get(origin) === rest) queues.delete(origin)
    })
    return scheduled
  }
  async function discover(provider, topic, signal, extra = false) {
    const prefix = provider + '/' + topic.key + '/'
    const key = prefix + String(extra)
    if (provider === 'wpLive' && typeof extra === 'number') {
      const first = entries.get(prefix + 'false')
      if (
        !Number.isSafeInteger(extra) ||
        extra < 2 ||
        !first ||
        first.until <= Date.now() ||
        extra > first.pages
      )
        return []
    }
    const hit = entries.get(key)
    if (hit?.until > Date.now()) return hit.rows
    const metadata = {}
    const json = (url) => read(url, 'json', signal, provider === 'wpLive' ? metadata : undefined)
    let rows
    if (provider === 'wpLive') {
      const alternative = extra === true ? alternateQueries[topic.key] : null
      if (extra === true && !alternative) return []
      const query = encodeURIComponent(alternative || topic.query)
      const data = await json(
        wp +
          'wp-json/wp/v2/photos?search=' +
          query +
          '&per_page=18&_embed=wp:featuredmedia' +
          (typeof extra === 'number' ? '&page=' + extra : ''),
      )
      // Some proxies omit pagination headers. Never guess more than one
      // extra page, and only if the first page was full.
      if (!extra && !metadata.pages) metadata.pages = data?.length === 18 ? 2 : 1
      rows = wpCandidates(data, topic)
    } else if (provider === 'commons') {
      if (extra === 'examples' && !examples[topic.key]) return []
      const args =
        extra === 'examples'
          ? { ...wikiParams, pageids: examples[topic.key].join('|') }
          : {
              ...wikiParams,
              generator: 'categorymembers',
              gcmtitle: 'Category:' + topic.category.replaceAll(' ', '_'),
              gcmtype: 'file',
              gcmlimit: '80',
              ...(extra
                ? { gcmstartsortkeyprefix: topic.query.charAt(0).toUpperCase() + topic.query.slice(1) }
                : { gcmsort: 'timestamp', gcmdir: 'desc' }),
            }
      rows = wikiCandidates(await json(wiki + '?' + new URLSearchParams(args)), topic)
    } else if (provider === 'servier' && topic.medical) {
      rows = smartCandidates(
        await json(
          smart + 'wp-json/wp/v2/search?search=' + encodeURIComponent(topic.medical) + '&per_page=12',
        ),
        topic,
      )
    } else return []
    rows.sort((a, b) => b.score - a.score)
    if (entries.size >= 120) entries.delete(entries.keys().next().value)
    entries.set(key, { rows, pages: metadata.pages, until: Date.now() + 900_000 })
    return rows
  }
  async function download(row, signal) {
    const record =
      row.provider === 'wpLive'
        ? wpCheck(row, await read(stockPage(row), 'html', signal))
        : row.provider === 'servier'
          ? smartCheck(row, await read(stockPage(row), 'html', signal))
          : row
    if (!record?.proof || !record.maker || !record.bitmap || !record.licenseUrl) return
    const bytes = await read(record.bitmap, record.medium, signal)
    // Commons may return the original file as an unscaled thumbnail.
    // Its digest must match the exact revision that carried the license.
    if (
      record.provider === 'commons' &&
      new URL(record.bitmap).pathname === new URL(record.original).pathname &&
      createHash('sha1').update(bytes).digest('hex') !== record.revision.toLowerCase()
    )
      return
    return { record, bytes }
  }
  return { discover, download }
}
