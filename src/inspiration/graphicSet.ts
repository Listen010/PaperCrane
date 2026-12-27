import { strToU8, zipSync } from 'fflate'
import { download, filename, localImageBlob } from '../lib/export'
import { formatCredits } from './credits'
import { cleanGraphic, palettes, type Graphic, type Look } from './graphic'
import { inlineGraphic } from './illustrate'

// Accept only the selected graphic and explicitly previewed text. Keep drafts,
// hotlist entries and other article metadata out of a standalone set.
export async function saveGraphicSet(current: Graphic, title = '') {
  const asset = cleanGraphic(current)
  if (!asset) throw Error('未找到图形来源')
  const files: Record<string, Uint8Array> = {}
  const notes: { files: string[]; assets: Graphic[] }[] = []
  const render = async (look: Look, name: string, heading = '') => {
    const variant = { ...asset, look }
    const jpegOrPng = await inlineGraphic(variant, heading)
    const blob = await localImageBlob(jpegOrPng)
    files[name] = new Uint8Array(await blob.arrayBuffer())
    notes.push({ files: [name], assets: [variant] })
  }
  if (title.trim() && asset.look === 'picture') await render('picture', 'cover.jpg', title)
  await render('picture', 'picture.jpg')
  await render('divider', 'divider.png')
  await render('sticker', 'sticker.png')
  files['credits.txt'] = strToU8(formatCredits(notes))
  download(
    new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: 'application/zip' }),
    filename(asset.title + '·' + palettes[asset.tint][0]) + '-配图.zip',
  )
}
