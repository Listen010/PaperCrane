import { CircleHelp, LogOut } from 'lucide-react'
import { version } from '../../package.json'
import { useStudio, type ModalName } from '../studio'
import { ArticlePhotos } from '../inspiration/ArticlePhotos'
import { Inspiration } from '../inspiration/Inspiration'
import { AutoDialog } from './AI'
import { Preview, CheckDialog } from './Publish'
import { Batch } from './Batch'
import { Details } from './Details'
import { TemplateFields } from './Fields'
import { Drafts, Versions, Find, Markdown, LinkDialog, QR } from './Files'
import { Packs, NewTemplate } from './Resources'
import { PackMaker } from './PackMaker'
import { ReviewDialog } from './Review'
import { ProofDialog } from './Proof'
import { EditionDialog } from './Editions'
import { LayoutTrial } from './LayoutTrial'
import { PhotoSetDialog } from './PhotoSet'
import { Cover } from './Cover'
import { WeChat } from './WeChat'
import { Modal } from './ui'
import { demo } from '../content/article'
import { browserOnly, store } from '../lib/store'
function Help() {
  const { open, close, status, session, create, perform, library, saveLibrary } = useStudio()
  const preset = library.saved.find((t) => t.id === library.defaultId)
  return (
    <Modal
      width={600}
      title="纸鹤排版 · 使用帮助"
      icon={CircleHelp}
      close={close}
      footer={
        <>
          {status.protected && (
            <button
              className="mini-link"
              onClick={() =>
                perform(async () => {
                  await session.flush()
                  await store.logout()
                  location.reload()
                })
              }
            >
              <LogOut size={16} />
              退出登录
            </button>
          )}
          <div className="push" />
          <button className="outline-btn" onClick={() => perform(() => create(demo()))}>
            新建示例稿
          </button>
          <button className="primary" onClick={() => open('import')}>
            导入文章
          </button>
        </>
      }
    >
      <div className="help-text">
        <h3>从文稿到公众号</h3>
        <ol>
          <li>点「导入」，粘贴原稿或选择 DOCX、Markdown、TXT、HTML 文件。点「排版并新建」保留原稿。</li>
          <li>打开「一键备稿」可按段配免署名图、补齐封面和摘要。预览里的文字可直接点选改判。</li>
          <li>
            打开「模板 →
            用本文试排」，点「并排对比」，看同一段在不同模板里的效果。选好后检查标题卡、正文重点、相框与章节分隔，再点「应用到全文」。
          </li>
          <li>点选段落后打开「局部样式」可单独加框或取消卡片。鼠标移到段落左侧可拖动、收藏和复制。</li>
          <li>
            点「预览」检查手机断行。点「复制到公众号」，在微信公众平台新建图文，粘贴到正文。右上角下拉菜单可单独复制标题。
          </li>
          <li>
            本地图片和链接可能被平台过滤。导出 ZIP 发稿包可按顺序补传本地图，发送到手机预览后再正式发布。
          </li>
        </ol>
        <h3>栏目与发稿</h3>
        <p>
          在「模板 → 样刊套版」对照两套排版，或从自己的旧稿提取正文样式和固定头尾。「图片 →
          拼图与横滑图集」可一次添加 2 至 12 张，微信中滑动效果异常时请改用「复制静态版」。
        </p>
        <p>
          「布局 → 自由设计封面」可编辑图层并导出四种尺寸。正文完成后用「文字校对」逐项核实。到「预览 →
          消息卡片」看封面裁切，或在「送审与批注」生成离线审稿页。
          {!browserOnly && status.reviews
            ? '限时链接仅供持有人阅读这次快照和反馈，在本机地址创建的链接无法在手机上访问。'
            : ''}
        </p>
        <p>
          「历史 →
          对比当前稿」可选择恢复某一段或一张图。换设备前请导出稿件、素材包、封面工程和需要保留的批注。
        </p>
        <h3>今日灵感与开放图库</h3>
        <p>
          打开模板中心的「今日灵感」可预览未来 90
          天的节气、节日和公开榜单生成的样稿。点「新建文章」生成独立新稿，「套用样式」只换版式。图片面板的「开放图库」支持插图和换图。发稿包会附带所用开放图片的来源记录。
        </p>
        <p>
          「国内热榜」汇集微博、百度、知乎、抖音的标题索引。点标题回原站核验，点主题生成模板。更新设置中可以关闭联网，国际来源默认关闭。选题与图形均在本机处理，不发送稿件。
        </p>
        <p>
          「按文配图」会根据小标题和正文在本机选图，已配图的小节会跳过。在「摄影与插画」选择「免署名含原创」可用
          435 张内置作品，勾选「仅免署名 CC0」可用其中的 369
          张。需要署名的图片在预览、复制及导出时自动附上作者和许可，发布前请复核。图形与摄影分开统计。
        </p>
        <p>
          自托管版在「图片 → 联网找图」中可开启「按稿自动找图」。写作时只向国际图库查询场景词，符合条件的 CC0
          图片入库后可离线复用。手动选择医学插画时需要署名。发稿前请复核画面、肖像、商标及医疗用途。
        </p>
        <h3>素材与模板</h3>
        <p>
          用「存为我的模板」保存当前全文样式，也可附带样稿、导出资源包。使用「素材包」安装或订阅新内容。个人素材、收藏和安装记录保存在当前浏览器。
        </p>
        <p>
          {
            '制作每期都能填写的模板时，可在文中加入 {{刊号}}、{{活动日期}}，然后附带样稿保存。选择「从样稿新建」可一次填写全文同名字段。'
          }
        </p>
        {preset && (
          <div className="between">
            <p>新稿默认使用「{preset.name}」</p>
            <button
              className="mini-link"
              onClick={() => perform(() => saveLibrary({ defaultId: undefined }), '已恢复自动推荐版式')}
            >
              取消默认版式
            </button>
          </div>
        )}
        <h3>数据与模型</h3>
        <p>
          {browserOnly
            ? '当前为浏览器版。所有草稿和历史保存在本站的 IndexedDB 中，清除站点数据前请导出备份。'
            : '当前为自托管版。草稿和历史保存在当前服务器的 SQLite 数据库中。'}
          内置小模型只在浏览器内识别段落，配合规则匹配主题。
          {status.model
            ? '可选写作模型为 ' + status.model + '，只在主动调用时发送相关文字。'
            : '未连接生成式大模型。详细配置可查看 AI 写作面板。'}
        </p>
        <div className="shortcut-list">
          {[
            ['保存版本', '⌘ / Ctrl + S'],
            ['查找替换', '⌘ / Ctrl + F'],
            ['导入文章', '⌘ / Ctrl + O'],
            ['插入链接', '⌘ / Ctrl + K'],
            ['撤销', '⌘ / Ctrl + Z'],
            ['退出专注', 'Esc'],
          ].map(([action, key]) => (
            <div key={action}>
              {action}
              <kbd>{key}</kbd>
            </div>
          ))}
        </div>
        <p className="subtle">纸鹤排版 v{version} · Apache-2.0 · 与微信、96 和秀米无隶属关系。</p>
      </div>
    </Modal>
  )
}
export function Dialogs({ modal }: { modal: ModalName }) {
  if (modal?.startsWith('edition:')) return <EditionDialog initial={modal.slice(8)} />
  switch (modal) {
    case 'tryLayout':
    case 'tryLayoutKeep':
      return <LayoutTrial preserve={modal === 'tryLayoutKeep'} />
    case 'capture':
      return <NewTemplate capture />
    case 'webPhotos':
      return <ArticlePhotos mode="web" />
    case 'stock':
      return <ArticlePhotos mode="library" />
    case 'match':
      return <ArticlePhotos mode="match" />
    case 'today':
    case 'gallery':
    case 'graphics':
    case 'hot':
      return <Inspiration entry={modal} />
    case 'ai':
      return <AutoDialog />
    case 'import':
      return <AutoDialog importMode />
    case 'drafts':
      return <Drafts />
    case 'preview':
      return <Preview />
    case 'review-notes':
      return <ReviewDialog notes />
    case 'review':
      return <ReviewDialog />
    case 'proof':
      return <ProofDialog />
    case 'check':
      return <CheckDialog />
    case 'history':
      return <Versions />
    case 'find':
      return <Find />
    case 'markdown':
      return <Markdown />
    case 'link':
      return <LinkDialog />
    case 'image':
      return <LinkDialog image />
    case 'qr':
      return <QR />
    case 'packs':
      return <Packs />
    case 'newTemplate':
      return <NewTemplate />
    case 'batch':
      return <Batch />
    case 'details':
      return <Details />
    case 'fields':
      return <TemplateFields />
    case 'makePack':
      return <PackMaker />
    case 'photos':
      return <PhotoSetDialog />
    case 'designCover':
      return <Cover fromArticle />
    case 'cover':
      return <Cover />
    case 'publish':
      return <WeChat />
    case 'help':
      return <Help />
    default:
      return null
  }
}
