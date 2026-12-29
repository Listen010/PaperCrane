// Package the runtime from an allowlist. No .env, user database, workspace packs
// or local dependency tree may enter a distributable build.
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { build } from 'esbuild'
import { portable } from './portable.mjs'
import { createHash } from 'node:crypto'
const { name, version, engines, license, type, description, scripts } = JSON.parse(
  await readFile('package.json', 'utf8'),
)
const runtime = process.argv[3] ? await portable(process.argv[3]) : null
const prefix = 'PaperCrane-' + version + (runtime ? '-' + runtime.platform : '')
const dest = resolve(process.argv[2] || 'release')
const files = {}
function put(path, data, exec = false) {
  const mode = exec ? 0o100755 : 0o100644
  // The ZIP stores Unix mode bits so start.command remains executable on extraction.
  files[prefix + '/' + path] = [
    data,
    { os: 3, attrs: mode << 16, level: /\.(jpg|png|webp)$/i.test(path) ? 0 : 7 },
  ]
}
for (const file of [
  'LICENSE',
  'public/open/CREDITS.txt',
  'public/editorial/CREDITS.txt',
  'public/editorial/SCENES.json',
  'public/graphics/LICENSES.txt',
  'NOTICE',
  'README.md',
  'examples/城南端午.txt',
  'examples/给新同事的一封信.txt',
  'examples/周末早餐.txt',
  'examples/周五最后一节课.txt',
  'examples/科技展台.txt',
  'examples/医疗器具开放日.txt',
  'examples/实验室开放日.txt',
  'examples/旧书交换会.txt',
  'examples/排版回归样稿.txt',
  'examples/排版复测样稿.txt',
  'examples/排版抽测样稿.txt',
  ...(runtime ? [runtime.launcher] : ['start.command', 'start.cmd', 'start.sh']),
  '.env.example',
  'scripts/launch.mjs',
  'scripts/backup.mjs',
  'scripts/catalog.mjs',
  'src/inspiration/sources.ts',
  'src/inspiration/stock.ts',
  'src/inspiration/subjects.ts',
  'src/inspiration/verifiedScenes.ts',
  'src/inspiration/editorialCatalog.ts',
  'src/inspiration/sceneCatalog.ts',
  'src/inspiration/trends.ts',
  'src/inspiration/china.ts',
  'src/inspiration/graphic.ts',
  'src/inspiration/glyphs.ts',
  'src/content/article.ts',
  'src/content/themes.ts',
  'src/lib/assets.ts',
  'src/lib/photos.ts',
  'src/lib/render.ts',
  'src/lib/review.ts',
  'src/lib/styles.ts',
  'src/lib/decoration.ts',
  'src/lib/arrangement.ts',
  'src/lib/direction.ts',
]) {
  put(file, await readFile(file), /\.(command|sh)$/.test(file))
}
if (runtime) {
  put(runtime.executable, runtime.exe, !runtime.windows)
  put('runtime/LICENSE', runtime.terms)
  put('runtime/SOURCE.json', strToU8(JSON.stringify(runtime.evidence, null, 2) + '\n'))
  const shell = runtime.windows ? 'runtime\\node.exe' : './runtime/node'
  put(
    '启动说明.txt',
    strToU8(
      '\ufeff' +
        [
          '纸鹤排版 ' + version + ' · ' + runtime.platform + ' 便携版',
          '请先完整解压到可写目录，再运行 ' + runtime.launcher + '。无需安装 Node.js 或 npm 依赖。',
          '浏览器打开 http://127.0.0.1:4396/ 。请保留终端窗口，待稿件保存后按 Ctrl+C 停止。',
          '如浏览器未自动打开，可以直接访问上面的网址。导入页提供 3 篇试排样稿。',
          '运行包默认只监听本机。自托管与离线配置请参考 docs/部署与维护.md。',
          '草稿和历史记录在 data 目录。更换版本前，在此目录运行 ' + shell + ' scripts/backup.mjs。',
          '换电脑或浏览器前另行导出个人素材包、封面工程和批注。不要将使用过的 data 或 .env 公开。',
          '本包包括 Node.js ' + runtime.evidence.version + '，来源和完整许可见 runtime 目录。',
          '项目代码为 Apache-2.0，第三方作品按各自许可使用，请在发稿前核对署名。',
          '如需命令行启动，在当前目录执行 ' + shell + ' scripts/launch.mjs。',
          '',
        ].join('\r\n'),
    ),
  )
}
const folders = [
  ['server', /\.mjs$/],
  ['dist', /\.(?:js|html|css|txt|json|svg|jpg|woff2)$/],
  ['docs', /\.(?:md|jpg)$/],
  ['examples/materials', /\.json$/],
]
for (const [dir, allow] of folders) {
  for (const path of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!path.isFile() || path.name.startsWith('.') || !allow.test(path.name)) continue
    const relative = join(path.parentPath, path.name).replaceAll('\\', '/')
    if (relative.split('/').some((s) => s.startsWith('.'))) continue
    if (relative === 'server/resize.mjs') {
      // The portable runtime has no node_modules tree. Include only the
      // worker codecs and the small dimension parser they depend on.
      const bundle = await build({
        entryPoints: [relative],
        bundle: true,
        platform: 'node',
        target: 'node24',
        format: 'esm',
        write: false,
        banner: {
          js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
        },
      })
      put(relative, bundle.outputFiles[0].contents)
    } else put(relative, await readFile(relative))
  }
}
if (!files[prefix + '/dist/index.html']) throw Error('请先执行 npm run build')
put(
  'package.json',
  strToU8(
    JSON.stringify(
      {
        name,
        version,
        description,
        license,
        engines,
        type,
        private: true,
        scripts: {
          start: scripts.start,
          launch: scripts.launch,
          backup: scripts.backup,
          catalog: scripts.catalog,
        },
      },
      null,
      2,
    ) + '\n',
  ),
)
await mkdir(dest, { recursive: true })
const bytes = zipSync(
  files,
  process.env.SOURCE_DATE_EPOCH ? { mtime: Number(process.env.SOURCE_DATE_EPOCH) * 1000 } : {},
)
await writeFile(join(dest, prefix + '.zip'), bytes)
console.log(createHash('sha256').update(bytes).digest('hex') + '  ' + prefix + '.zip')
