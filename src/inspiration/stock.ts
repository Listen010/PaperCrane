import { verifiedScenes } from './verifiedScenes.ts'
import { storedSubject } from './subjects.ts'
import { sceneCatalog } from './sceneCatalog.ts'
import { editorialCatalog } from './editorialCatalog.ts'

export const stockSources = {
  wpLive: 'WordPress 新图',
  commons: '维基共享资源',
  servier: 'Servier Medical Art',
  studio: '纸鹤绘制',
  aosc: '安同开源社区',
  forum: '安同社区投稿',
  kde: 'KDE 社区',
  wordpress: 'WordPress 摄影',
  commonsLocal: '维基共享资源精选',
  doodles: 'Open Doodles',
  kylin: '优麒麟社区',
  kylinFeed: '优麒麟新作',
} as const
export const stockLicenses = {
  'Apache-2.0': 'https://www.apache.org/licenses/LICENSE-2.0',
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hans',
  'CC-BY-SA-3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.zh-hans',
  'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/deed.zh-hans',
  'CC-BY-SA-4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans',
} as const
export type StockLicense = keyof typeof stockLicenses
export type Medium = 'photo' | 'art' | 'new'
type RecordFields = {
  id: string
  title: string
  maker: string
  license: StockLicense
  checked: string
  medium: Medium
  width: number
  height: number
}
export type Submission = RecordFields & {
  provider: 'forum'
  topic: number
  post: number
  published: string
}
export const kylinSite = 'https://www.ubuntukylin.com/wallpaper.html'
export const kylinMirror =
  'https://mirrors.tuna.tsinghua.edu.cn/ubuntu/pool/universe/u/ubuntukylin-wallpapers/'
export const kylinBase = '26.10'
export const kylinCopyright = '© 2013–2020 Ubuntu Kylin community contributors'
export type KylinRecord = RecordFields & {
  provider: 'kylinFeed'
  license: 'CC-BY-SA-3.0'
  record: string
  version: string
}
export type SavedPhoto = RecordFields & {
  provider: 'wpLive' | 'commons' | 'servier'
  subject: string
  ref: string
  license: 'CC0' | 'CC-BY-4.0'
  medium: 'photo' | 'art'
}
export function isSavedPhoto(v: unknown): v is SavedPhoto {
  const p = (v as SavedPhoto | undefined)?.provider
  return p === 'wpLive' || p === 'commons' || p === 'servier'
}
export type Stock = RecordFields & {
  provider: Exclude<keyof typeof stockSources, 'forum' | 'kylinFeed' | SavedPhoto['provider']>
  tags: string
  link: string
  subject?: string
  /** Source SHA-256, or the original SHA-1 for older and Discourse uploads. */
  original?: string
  record?: string
}
export type CommunityPicture = Submission | KylinRecord
export type Editorial = Stock | CommunityPicture | SavedPhoto
export const stockIndex = new Map(
  [...editorialCatalog, ...sceneCatalog, ...verifiedScenes].map((item) => [
    item.provider + '-' + item.id,
    item,
  ]),
)
export function isEditorial(v: unknown): v is Editorial {
  const provider = (v as Editorial | undefined)?.provider
  return typeof provider === 'string' && Object.hasOwn(stockSources, provider)
}
export function stockPage(a: Editorial) {
  if (a.provider === 'wpLive') return 'https://wordpress.org/photos/photo/' + a.ref + '/'
  if (a.provider === 'commons') return 'https://commons.wikimedia.org/w/index.php?curid=' + a.ref
  if (a.provider === 'servier') return 'https://smart.servier.com/smart_image/' + a.ref + '/'
  if (isSavedPhoto(a)) throw Error('图片来源不完整')
  return a.provider === 'forum'
    ? 'https://bbs.aosc.io/t/topic/' + a.topic + '/' + a.post
    : a.provider === 'kylinFeed'
      ? kylinSite
      : a.link
}
export function creditInfo(a: Editorial) {
  if (a.provider === 'studio')
    return [
      '《' + a.title + '》 ' + a.maker + ' · 本地绘制',
      '绘图程序按 Apache-2.0 发布 · ' + stockLicenses['Apache-2.0'],
      '本图可免费用于商业图文，无需另行署名。',
    ].join('\n')
  return [
    '《' + a.title + '》 ' + a.maker,
    stockSources[a.provider] + ' · ' + stockPage(a),
    ...(a.provider === 'servier'
      ? [
          'Image provided by Servier Medical Art (https://smart.servier.com), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).',
        ]
      : []),
    ...(isSavedPhoto(a) ? ['许可核验日期 ' + a.checked + ' · 入库文件 SHA-256 ' + a.id] : []),
    ...((a.provider === 'kylin' || a.provider === 'kylinFeed') && a.record
      ? [
          kylinCopyright + ' · ' + a.record,
          kylinMirror +
            'ubuntukylin-wallpapers-' +
            a.record.split('/')[0] +
            '_' +
            (a.provider === 'kylinFeed' ? a.version : kylinBase) +
            '_all.deb',
        ]
      : []),
    a.license + ' · ' + stockLicenses[a.license],
    '图片已缩放或转码，用作封面时可能经过裁切和配字。' +
      (a.license.startsWith('CC-BY-SA-') ? '改编图以相同许可提供。' : ''),
  ].join('\n')
}
const dayText = (s: unknown) =>
  typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s))
// Never retain contact fields, post contents, arbitrary links or markup.
export const safeLabel = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= 60 &&
  v.trim() === v &&
  !/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>@#\\|`\[\]{}=/:：]|https?|www\.|\.com\b|电子?邮[件箱]|电邮|联系方式|微信号|电话|qq号?|[0-9]{6}|telegram|t\.me|邮箱|e-?mail/i.test(
    v,
  )
export function cleanEditorial(v: unknown): Editorial | undefined {
  if (!isEditorial(v) || typeof v.id !== 'string') return
  if (isSavedPhoto(v)) {
    const { provider, id, subject, ref, license, title, maker, medium, width, height, checked } = v
    const topic = storedSubject(subject, title)
    if (
      !topic ||
      (topic.field === '自定义' && license !== 'CC0') ||
      !/^[a-f0-9]{64}$/.test(id) ||
      typeof ref !== 'string' ||
      !safeLabel(title) ||
      !safeLabel(maker) ||
      !dayText(checked) ||
      ![width, height].every(
        (n) => Number.isSafeInteger(n) && n >= (provider === 'servier' ? 140 : 240) && n <= 1440,
      ) ||
      width / height < 0.43 ||
      width / height > 2.66 ||
      medium !== (provider === 'servier' ? 'art' : 'photo') ||
      (license !== 'CC0' && license !== 'CC-BY-4.0') ||
      (provider === 'commons' && !/^[1-9]\d{0,11}$/.test(ref)) ||
      (provider === 'wpLive' && (license !== 'CC0' || !/^[a-z0-9]{10}$/.test(ref))) ||
      (provider === 'servier' &&
        (!topic.medical ||
          license !== 'CC-BY-4.0' ||
          maker !== 'Servier Medical Art' ||
          !/^[a-z0-9][a-z0-9-]{0,89}$/.test(ref)))
    )
      return
    return { provider, id, subject, ref, license, title, maker, medium, width, height, checked }
  }
  if (v.provider === 'kylinFeed') {
    const { provider, id, license, title, maker, medium, width, height, checked, record, version } = v
    if (
      !/^[a-f0-9]{40}$/.test(id) ||
      license !== 'CC-BY-SA-3.0' ||
      !safeLabel(title) ||
      !safeLabel(maker) ||
      !dayText(checked) ||
      typeof record !== 'string' ||
      !/^[a-z]{3,24}\/[a-zA-Z0-9_-]{2,110}\.(?:jpe?g|png)$/.test(record) ||
      typeof version !== 'string' ||
      !/^\d\d\.(?:04|10)(?:\.\d{1,3})?$/.test(version) ||
      !['photo', 'art', 'new'].includes(medium) ||
      ![width, height].every((n) => Number.isSafeInteger(n) && n >= 420 && n <= 8192) ||
      width / height < 0.6 ||
      width / height > 2.8
    )
      return
    return { provider, id, title, maker, license, medium, width, height, checked, record, version }
  }
  if (v.provider !== 'forum') {
    const entry = stockIndex.get(v.provider + '-' + v.id)
    // Static credits are fully reconstructed from the shipped rights record.
    if (entry && v.license === entry.license && v.maker === entry.maker && v.title === entry.title)
      return entry
    return
  }
  const { provider, id, title, maker, license, medium, checked, width, height, topic, post, published } = v
  if (
    !/^[a-f0-9]{40}$/.test(id) ||
    !safeLabel(title) ||
    !safeLabel(maker) ||
    typeof license !== 'string' ||
    !Object.hasOwn(stockLicenses, license) ||
    !['CC0', 'CC-BY-4.0', 'CC-BY-SA-4.0'].includes(license) ||
    !['photo', 'art'].includes(medium) ||
    !dayText(checked) ||
    !dayText(published) ||
    ![topic, post].every((n) => Number.isSafeInteger(n) && n > 1 && n < 1e8) ||
    ![width, height].every((n) => Number.isSafeInteger(n) && n >= 180 && n <= 16000) ||
    width / height < 0.42 ||
    width / height > 3.2
  )
    return
  return { provider, id, title, maker, license, medium, checked, width, height, topic, post, published }
}
