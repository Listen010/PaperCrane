import { imageUrl } from '../lib/assets'
import { useState } from 'react'
import { CloudUpload, Copy, FolderCheck, ImagePlus, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useStudio } from '../studio'
import { imagesOf } from '../lib/render'
import { errorText, browserOnly, store } from '../lib/store'
import { imageFile } from '../lib/import'
import { nodeText } from '../content/article'
import { Modal } from './ui'

async function prepare(src: string, cover = false) {
  if (/^https?:/i.test(src)) throw Error('外链配图需要先替换为本地图片')
  if (/^data:image\/gif/i.test(src)) throw Error('微信草稿接口不支持 GIF，请先更换静态配图')
  if (!cover && /^data:image\/(?:jpeg|png);/.test(src) && src.length < 1330000) return src
  const image = new Image()
  image.src = imageUrl(src)
  await image.decode().catch(() => {
    throw Error('图片读取失败，请在正文中替换后重试')
  })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const ratio = cover ? 2.35 : image.naturalWidth / image.naturalHeight
  const w = Math.min(image.naturalWidth, image.naturalHeight * ratio),
    h = w / ratio
  let scaled = Math.min(cover ? 1175 : 1600, w, ratio * 5400)
  for (let n = 0; n < 6; n++) {
    canvas.width = Math.max(1, Math.round(scaled))
    canvas.height = Math.max(1, Math.round(scaled / ratio))
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(
      image,
      (image.naturalWidth - w) / 2,
      (image.naturalHeight - h) / 2,
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    const data = canvas.toDataURL('image/jpeg', 0.92 - n * 0.055)
    if (data.length < 1330000) return data
    scaled *= 0.86
  }
  throw Error('图片压缩后仍超过微信大小限制，请先更换图片')
}
export function WeChat() {
  const { article: a, session, status, copy, close } = useStudio()
  const sources = imagesOf(a.body)
  const [cover, setCover] = useState(
    a.cover || sources.find((src) => !/^https:|^data:image\/gif/i.test(src)) || '',
  )
  const [digest, setDigest] = useState(a.digest ?? '')
  const [waiting, setWaiting] = useState(false),
    [done, setDone] = useState(''),
    [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const invalid =
    !a.title.trim() || Array.from(a.title).length > 32
      ? '请将标题控制在 1–32 个字以内'
      : Array.from(a.author).length > 16
        ? '请将作者署名控制在 16 字内'
        : sources.some((src) => /^https:|^data:image\/gif/i.test(src))
          ? '正文含外链或 GIF，请换成本地静态图片'
          : !a.body.content?.length || (!nodeText(a.body).trim() && !sources.length)
            ? '请先填写正文'
            : ''
  const submit = async () => {
    if (!confirm || !cover || waiting || !status.wechat) return
    setWaiting(true)
    setError('')
    try {
      await session.flush()
      const { id, rev } = session.draft
      const images = []
      for (const src of sources) images.push(await prepare(src))
      const payload = { id, rev, digest, cover: await prepare(cover, true), images, confirm: true as const }
      if (JSON.stringify(payload).length > 23 * 1024 * 1024) throw Error('图片总量超过同步限制，请压缩后重试')
      const result = await store.sendDraft(payload)
      setDone(result.reused ? '此版本已存入草稿箱，未重复创建。' : '草稿已创建。')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setWaiting(false)
    }
  }
  return (
    <Modal
      title="同步到微信草稿箱"
      icon={CloudUpload}
      close={() => {
        if (!waiting) close()
      }}
      width={535}
      footer={
        <>
          {done ? (
            <button className="primary" onClick={close}>
              完成
            </button>
          ) : (
            <>
              <button
                className="outline-btn"
                disabled={waiting}
                onClick={() => {
                  copy()
                  close()
                }}
              >
                <Copy size={15} />
                复制正文
              </button>
              {status.wechat && (
                <button
                  className="primary"
                  disabled={!cover || !!invalid || !confirm || waiting}
                  onClick={() => void submit()}
                >
                  {waiting ? <LoaderCircle size={16} className="spin" /> : <CloudUpload size={16} />}
                  {waiting ? '正在同步…' : '确认存入草稿箱'}
                </button>
              )}
            </>
          )}
        </>
      }
    >
      {done ? (
        <div className="empty">
          <FolderCheck size={32} />
          <b>已保存到 {status.wechat} 的草稿箱</b>
          <p>{done}请到微信后台检查图片、段落和封面。文章尚未发布。</p>
          <a href="https://mp.weixin.qq.com/" target="_blank" rel="noreferrer">
            打开微信公众平台
          </a>
        </div>
      ) : !status.wechat ? (
        <div className="config-hint">
          <h3>{browserOnly ? '请在自托管版启用草稿箱' : '还没有绑定公众号'}</h3>
          <p>
            所有作者均可直接复制排版。若公众号已开通草稿与素材接口权限，可在自托管服务的 .env
            中添加以下配置并重启。
          </p>
          <pre>
            WECHAT_APP_ID=你的公众号AppID{'\n'}WECHAT_APP_SECRET=你的服务端密钥{'\n'}
            WECHAT_ACCOUNT_NAME=公众号名称
          </pre>
          <p>
            按账号的开发设置配置服务器出口
            IP。请妥善保管密钥，勿写进浏览器、素材包或共享仓库。此通道仅创建草稿。
          </p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://developers.weixin.qq.com/doc/service/guide/product/draft.html"
          >
            微信官方草稿箱文档
          </a>
        </div>
      ) : (
        <div className="stack">
          <div className="source-summary">
            <ShieldCheck size={18} />
            <div>
              <b>{a.title || '未填写标题'}</b>
              <p>目标账号　{status.wechat}</p>
            </div>
          </div>
          <div className="wx-cover">
            <label>
              {cover ? <img alt="微信封面预览" src={imageUrl(cover)} /> : <ImagePlus size={26} />}
              <span>{cover ? '更换封面' : '选择本地封面'}</span>
              <input
                hidden
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  try {
                    setCover((await imageFile(file)).attrs!.src)
                  } catch (err) {
                    setError(errorText(err))
                  }
                }}
              />
            </label>
            <p className="subtle">封面居中裁切为 2.35∶1，并上传至微信永久素材库。</p>
          </div>
          <label className="field">
            摘要（选填）
            <textarea
              className="textarea"
              maxLength={120}
              value={digest}
              onChange={(e) => setDigest(e.target.value)}
              placeholder="留空由微信从正文截取"
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            同意把文章、封面和 {sources.length} 张正文配图上传至此账号
          </label>
          <p className="subtle">
            此操作仅存草稿，不群发。若途中失败，已上传的素材可能保留。网络超时请先到后台核对，避免重复创建。
          </p>
          {(invalid || error) && <div className="error-text">{invalid || error}</div>}
        </div>
      )}
    </Modal>
  )
}
