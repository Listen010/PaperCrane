import { isGraphic, graphicNames, graphicPage, cleanGraphic, type Graphic } from './graphic.ts'

import { isEditorial, stockSources, cleanEditorial, stockPage, type Editorial } from './stock.ts'

// Both the browser and Node 24 share the source list, image license checks
// and URL constructors. No external runtime dependencies are required.
export const creditLicense = 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hans'
export const sourceNames = {
  nature: 'iNaturalist',
  museum: '克利夫兰艺术博物馆',
  ...graphicNames,
  ...stockSources,
}
export type Provider = 'nature' | 'museum'
// Display name, scientific name, museum keyword, verified iNaturalist taxon ID.
export const collections = {
  plum: ['梅花', 'Prunus mume', 'plum blossom', 357447],
  camellia: ['山茶', 'Camellia japonica', 'camellia', 83056],
  daffodil: ['水仙', 'Narcissus tazetta', 'narcissus', 56027],
  sakura: ['樱花', 'Prunus serrulata', 'cherry blossom', 125742],
  magnolia: ['木兰花', 'Magnolia', 'magnolia', 82096],
  tulip: ['郁金香', 'Tulipa', 'tulips', 55800],
  peony: ['牡丹', 'Paeonia', 'peony', 58228],
  rose: ['玫瑰与蔷薇', 'Rosa', 'roses', 53438],
  iris: ['鸢尾', 'Iris', 'iris', 47780],
  lotus: ['荷花', 'Nelumbo nucifera', 'lotus', 82814],
  lily: ['睡莲', 'Nymphaea', 'water lilies', 51122],
  sunflower: ['向日葵', 'Helianthus annuus', 'sunflower', 57983],
  bamboo: ['竹子', 'Bambusoideae', 'bamboo', 201656],
  pine: ['松树', 'Pinus', 'pine', 47561],
  ginkgo: ['银杏', 'Ginkgo biloba', 'autumn landscape', 64350],
  maple: ['红枫', 'Acer palmatum', 'maple', 63512],
  daisy: ['菊花', 'Chrysanthemum', 'chrysanthemum', 53808],
  butterfly: ['蝴蝶', 'Danaus plexippus', 'butterfly', 48662],
  crane: ['白鹭', 'Ardea alba', 'egret', 144455],
  bird: ['翠鸟', 'Alcedo atthis', 'kingfisher', 2599],
  sparrow: ['麻雀', 'Passer montanus', 'sparrow', 13851],
  swan: ['天鹅', 'Cygnus olor', 'swan', 6921],
  deer: ['梅花鹿', 'Cervus nippon', 'deer', 42210],
  rabbit: ['野兔', 'Lepus', 'hare', 43117],
  whale: ['鲸', 'Megaptera novaeangliae', 'whale', 41566],
  snow: ['雪景', '', 'snow'],
  moon: ['月色', '', 'moon'],
  mountain: ['山水', '', 'mountain landscape'],
  river: ['江河', '', 'river'],
  sea: ['海岸', '', 'coast'],
  lake: ['湖畔', '', 'lake'],
  town: ['街巷', '', 'street'],
  boat: ['行舟', '', 'boats'],
  harvest: ['丰收', '', 'harvest'],
  garden: ['花园', '', 'garden'],
  spring: ['春光', '', 'spring landscape'],
  clouds: ['流云', '', 'clouds'],
  tea: ['茶器', '', 'teapot'],
  porcelain: ['瓷器', '', 'porcelain'],
  book: ['书卷', '', 'books'],
  festive: ['节庆', '', 'festival'],
} as const
export type Collection = keyof typeof collections
export function isCollection(key: unknown): key is Collection {
  return typeof key === 'string' && Object.hasOwn(collections, key)
}
export const categories = Object.keys(collections) as Collection[]
export type Asset = {
  provider: Provider
  key: Collection
  id: string
  title: string
  maker: string
  checked: string
  license: 'CC0'
  format: 'jpg' | 'jpeg'
  width: number
  height: number
}
export type DesignSource = Asset | Graphic
export type PictureSource = DesignSource | Editorial
export const assetKey = (a: PictureSource) =>
  a.provider + '-' + a.id + (isGraphic(a) ? '-' + a.tint + '-' + a.look : '')
export const pageOf = (a: PictureSource) =>
  isEditorial(a)
    ? stockPage(a)
    : isGraphic(a)
      ? graphicPage(a.provider)
      : a.provider === 'nature'
        ? 'https://www.inaturalist.org/photos/' + a.id
        : 'https://www.clevelandart.org/art/' + a.id
export function imageOf(a: Asset, small = false) {
  if (!validAsset(a)) throw Error('图片来源记录不完整')
  return a.provider === 'nature'
    ? 'https://inaturalist-open-data.s3.amazonaws.com/photos/' +
        a.id +
        '/' +
        (small ? 'medium' : 'large') +
        '.' +
        a.format
    : 'https://openaccess-cdn.clevelandart.org/' + a.id + '/' + a.id + '_web.jpg'
}
function words(s: unknown, n = 128) {
  return typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001f\u007f<>{}\u202a-\u202e\u2066-\u2069]/g, ' ')
        .trim()
        .slice(0, n)
    : ''
}
export const isoDay = (n: number) => new Date(n).toISOString().slice(0, 10)
export function validAsset(a: unknown): a is Asset {
  const x = a as Asset
  return (
    !!x &&
    typeof x === 'object' &&
    isCollection(x.key) &&
    x.license === 'CC0' &&
    typeof x.id === 'string' &&
    (x.provider === 'nature'
      ? /^[1-9]\d{0,13}$/.test(x.id) && !!collections[x.key][1] && ['jpg', 'jpeg'].includes(x.format)
      : x.provider === 'museum' &&
        /^\d{4}(?:\.[a-zA-Z0-9_-]+){1,8}$/.test(x.id) &&
        x.id.length < 48 &&
        x.format === 'jpg') &&
    typeof x.checked === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(x.checked) &&
    !!x.title &&
    words(x.title) === x.title &&
    words(x.maker, 80) === x.maker &&
    [x.width, x.height].every((v) => Number.isSafeInteger(v) && v >= 1 && v <= 80000) &&
    x.width / x.height > 0.24 &&
    x.width / x.height < 4.5
  )
}
// Whitelist the exact keys we persist in user drafts. Never retain upstream
// observation coordinates, EXIF, free-form descriptions, HTML or user profiles.
export function cleanAsset(a: unknown): Asset | undefined {
  if (!validAsset(a)) return undefined
  const { provider, key, id, title, maker, checked, license, format, width, height } = a
  return { provider, key, id, title, maker, checked, license, format, width, height }
}
// Include only an operator-supplied public project page, never an implicit
// workspace origin, deployment identifier or user account.
export function sourceAgent(contact = '') {
  const page =
    /^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}(?:\/[\w./-]*)?$/.test(contact) && contact.length <= 180
      ? '; ' + contact
      : ''
  return 'PaperCraneEditor/1.5 (self-hosted WeChat editorial calendar and image picker' + page + ')'
}
export const agent = sourceAgent(
  typeof window === 'undefined' && typeof process !== 'undefined' ? process.env.PAPERCRANE_CONTACT : '',
)
// Attribute and value IDs from https://api.inaturalist.org/v1/controlled_terms
// Look for flowers in bloom, colored leaves and living animals when appropriate.
const properties: Partial<Record<Collection, [number, number]>> = {
  daffodil: [12, 13],
  sakura: [12, 13],
  magnolia: [12, 13],
  tulip: [12, 13],
  peony: [12, 13],
  rose: [12, 13],
  iris: [12, 13],
  lotus: [12, 13],
  lily: [12, 13],
  sunflower: [12, 13],
  daisy: [12, 13],
  maple: [36, 39],
  butterfly: [1, 2],
  crane: [17, 18],
  bird: [17, 18],
  sparrow: [17, 18],
  swan: [17, 18],
  deer: [17, 18],
  rabbit: [17, 18],
  whale: [17, 18],
}
export function collectionUrl(provider: Provider, key: Collection) {
  if (!isCollection(key)) throw Error('未收录的图片主题')
  const [, , art, taxon] = collections[key]
  const trait = properties[key]
  if (provider === 'nature' && taxon)
    return (
      'https://api.inaturalist.org/v1/observations?' +
      new URLSearchParams({
        taxon_id: String(taxon),
        ...(trait ? { term_id: String(trait[0]), term_value_id: String(trait[1]) } : {}),
        photo_license: 'cc0',
        quality_grade: 'research',
        photos: 'true',
        per_page: '18',
        order_by: 'created_at',
        order: 'desc',
      })
    )
  if (provider === 'museum')
    return (
      'https://openaccess-api.clevelandart.org/api/artworks/?' +
      new URLSearchParams({
        q: art,
        ...(['porcelain', 'tea', 'book', 'festive', 'moon'].includes(key) ? {} : { type: 'Painting' }),
        cc0: '1',
        has_image: '1',
        limit: '40',
        fields: 'id,title,share_license_status,images,creators,accession_number,type',
      })
    )
  throw Error('不支持的图片来源')
}

type NatureRow = {
  annotations?: { controlled_attribute_id?: number; controlled_value_id?: number }[]
  taxon?: { id?: number; name?: string; ancestor_ids?: number[] }
  user?: { login?: string }
  quality_grade?: string
  photos?: {
    license_code?: string
    id?: number
    url?: string
    hidden?: boolean
    flags?: unknown[]
    moderator_actions?: unknown[]
    original_dimensions?: { width: number; height: number }
  }[]
}
// The catalog's full-text search includes exhibition notes and related works.
// Require visible subject words in the title as well for a reliable cover.
const museumSubjects: Record<Collection, RegExp> = {
  plum: /\bplum(?:s|\b)|\bprunus/i,
  camellia: /camellia/i,
  daffodil: /narciss|daffodil/i,
  sakura: /cherry|cherries|sakura/i,
  magnolia: /magnolia/i,
  tulip: /tulip/i,
  peony: /peon(?:y|ies)/i,
  rose: /\broses?\b/i,
  iris: /\biris(?:es)?\b/i,
  lotus: /lotus/i,
  lily: /water[- ]?lil|nymph[eé]a/i,
  sunflower: /sunflower/i,
  bamboo: /bamboo/i,
  pine: /\bpines?\b/i,
  ginkgo: /ginkgo|autumn|fall landscape/i,
  maple: /maple/i,
  daisy: /chrysanthemum/i,
  butterfly: /butterfl/i,
  crane: /egret|heron/i,
  bird: /kingfisher/i,
  sparrow: /sparrow/i,
  swan: /\bswans?\b/i,
  deer: /\bdeer\b|\bstags?\b|\bfawns?\b/i,
  rabbit: /\bhares?\b|rabbit/i,
  whale: /whale/i,
  snow: /snow|winter|alps/i,
  moon: /\bmoon|lunar/i,
  mountain: /mountain|hill|peak|summit|landscape|alps/i,
  river: /river|creek|waterfall|stream|rapids/i,
  sea: /\bsea\b|coast|ocean|harbo[u]?r|beach|seascape|shore/i,
  lake: /lake|pond/i,
  town: /street|town|avenue|boulevard|village|lane|cityscape/i,
  boat: /boat|ship\b|sailing|ferr[yi]|canoe|yacht|barge/i,
  harvest: /harvest|farming|haystack|haywain|grain|wheat|rice field/i,
  garden: /garden|water lilies/i,
  spring: /\bspring\b|blossom/i,
  clouds: /cloud|sky|skies/i,
  tea: /teapot|tea pot|tea bowl|teacup/i,
  porcelain: /porcelain|ceramic|vase|teapot|bowl|dish|jar|pottery|ewer|flask|celadon/i,
  book: /\bbooks?\b|read(?:ing|er)|librar/i,
  festive: /festival|lantern|fireworks|celebration/i,
}
type ArtRow = {
  accession_number?: string
  title?: string
  creators?: { name?: string }[]
  type?: string
  share_license_status?: string
  images?: { web?: { url?: string; width?: string; height?: string } }
}
export function parseAssets(provider: Provider, key: Collection, raw: unknown, now: number): Asset[] {
  const items: Asset[] = []
  const add = (a: Asset) => {
    if (validAsset(a) && !items.some((x) => x.id === a.id)) items.push(a)
  }
  const checked = isoDay(now)
  if (!isCollection(key)) return []
  if (provider === 'nature') {
    const rows = (raw as { results: NatureRow[] })?.results
    if (!Array.isArray(rows)) throw Error('自然图库数据格式有变')
    const target = collections[key][3]
    if (!target) return []
    for (const row of rows.slice(0, 25)) {
      if (row?.quality_grade !== 'research' || !row.taxon?.name || !Array.isArray(row.photos)) continue
      // Common names may include unrelated species. Accept only the requested
      // taxon or a documented descendant (for instance, a species within Rosa).
      if (
        row.taxon.id !== target &&
        !(Array.isArray(row.taxon.ancestor_ids) && row.taxon.ancestor_ids.includes(target))
      )
        continue
      const expected = properties[key]
      if (
        Array.isArray(row.annotations) &&
        (row.annotations.some((a) => a?.controlled_attribute_id === 17 && a.controlled_value_id === 19) ||
          (expected &&
            !row.annotations.some(
              (a) => a?.controlled_attribute_id === expected[0] && a.controlled_value_id === expected[1],
            )))
      )
        continue
      for (const p of row.photos.slice(0, 6)) {
        const match =
          typeof p?.url === 'string' &&
          p.url.match(
            /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/(\d+)\/square\.(jpg|jpeg)$/,
          )
        if (
          !match ||
          p.license_code !== 'cc0' ||
          !Number.isSafeInteger(p.id) ||
          match[1] !== String(p.id) ||
          p.flags?.length ||
          p.moderator_actions?.length ||
          p.hidden
        )
          continue
        const dim = p.original_dimensions
        if (!dim || Math.max(dim.width, dim.height) < 520) continue
        add({
          provider,
          key,
          id: match[1],
          title: collections[key][0] + ' · ' + words(row.taxon.name, 75),
          maker: words(row.user?.login, 80),
          width: dim.width,
          height: dim.height,
          format: match[2] as Asset['format'],
          checked,
          license: 'CC0',
        })
        break
      }
    }
  } else if (provider === 'museum') {
    const rows = (raw as { data: ArtRow[] })?.data
    if (!Array.isArray(rows)) throw Error('馆藏数据格式有变')
    for (const row of rows.slice(0, 45)) {
      const img = row?.images?.web,
        id = row?.accession_number
      if (
        !img ||
        !id ||
        row.share_license_status !== 'CC0' ||
        typeof row.title !== 'string' ||
        !museumSubjects[key].test(row.title) ||
        ![
          'Painting',
          'Drawing',
          'Print',
          'Ceramic',
          'Ceramic, porcelain',
          'Watercolor',
          'Textile',
          'Decorative Art',
          'Ceramics',
          'Metalwork',
          'Lacquer',
          'Calligraphy',
          'Enamel',
          'Glass',
        ].includes(row.type ?? '')
      )
        continue
      if (
        /nude|naked|erotic|bathing|bather|wound|crucifix|battle|slaughter|suicide|death|execution|martyr|violence|warrior|dead|mourning|skeleton|grave|skull|fight|killed|killing|attack|torture|weapon/i.test(
          row.title,
        )
      )
        continue
      const a: Asset = {
        provider,
        key,
        id,
        title: words(row.title),
        maker: words(row.creators?.[0]?.name, 80),
        format: 'jpg',
        width: Number(img.width),
        height: Number(img.height),
        checked,
        license: 'CC0',
      }
      if (validAsset(a) && img.url === imageOf(a)) add(a)
    }
  }
  // Prefer horizontal photos for the first suggestions and cover designs.
  const sorted = items.sort((a, b) => Number(b.width > b.height) - Number(a.width > a.height))
  if (provider === 'museum' && sorted.length > 16) {
    // Even evergreen collections cycle through new works each UTC day.
    const offset = Math.floor(now / day) % sorted.length
    return sorted.slice(offset).concat(sorted.slice(0, offset)).slice(0, 16)
  }
  return sorted.slice(0, 16)
}
export const feedTTL = 12 * 60 * 60 * 1000
export const day = 86400000
export async function readLimited(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel().catch(() => null)
    throw Error('开放来源暂时没有可用内容')
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    n += value.length
    if (n > limit) {
      await reader.cancel()
      throw Error('来源数据过大')
    }
    chunks.push(value)
  }
  const full = new Uint8Array(n)
  let i = 0
  for (const v of chunks) {
    full.set(v, i)
    i += v.length
  }
  return full
}
export type ReadJson = (url: string) => Promise<unknown>
export async function readJson(url: string): Promise<unknown> {
  const headers: Record<string, string> = {}
  if (typeof window === 'undefined') headers['User-Agent'] = agent
  // Static editions use the browser's actual User-Agent. The analytics
  // endpoint permits simple CORS GET, but not an OPTIONS preflight.
  const r = await fetch(url, {
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers,
    signal: AbortSignal.timeout(9000),
  })
  if (r.status === 404) {
    await r.body?.cancel().catch(() => null)
    throw Error('上游尚未发布')
  }
  return JSON.parse(new TextDecoder().decode(await readLimited(r, 3 * 1024 * 1024)))
}
export async function readPhoto(url: string, request = fetch) {
  const r = await request(url, {
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    ...(typeof window === 'undefined' ? { headers: { 'User-Agent': agent } } : {}),
    signal: AbortSignal.timeout(12500),
  })
  if (!/^image\/jpeg(?:;|$)/i.test(r.headers.get('Content-Type') ?? '')) {
    await r.body?.cancel().catch(() => null)
    throw Error('来源没有返回 JPEG 照片')
  }
  const data = await readLimited(r, 4 * 1024 * 1024)
  if (data.length < 100 || data[0] !== 255 || data[1] !== 216 || data[2] !== 255)
    throw Error('图片数据无法识别')
  return data
}

export function cleanCredits(raw: unknown): PictureSource[] {
  if (!Array.isArray(raw)) return []
  const list = raw
    .slice(0, 32)
    .map((v) => (isGraphic(v) ? cleanGraphic(v) : isEditorial(v) ? cleanEditorial(v) : cleanAsset(v)))
    .filter((a): a is PictureSource => !!a)
  return list.filter((a, i) => list.findIndex((x) => assetKey(a) === assetKey(x)) === i)
}

// A rolling upgrade or a newer backup may introduce records an older
// server does not recognise. Reject the write rather than silently stripping
// attribution. Empty and absent sources are valid for the user's own photos.
export function checkedCredits(raw: unknown): PictureSource[] {
  if (raw == null) return []
  if (!Array.isArray(raw) || raw.length > 32 || raw.some((record) => !cleanCredits([record]).length))
    throw Error('无法核验图片来源，请核对素材或更新纸鹤至相同版本。原有署名不能丢失。')
  return cleanCredits(raw)
}

// One flattened image can reuse a photo many times. Dedupe before the
// per-image limit so a repeated background never drops a later attribution.
export function combinedCredits(raw: unknown) {
  if (!Array.isArray(raw)) return []
  const seen = new Map<string, PictureSource>()
  for (const source of raw) {
    const [safe] = cleanCredits([source])
    if (!safe) throw Error('图片来源记录不完整，请重新选择带有有效许可的原图')
    seen.set(assetKey(safe), safe)
    if (seen.size > 32) throw Error('单张合成图最多保留 32 项不同来源，请分成多张图片')
  }
  return [...seen.values()]
}
