import { assetUrl } from './assets'
import type { Article } from '../content/article'
import { reviewSnapshot, type Feedback } from './review'
import { filename, saveText, localImages } from './export'

async function component(file: string) {
  const res = await fetch(assetUrl('/' + file), { credentials: 'same-origin' })
  if (!res.ok) throw Error('阅稿页面资源缺失，请刷新应用后重试')
  return res.text()
}
export async function saveReader(article: Article) {
  const [shell, css, js, images] = await Promise.all([
    component('read.html'),
    component('read.css'),
    component('read.js'),
    localImages(article),
  ])
  if (!shell.includes('id="paper"') || !js.includes('papercrane-feedback') || !css.includes('#paper'))
    throw Error('当前部署缺少阅稿组件，请重新构建')
  const data = reviewSnapshot(article, images)
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  const csp = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; connect-src 'none'; base-uri 'none'; form-action 'none'`
  const json = JSON.stringify(data).replace(
    /[<>&]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  const html = shell
    .replace(
      /<link [^>]*read\.css[^>]*>/,
      () => `<meta http-equiv="Content-Security-Policy" content="${csp}"><style>${css}</style>`,
    )
    .replace(
      /<script [^>]*read\.js[^>]*><\/script>/,
      () =>
        `<script id="offline" nonce="${nonce}" type="application/json">${json}</script><script nonce="${nonce}">${js}</script>`,
    )
  if (!html.includes('id="offline"') || !html.includes('Content-Security-Policy'))
    throw Error('离线阅稿页生成失败')
  saveText(filename(data.title) + '-离线审稿.html', html, 'text/html')
}
export const exportFeedback = (entry: Feedback) =>
  saveText(
    filename('纸鹤批注-' + entry.title + '-' + entry.name) + '.json',
    JSON.stringify(entry, null, 2),
    'application/json',
  )
