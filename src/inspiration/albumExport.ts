import { assetUrl } from '../lib/assets'
import { Zip, ZipPassThrough, strToU8 } from 'fflate'
import { download } from '../lib/export'
import { escapeHtml } from '../lib/render'
import { creditInfo, isEditorial, isSavedPhoto, stockLicenses, stockPage } from './stock'
import { verifiedScenes } from './verifiedScenes'
import { assetKey, readLimited } from './sources'
import { cardUrl } from './stockClient'
import type { PhotoCard } from './match'

export const albumLimit = 40
type Receipt = { page: string; localSha256: string; creator: string; license: string; verified: string }

async function localFile(path: string, type: string, max: number, signal: AbortSignal) {
  const result = await fetch(path, {
    credentials: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!result.ok || result.headers.get('content-type')?.split(';')[0] !== type)
    throw Error('图片或许可记录不可用，请刷新图库后重试')
  return readLimited(result, max)
}
const jsonFile = async (path: string, signal: AbortSignal) =>
  JSON.parse(new TextDecoder().decode(await localFile(path, 'application/json', 512 * 1024, signal)))
const theme = `body{margin:0 auto;max-width:1200px;background:#f6f6f9;color:#23293c;font:15px/1.65 system-ui,sans-serif;padding:30px 4%}
header{display:flex;gap:12px;align-items:center}header b{background:#ede9ff;color:#583bc2;border-radius:16px;padding:2px 11px}
h1{font-size:25px;margin:0}body>p{color:#606779;margin:8px 0 24px}a{color:#5b45bd;text-decoration:none}a:hover{text-decoration:underline}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:18px}
article{overflow:hidden;border-radius:14px;background:white;box-shadow:0 0 0 1px #e5e6ee}
img{display:block;width:100%;aspect-ratio:1.58;object-fit:contain;background:#f0f0f4}
section{padding:13px 16px 18px}h2{margin:0;font-size:17px}article p{font-size:13px;color:#586179;margin:4px 0;overflow-wrap:anywhere}
small{display:block;color:#686d82;line-height:1.6;margin:6px 0 9px}section>a{font-size:13px;margin-right:14px}`

// Only authenticated, same-origin catalogue files can enter this export.
// No draft, user upload, browsing history or original manuscript is read.
export async function downloadAlbum(
  cards: PhotoCard[],
  name: string,
  signal: AbortSignal,
  progress: (i: number) => void,
) {
  if (!cards.length || cards.length > albumLimit) throw Error('请选择一组图片')
  const parts: BlobPart[] = [],
    html: string[] = [],
    credits: string[] = [],
    receipts: object[] = []
  let problem: Error | undefined,
    done = false
  const zip = new Zip((err, data, final) => {
    if (err) problem = err
    else parts.push(data as BlobPart)
    done = final
  })
  function put(path: string, data: Uint8Array | string) {
    const writer = new ZipPassThrough(path)
    zip.add(writer)
    writer.push(typeof data === 'string' ? strToU8(data) : data, true)
    if (problem) throw problem
  }
  let featured: Record<string, Receipt> | undefined
  try {
    for (let i = 0; i < cards.length; i++) {
      signal.throwIfAborted()
      const item = cards[i].source
      if (!isEditorial(item)) throw Error('只支持导出已入库和精选场景')
      let receipt: Receipt
      if (isSavedPhoto(item)) {
        receipt = await jsonFile('/api/photos/' + item.id + '/proof.json', signal)
        if (receipt.localSha256 !== item.id) throw Error('本地文件编号不一致')
      } else {
        if (!verifiedScenes.some((v) => assetKey(item) === assetKey(v))) throw Error('请重新选择图库')
        if (!featured) featured = await jsonFile(assetUrl('/editorial/SCENES.json'), signal)
        receipt = featured![assetKey(item)]
      }
      if (
        !receipt ||
        receipt.page !== stockPage(item) ||
        receipt.license !== item.license ||
        receipt.creator !== item.maker ||
        receipt.verified?.slice(0, 10) !== item.checked
      )
        throw Error('图片与许可记录不一致，已取消导出')
      const bytes = await localFile(cardUrl(item), 'image/jpeg', 3 * 1024 * 1024, signal)
      if (crypto.subtle) {
        const hash = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
        const key = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
        if (key !== receipt.localSha256) throw Error('图片内容校验失败，已取消导出')
      }
      const file = 'images/' + String(i + 1).padStart(2, '0') + '-' + item.title + '.jpg'
      put(file, bytes)
      credits.push(file + '\n' + creditInfo(item) + '\n核验日期 ' + item.checked)
      receipts.push({ file, photo: item, receipt })
      const href = encodeURI(file)
      html.push(`<article><a href="${href}"><img src="${href}" loading="lazy" alt="${escapeHtml(item.title)}"></a>
        <section><h2>${escapeHtml(item.title)}</h2>
        <p>${escapeHtml(item.maker)} · ${item.width} × ${item.height}</p>
        <small>${item.checked} 核验 · 已缩放或转码 · ${item.license === 'CC0' ? '免署名' : '发布时请保留作者、出处、许可与改动说明'}</small>
        <a href="${href}" download>保存图片</a><a rel="noreferrer" href="${escapeHtml(stockPage(item))}">原作</a><a rel="noreferrer" href="${stockLicenses[item.license]}">${item.license}</a></section></article>`)
      progress(i + 1)
    }
    const caution = '配图仅作示意。发布前请复核原作授权、肖像和商标，医学图示需另行核实。'
    put('credits.txt', '\ufeff纸鹤排版 · 场景图许可清单\n' + caution + '\n\n' + credits.join('\n\n'))
    put('receipts.json', JSON.stringify(receipts, null, 2) + '\n')
    put(
      'index.html',
      `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>纸鹤排版 · 离线图册</title><style>${theme}</style><body>
      <header><h1>纸鹤 · 离线图册</h1><b>${html.length} 张图片</b></header>
      <p><a href="credits.txt">许可清单</a>　<a href="receipts.json">逐图核验记录</a>　${caution}</p>
      <main>${html.join('\n')}</main></body></html>`,
    )
    zip.end()
    if (problem || !done) throw problem ?? Error('未能打包图库')
    signal.throwIfAborted()
    download(new Blob(parts, { type: 'application/zip' }), name + '.zip')
  } finally {
    zip.terminate()
  }
}
