import { readdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
const out = process.argv[2] || 'dist'
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'))
const text = [
  'PaperCrane | Third-party notices\nThis file contains the notices of all production dependencies, including unbundled packages.\nFor dual licenses PaperCrane chooses MIT (JSZip) and Apache-2.0 (DOMPurify).',
]
for (const [folder, meta] of Object.entries(lock.packages)) {
  if (!folder || meta.dev) continue
  const pkg = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
  const files = (await readdir(folder))
    .filter((n) => /^(license|licence|copying|notice)(-MIT)?(\.|$)/i.test(n))
    .sort()
  const contents = await Promise.all(files.map((name) => readFile(join(folder, name), 'utf8')))
  if (pkg.name === 'isarray' && !contents.length)
    contents.push((await readFile(join(folder, 'README.md'), 'utf8')).split('## License')[1])
  if (!contents.length || contents.some((t) => !t?.trim()))
    throw Error('Missing license text for ' + pkg.name)
  text.push([pkg.name + '@' + pkg.version + ' (' + meta.license + ')', ...contents].join('\n\n'))
}
text.push(await readFile('public/graphics/LICENSES.txt', 'utf8'))
text.push(
  'Article images and illustrations are individually licensed. See editorial/CREDITS.txt and open/CREDITS.txt in this build.',
)
await writeFile(join(out, 'THIRD_PARTY_NOTICES.txt'), text.join('\n\n' + '='.repeat(78) + '\n\n'))
for (const name of ['NOTICE', 'LICENSE']) await copyFile(name, join(out, name + '.txt'))
