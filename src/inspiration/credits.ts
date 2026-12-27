import { isEditorial, isSavedPhoto, creditInfo, stockLicenses, stockPage } from './stock'
import { isGraphic, graphicVersion, palettes, looks } from './graphic'
import { graphicLicenses } from './legal'
import type { Article, Node } from '../content/article'
import {
  cleanCredits,
  creditLicense,
  sourceNames,
  pageOf,
  imageOf,
  assetKey,
  type PictureSource,
} from './sources'

export function creditMap(a: Article) {
  const credits = new Map<string, PictureSource[]>()
  const add = (src: unknown, assets: unknown) => {
    const rows = cleanCredits(assets)
    if (typeof src === 'string' && rows.length)
      credits.set(src, cleanCredits([...(credits.get(src) ?? []), ...rows]))
  }
  add(a.cover, a.coverCredits)
  function collect(n: Node) {
    if (n.type === 'image') add(n.attrs?.src, n.attrs?.credits)
    n.content?.forEach(collect)
  }
  collect(a.body)
  return credits
}
export function creditsFor(a: Article, sources: string[]) {
  const map = creditMap(a)
  return cleanCredits(sources.flatMap((src) => map.get(src) ?? []))
}
export function sourceCredits(a: Article, library: import('../lib/packs').Library, src: string) {
  if (!src) return []
  const local = [...library.uploads, ...library.packs.flatMap((p) => p.current.images)]
  return cleanCredits([
    ...creditsFor(a, [src]),
    ...local.filter((p) => p.src === src).flatMap((p) => p.credits ?? []),
  ])
}
// A resized image or composed cover has different bytes from its library
// source. Record both identities without fetching anything or exporting
// draft text, local paths, data URLs or workspaces. Editors may remove the
// original from the shared library before a later export.
export async function stockFileIndex(
  a: Article,
  names: Map<string, string>,
  cover: string,
  files: Record<string, Uint8Array>,
) {
  const records = []
  for (const [src, assets] of creditMap(a)) {
    const sources = assets.filter(isEditorial).map((item) => ({
      title: item.title,
      creator: item.maker,
      provider: item.provider,
      page: item.provider === 'studio' ? null : stockPage(item),
      license: item.license,
      licenseUrl: stockLicenses[item.license],
      checked: item.checked,
      ...(isSavedPhoto(item) ? { librarySha256: item.id } : {}),
      credit: creditInfo(item),
    }))
    if (!sources.length) continue
    for (const file of [src === a.cover ? cover : undefined, names.get(src)]) {
      if (!file || !files[file]) continue
      const bytes = files[file]
      let fileSha256: string | null = null
      if (globalThis.crypto?.subtle) {
        const hash = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
        fileSha256 = Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('')
      }
      records.push({ file, fileSha256, sources })
    }
  }
  return records
}
export function creditFile(a: Article, names: Map<string, string>) {
  return formatCredits(
    Array.from(creditMap(a), ([src, assets]) => ({
      files: [...(src === a.cover ? ['封面'] : []), ...(names.has(src) ? [names.get(src)!] : [])],
      assets,
    })),
  )
}
export function formatCredits(entries: { files: string[]; assets: PictureSource[] }[]) {
  const lines: string[] = []
  let artwork = false,
    cc0 = false
  for (const { files, assets } of entries) {
    for (const asset of assets) {
      if (isEditorial(asset)) {
        lines.push(files.join(' / ') + ' · ' + creditInfo(asset) + '\n许可记录日期 ' + asset.checked + ' UTC')
        continue
      }
      if (isGraphic(asset)) {
        artwork = true
        lines.push(
          [
            files.join(' / ') + '  ·  ' + asset.title + ' · ' + looks[asset.look],
            sourceNames[asset.provider] + '  /  ' + asset.maker + '  /  ' + asset.id,
            graphicVersion(asset.provider) + ' · ' + asset.license + ' · 核验日期 ' + asset.checked,
            '经纸鹤排版选取、调整配色（' +
              palettes[asset.tint][0] +
              '）、构图及栅格化。原图形的商标等其他权利不随许可授予。',
            pageOf(asset),
          ].join('\n'),
        )
        continue
      }
      cc0 = true
      lines.push(
        [
          files.join(' / ') + '  ·  ' + asset.title,
          sourceNames[asset.provider] + '  /  ' + (asset.maker || '未署名') + '  /  ' + assetKey(asset),
          '上游标注 CC0  ·  记录日期 ' + asset.checked + ' UTC',
          pageOf(asset),
          imageOf(asset),
        ].join('\n'),
      )
    }
  }
  return lines.length
    ? [
        '纸鹤排版  /  开放配图来源',
        ...(cc0 ? [creditLicense] : []),
        '图片可能经过压缩、裁切或封面设计。发布前请复核出处，留意肖像、商标等其他权益。',
        ...lines,
        ...(artwork
          ? ['以下附图形源许可全文。若分发图形或衍生素材，请保留相应署名、许可与修改说明。', graphicLicenses]
          : []),
      ].join('\n\n')
    : ''
}
