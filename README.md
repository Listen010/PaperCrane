**[在线体验纸鹤排版 →](https://listen010.github.io/PaperCrane/)**　无需安装或登录。草稿保存在当前浏览器，换设备或清理浏览器数据前请先导出。

# 纸鹤排版 · PaperCrane

[![GitHub Pages 自动部署](https://github.com/Listen010/PaperCrane/actions/workflows/pages.yml/badge.svg?branch=main&event=push)](https://github.com/Listen010/PaperCrane/actions/workflows/pages.yml)　每次更新 `main`，测试通过后[自动发布在线版](docs/部署与维护.md#github-pages-自动发布)。

一套可自托管的微信公众号图文编辑器。把文稿粘贴进来，确认分段与版式，再把带样式的正文复制到公众号。没有内置付费墙、水印或用户跟踪。核心排版、模板制作和发稿包导出都可以在本机使用。

**[下载最新版](https://github.com/Listen010/PaperCrane/releases/latest)** · [快速开始](docs/快速开始.md) · [从来稿到交稿](docs/从来稿到交稿.md) · [按文配图与授权](docs/文章配图.md) · [联网找图](docs/联网找图.md) · [国内热榜与编辑日历](docs/每日灵感.md) · [模板和素材更新](docs/素材与模板.md) · [部署、模型与微信接口](docs/部署与维护.md) · [产品参考与取舍](docs/参考与取舍.md) · [Apache-2.0](LICENSE)

![纸鹤排版工作台，左边选择整套模板，中间编辑文章，右边调整卡片、相框和分隔线](docs/images/workbench.jpg)

## 立即使用

点 **导入 → 粘贴文稿 → 排版并新建**，再到 **模板 → 用本文试排** 选一套效果。确认后点 **应用到全文**，在手机宽度下预览，再点 **复制到公众号**。试排和按内容编排随在线版及最新源码更新，下载包以各次正式发布的功能为准。按稿联网找图、调用大模型和同步微信草稿箱需要自托管版，详见[版本对照](#选择运行方式)。

<!-- papercrane-downloads:start -->
[正式版 v1.5.3](https://github.com/Listen010/PaperCrane/releases/tag/v1.5.3) 提供以下下载。日常写稿只需选一份运行包。下载后可用 [SHA-256 校验清单](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/SHA256SUMS.txt) 核对文件。

| 用途 | 下载 |
|---|---|
| Windows 电脑 | [x64 便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-Windows-x64.zip) · [ARM64 便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-Windows-arm64.zip) |
| macOS | [Apple 芯片便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-macOS-arm64.zip) · [Intel 芯片便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-macOS-x64.zip) |
| Linux 电脑或服务器 | [x64 便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-linux-x64.zip) · [ARM64 便携包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-linux-arm64.zip) |
| 已安装 Node.js 24 及以上 | [通用运行包](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3.zip) |
| 已有静态网站 | [静态站点](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-static.zip)，解压后通过 HTTP(S) 提供访问 |
| 先看看配图和许可 | [离线配图样册](https://github.com/Listen010/PaperCrane/releases/download/v1.5.3/PaperCrane-1.5.3-gallery.zip)，解压后打开 `index.html` |
<!-- papercrane-downloads:end -->

**只想直接使用**，选择对应系统的便携包，完整解压到可写目录，macOS 双击 `start.command`，Windows 双击 `start.cmd`，Linux 在该目录执行 `sh start.sh`。便携包内含 Node.js，无须安装软件包。默认浏览器打开本机工作区。

**通用运行包和源码**需要 [Node.js 24 或更新版本](https://nodejs.org/)。推荐在新版 Chrome、Edge 或 Safari 使用。自动化界面测试覆盖 Chromium 和 WebKit，系统剪贴板权限场景在 Chromium 中验证。

**下载通用运行包的用户**可解压后双击 macOS 的 `start.command` 或 Windows 的 `start.cmd`。也可以在运行包根目录执行 `node scripts/launch.mjs`。运行包已带构建产物，无需执行 npm 安装。

**下载源码的用户**在项目根目录运行以下命令。

```sh
npm ci
npm run build
npm start
```

打开 [http://127.0.0.1:4396/](http://127.0.0.1:4396/)。首次启动会生成一篇可直接改动的示例稿。新建文章、切换模板和查看预览无需注册第三方账号。

## 同一篇稿，换一套版式

打开[在线版](https://listen010.github.io/PaperCrane/)，点「模板 → 用本文试排 → 并排对比」。左边保留当前试排，点「换一组」看其他搭配。点任意段落，各栏会一起跳到同一段。16 套模板各有不同的开篇和章节设计，比如「山野来信」让题图铺满正文宽度，「商务简报」把短导语放到图旁，「水墨东方」把合适的首图放到标题上方，「像素派对」用厚边和方块串起章节。

![同一篇游记使用四套模板，正文保持自然段，标题卡、题图位置、相框和分隔随模板改变](docs/images/suites.jpg)

普通段落默认自然排版，时间、地点、报名方式等连续信息合成一张卡。点预览里的段落、章节标题、图片或已有分隔线可单独调整。遇到合适的段落，还能用内置 CC0 图库试配图片、换图或撤掉。勾选「保留局部装饰」可带上原稿里手调的样式，应用后能一次撤销。

[看活动通知、季度报告、问答和图文短文的实排效果](docs/素材与模板.md#用本文试排) · [调整正文卡、标题、相框和分隔线](docs/素材与模板.md#卡片相框和分隔线)

## 一键备稿

点 **导入 → 城南端午** 先试一篇。换成自己的内容时，点 **导入 → 粘贴文稿**，打开 **一键备稿**。系统按文中各节挑选免署名照片和插画，补做 2.35∶1 的首图，从原文摘出摘要。点「换封面」「换摘要」选择候选，或在预览中点文字，直接把段落改判为小标题。[点预览中的正文配图](docs/文章配图.md)，可以查看匹配原因、搜索替换或跳过这一张。确认后点「排版并新建」。所有步骤在本地即可完成。

![端午来稿自动匹配节日样式、龙舟插画、封面和摘要](docs/images/brief.jpg)

用[端午样稿](examples/城南端午.txt)体验整条流程。更详细的样刊、横滑组图、校对和交稿操作见[从来稿到交稿](docs/从来稿到交稿.md)。[公开功能对照与自测](docs/参考与取舍.md)列出对照 96 和秀米补齐的功能、实测样稿与已知差距。

## 给一篇文章配图

打开 **图片 → 按文配图**。检查每张图对应的小标题、落点和出处，点「换一张」或「自选图片」，然后一次插入。想在导入时就配好，打开「按段配图」。处理多篇文稿可用「批量排版 → 逐篇配图」。匹配在浏览器完成，不用模型密钥，也不会把文章发给图库。

![示例文章的三个小节分别匹配编程、咖啡与跑步](docs/images/article-photos.jpg)

**图片 → 摄影与插画** 提供 640 张本地作品，含摄影 500 张、插画与绘画 140 张。可筛选「国内社区」查看安同和优麒麟的 200 张作品，也可以勾选「仅免署名 CC0」从 369 张作品中选图。选择「免署名含原创」可用其中 435 张，含 369 张 CC0 和 66 幅本地绘制的场景图。CC BY 和 CC BY-SA 作品请保留图下署名和许可。作品清单与发稿注意事项见[文章配图](docs/文章配图.md)。

## 让图库跟着选题增长

导入[给新同事的一封信](examples/给新同事的一封信.txt)。在自托管版打开 **图片 → 联网找图**，核对文章推荐的场景，点 **联网查找并入库**。需要随写随搜时，勾选 **按稿自动找图**。写稿和备稿时，每次最多查三个场景，只自动收录免署名的 CC0 图片。浏览器在本地提取场景，服务器用通用词检索，文章原文不会发给图库。新图可在下一篇稿件里继续匹配。

可以直接下载仓库中的[五篇日常样稿](docs/联网找图.md#拿不同选题试排)，从入职周会、周末早餐、课堂阅读、科技展台到医疗器具逐篇试排。需要留档时，选择「导出 → 发稿包 ZIP」，对照 `credits.txt` 和 `image-sources.json` 可查用图的来源、许可和文件摘要。

![以会议室、咖啡和键盘为例，查看自托管工作区里的图片和许可](docs/images/online-photos.jpg)

选 **精选 40**，可直接用为职场、生活、教育、科技和医疗挑选的 CC0 摄影，每类 8 张。联网检索用到国际站点，网络受限时仍可使用内置图和已经入库的图片。手动搜索还可以允许署名或选医学插画。发布前请核实图文关系、肖像、商标和医疗内容。详见[联网找图、许可记录和离线复用](docs/联网找图.md)。

## 从热榜或自己的选题起稿

在 **模板 → 国内热榜** 切换微博、百度、知乎和抖音。点标题去原站核实，点标题下面的主题预览原创样稿。选「读者互动」「热点解读」或「观点征集」，换配图或改为自己的说法，确认后新建文章。也可以直接输入「校园篮球赛」试试。

![国内热榜与机器人主题的读者互动稿，榜单使用演示数据](docs/images/china.jpg)

热榜来自[抖音火热榜的第三方标题索引](https://douyinhuo.cn/api/docs)，自托管版可用 [UApiPro 匿名免费接口](https://uapis.cn/docs/api-reference/get-misc-hotboard)补缺。索引仅用于选题和跳转，不提供原帖、照片或视频的转载许可。无须配置付费密钥。来源故障时仍可自拟选题、使用编辑日历和本地图库。

## 节气节日和配图

从 **模板 → 今日灵感** 浏览未来 90 天的节气节日、按星期轮换的选题和带出处的热门话题。全年有 73 个日历和日常主题，每个主题有三种用途。选好卡片，切换来信、活动邀请、服务通知或解读稿，题图与正文同步预览。「新建文章」创建独立新稿，「套用样式」保留当前文字和图片。可换图、换设计和收藏整套模板。

![今日灵感，选择节气与用途并预览可编辑样稿](docs/images/inspiration.jpg)

在 **图片 → 国内图形** 搜索「生肖」「机器人」「火锅」等主题，选择插画、透明分隔图或贴纸，换色后直接插入文章。「下载整套」生成含三种配图和许可说明的 ZIP。选择主题插画并填写题图文字时还会多一张带字封面。

![选择国内图形、颜色和用途](docs/images/graphics.jpg)

774 个开源图形另行计数。自托管版默认联网查询国内四榜，按需每日检查安同社区投稿、每周检查优麒麟新系列。静态版使用随附的配图库。国际来源默认关闭，可以在「今日灵感 → 更新设置」中启用。[查看来源、授权和离线用法](docs/每日灵感.md)。

## 常用路径

| 任务 | 怎么做 |
| --- | --- |
| 追踪当天选题 | 「国内热榜」选择平台和主题，点「自拟选题」修改角度，核实材料后再发稿。 |
| 做同款封面和分隔图 | 「图片 → 国内图形」选图、换色，点击「下载整套」。 |
| 筹备节日活动 | 「今日灵感 → 节气节日」选择主题和活动邀请，填入名称、时间、地点和报名信息后新建文章。 |
| 已有文章，希望尽快发稿 | 「导入」粘贴或上传文件 → 检查预览 → 「排版并新建」→ 「复制到公众号」。 |
| 同时处理几篇来稿 | 「我的文章 → 批量排版」多选文档，选择逐篇推荐或统一版式，逐稿预览再确认新建。草稿箱也支持整批备份。 |
| 试套栏目样式 | 「模板 → 样刊套版」同步对比原稿和两份方案。也能从自己的文章提取版式，带入固定开头和结尾。 |
| 制作图集 | 「图片 → 拼图与横滑图集」添加 2 至 12 张，调整图注、布局和取景。可合成单图。 |
| 封面一稿多用 | 「布局 → 自由设计封面」保存图层，按四种画幅导出，也可导入之前的封面工程。 |
| 给编辑审读 | 「预览 → 送审与批注」下载离线审稿页，自托管版还可生成限时链接。批注与文章分别保存。 |
| 找回某段修改 | 「历史 → 对比当前稿」勾选需要恢复的内容，预览结果后恢复。 |
| 运营固定栏目 | 在样稿里写 `{{刊号}}` 和 `{{作者}}`，保存为附带样稿的模板。下期用「从样稿新建」，同名字段只填一遍。 |
| 和同事共用素材 | 「素材包 → 制作素材包」选择模板、片段和图片，标注作者与授权。可下载文件、共享到当前服务器，或生成 HTTPS 订阅源。更新前可预览，安装后可回退一次。 |

![导入文章时选择推荐版式、可选题图和排版细节，右边同步预览](docs/images/layout.jpg)

## 功能范围

- **本地排版**。浏览器内置五分类中文段落模型。它与规则配合，判断标题、次标题、引语、提示和正文。可逐段改判、标重点、按完整句子拆长段、加章节装饰和匹配本地题图。排版变换会校验文字，不让模型重写原文。粘贴格式解析和首行提取发生在排版之前。
- **图文编辑**支持 16 套联动模板、6 套栏目样刊和 12 种常用布局，提供 9 种标题卡片、8 种正文文本框、8 种相框和 16 种分隔线。可拖动段落、刷格式、查找替换、编辑大纲、插入表格与二维码、分层设计封面。额外 3 个示例素材包包含 8 套样稿模板，其中 4 套可以填空。
- **导入导出**。支持 DOCX、Markdown、TXT、HTML、纸鹤 JSON 和粘贴图文。导出 HTML、Markdown、纯文本、可编辑 JSON、长图 PNG、打印或另存为 PDF。发稿 ZIP 里有正文、标题、独立配图和稿件备份，设置了摘要或封面时一并导出。
- **发稿检查**。支持文字校对、自建词表、手机宽度和消息卡片预览、检查占位符和外链、按图片复制或下载、单独复制标题与摘要。可选接入微信草稿箱，需要服务器配置并逐次确认。程序没有群发接口。
- **草稿保护**。编辑后自动保存，支持历史预览、恢复和另存。两端同时编辑旧版本会保留冲突副本。自托管数据库会复用相同的本地图片，可在线备份。
- **可选大模型**。服务端可接兼容 Chat Completions 的接口，用于辅助判段、拟提纲、写作、润色、精简和建议标题摘要。模型调用只在主动操作时发生。第三方模型的费用与内容处理规则由提供方决定。

## 选择运行方式

| | 自托管 B/S 版 | 静态浏览器版 |
| --- | --- | --- |
| 启动方式 | `npm run build && npm start` | [打开在线版](https://listen010.github.io/PaperCrane/)，或[部署到自己的站点](docs/部署与维护.md#静态浏览器版) |
| 草稿与历史 | 服务端 SQLite，每稿保留 24 个版本 | 本浏览器 IndexedDB，每稿保留 16 个版本 |
| 个人模板、收藏、素材和订阅 | 当前浏览器 | 当前浏览器 |
| 国内热榜 | 服务器合并请求，四榜共用主索引，支持备用源 | 浏览器直接访问主索引 |
| 本地配图和模板 | 640 张配图、774 个开源图形、节气节日与自拟选题 | 同左 |
| 按段匹配、换图与批量插图 | 本机计算、无需密钥 | 同左 |
| 按稿联网找图 | 自动检索 CC0，保存到工作区，可导出图片和逐图许可记录 | 仅提供本地选图 |
| 国内社区新作 | 安同投稿按日检查，优麒麟新系列按周检查 | 随版本更新 |
| 国际图库与选题，可选 | iNaturalist、克利夫兰艺术博物馆、中文维基阅读量、Hacker News 和 Google 趋势地区搜索词 | 支持 iNaturalist、中文维基和 Hacker News |
| 本地排版、复制、导出、离线素材包、HTTPS 订阅 | 支持 | 支持 |
| 审稿 | 可撤销的限时快照、离线审稿和批注回传 | 离线审稿和批注文件 |
| 同一工作区共享素材、服务端大模型、微信草稿同步 | 可用，后两项需单独配置 | 无服务端功能 |

自托管版采用单工作区设计，拥有同一工作区访问权限的人都能访问、修改、删除其中的文章和共享包。只适合个人或互相信任的编辑小组。面向公众提供无账号体验时，建议部署静态版，让不同访客的文稿留在各自浏览器里。清除浏览器数据前请导出备份。

## 开发

**[main 全自动发布](docs/版本发布.md#main-全自动发布)默认关闭。** 将仓库变量 `PAPERCRANE_AUTO_RELEASE` 设为 `preview`，下次更新 `main` 就会自动演练。改为 `true` 后，每次更新通过测试，工作流就会自动判断版本、验证九个包、打标签、发布 Release 并更新下载区。删除变量即可关闭，不影响在线版部署。

维护者可在 [PaperCrane Release](https://github.com/Listen010/PaperCrane/actions/workflows/release.yml) 点击 **Run workflow**，选择 `main` 和「自动判断 (auto)」。工作流会根据上次正式版以来的提交计算版本号，并在 **Summary** 列出依据。也可以手选修订、小版本或大版本。默认只演练，勾选「正式发布」才会在九个包全部通过检查后创建标签、发布 Release 并更新上方下载区。[发布与演练指南](docs/版本发布.md)

```sh
npm ci
npm run dev
```

`npm run benchmark` 用三组共 38 篇中文来稿复测段落识别，`npm run benchmark -- --verbose` 同时打印按段选图结果。样稿参与过调优，只用来观察回归。

如需使用国内 npm 镜像，可将安装命令改为 `npm ci --registry=https://registry.npmmirror.com --replace-registry-host=always --no-audit --no-fund`。运行包不需要这一步。详见[部署与维护](docs/部署与维护.md)。

本机开发端口为 5173，API 代理到 4397。测试建议使用隔离的临时目录。不应将 `E2E_BASE_URL` 指向正在使用的工作区，界面测试会创建和修改数据。

| 命令 | 用途 |
|---|---|
| `npm run editorial` | 检查作品标识、作者、许可、尺寸、正文图哈希与逐件清单 |
| `npm run album` | 用内置作品生成独立离线配图样册 ZIP，解压打开 `index.html` 即可 |
| `npm run typecheck` | TypeScript 类型和未使用代码检查 |
| `npm test` | 排版、模板、存储、接口、备份及外部服务模拟测试 |
| `npm run build` | 构建网页和第三方声明 |
| `npx playwright install chromium` 后运行 `npm run test:e2e` | 以临时内存数据库和已构建前端执行浏览器测试 |
| `npm run build:static` 后运行 `npm run test:pages` | 用 Chromium 在本地 `/PaperCrane/` 子目录复测 GitHub Pages 静态版 |
| `npx playwright install webkit` 后运行 `npm run test:webkit` | 复测 WebKit 下的编辑、手机布局、预览和导出等流程，跳过 Chromium 专用剪贴板用例 |
| `npm run train` | 使用项目内的示例重新训练本地段落模型 |
| `npm run graphics` | 根据锁定的图形包和原许可证重新生成国内图形库，不需要定时运行 |
| `npm run examples` | 从脚本重新生成示例包与索引 |
| `npm run catalog -- ./my-packs ./site/packs` | 把已审核的文件制作为可订阅的静态目录 |
| `npm run backup` | 在线备份数据库并执行完整性检查 |
| `npm run release` | 构建可解压运行的 ZIP，输出在 `release/` |

**新手排版回归**　调整模板后，用[五项新手体验检查](docs/素材与模板.md#五项新手体验检查)从空稿和现成文章各试一次。以下用例已包含在常规浏览器测试中。安装 Chromium 并完成 `npm run build` 后，可以单独运行。

```sh
npm run test:e2e -- tests/arrangement.spec.ts tests/cards.spec.ts tests/local-style.spec.ts tests/photo-composition.spec.ts tests/layout-restore.spec.ts
```

**代码位置**　`src/components/` 是编辑器界面，`src/content/` 定义文章模型与主题，`src/lib/auto.ts` 负责版式建议，`src/lib/render.ts` 为预览、复制和同步产生内联样式 HTML。`src/inspiration/` 包含日历、选题、来源解析、许可检查和题图生成。`server/inspiration.mjs` 管理开放来源的请求与缓存。`server/` 基于 Node HTTP 与 SQLite，图片处理依赖已打入运行包。源码部署请先执行 `npm ci`。`scripts/` 包括素材目录、训练、许可清单和运行包制作工具。

## 边界与授权

微信后台可能过滤样式、链接、外链图片和内嵌图片。复制后请使用微信后台的手机预览核对。复杂 Word 页面、浮动对象、Markdown 无法表达的局部样式以及生成式写作中的事实都需要人工检查。详情见[部署与维护](docs/部署与维护.md)。

本项目按 [Apache License 2.0](LICENSE) 提供。随附 [NOTICE](NOTICE) 及构建产生的 `dist/THIRD_PARTY_NOTICES.txt`。国内图形分别采用 [IconPark 的 Apache-2.0](https://github.com/bytedance/IconPark/blob/master/LICENSE) 与 [TDesign Icons 的 MIT](https://github.com/Tencent/tdesign-icons/blob/develop/LICENSE) 许可，商业使用请遵守[随附条款](public/graphics/LICENSES.txt)，再分发时保留原署名、许可证和改动说明。`public/art` 的演示插图为项目生成。`public/editorial` 的[逐件清单](public/editorial/CREDITS.txt)列出 CC0、CC BY 和 CC BY-SA 作品。`public/open` 的[自然摄影与馆藏](public/open/CREDITS.txt)采用 CC0。使用时按[各图的条件](docs/文章配图.md)保留署名、许可与改动说明。用户自行导入的图片、字体、文稿和第三方素材各自保留原授权。纸鹤与微信、96 编辑器、秀米无隶属或合作关系。
