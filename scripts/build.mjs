import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
const dir = path.resolve(process.argv[2]),
  tool = fileURLToPath(new URL('../', import.meta.url))
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
const sites = JSON.parse(read(path.join(dir, 'sites.json')))
const config = fs.existsSync(path.join(dir, 'review.json'))
  ? JSON.parse(read(path.join(dir, 'review.json')))
  : {}
const data = { title: config.title || '移动端设计评审', tips: config.tips || {}, sites: [] }
for (const s of sites) {
  if (!/^[a-z0-9_-]+$/i.test(s.id)) throw Error('Invalid id')
  const root = path.join(dir, 'images', s.id),
    prefs = config[s.id] || {}
  const item = {
    id: s.id,
    name: s.name,
    group: s.group || '参考',
    note: prefs.note || '',
    advice: prefs.advice || '',
    images: [],
  }
  const keys = new Set([
    'first',
    ...(s.tasks || [['main']]).map((t) => t[0]),
    ...Object.keys(prefs.extra || {}),
  ])
  for (const key of keys) {
    if (!/^[a-z0-9_-]+$/i.test(key) || prefs.skip?.includes(key)) continue
    const dest = path.join(root, key)
    if (
      fs.existsSync(dest + '-error.json') ||
      !fs.existsSync(dest + '.json') ||
      !fs.existsSync(dest + '.webp')
    ) {
      console.warn('缺少', s.id, key)
      continue
    }
    const info = JSON.parse(read(dest + '.json'))
    if (
      fs.existsSync(dest + '-info.json') &&
      /Just a moment|Client Challenge|Access denied|Attention Required|Page not found/i.test(
        JSON.parse(read(dest + '-info.json')).title,
      )
    ) {
      console.warn('访问受限', s.id, key)
      continue
    }
    const tag = prefs.extra?.[key] || info.label
    item.images.push({
      ...info,
      key,
      label: tag,
      file: 'images/' + s.id + '/' + key,
      note: prefs.notes?.[key] || '',
    })
  }
  const main = item.images.find((i) => i.key === 'main') || item.images[0]
  if (!main) continue
  for (let [key, label, start, end, note] of prefs.clips || []) {
    if (!/^[a-z0-9_-]+$/i.test(key)) throw Error('Invalid crop')
    const top = Math.round((start * main.w) / 390),
      bottom = Math.min(main.h, Math.round((end * main.w) / 390))
    const file = 'images/' + s.id + '/' + key
    await sharp(path.join(dir, main.file + '.webp'))
      .extract({ left: 0, top, width: main.w, height: bottom - top })
      .webp({ quality: 91 })
      .toFile(path.join(dir, file + '.webp'))
    await sharp(path.join(dir, file + '.webp'))
      .resize(220)
      .webp()
      .toFile(path.join(dir, file + '-sm.webp'))
    item.images.push({ ...main, key, label, file, h: bottom - top, note, clipped: false, crop: true })
  }
  data.sites.push(item)
}
if (!data.sites.length) throw Error('No captures')
const json = JSON.stringify(data, null, 2)
fs.writeFileSync(path.join(dir, 'manifest.json'), json)
const viewer = read(path.join(tool, 'viewer/index.html'))
const lib = read(path.join(tool, 'node_modules/@panzoom/panzoom/dist/panzoom.min.js'))
const license = read(path.join(tool, 'node_modules/@panzoom/panzoom/MIT-License.txt'))
fs.writeFileSync(
  path.join(dir, 'index.html'),
  viewer
    .replace('/*LIB*/', () => lib + '\n/*' + license + '*/')
    .replace('/*DATA*/', () => json.replaceAll('<', '\\u003c')),
)
const cols = Math.min(6, data.sites.length),
  rows = Math.ceil(data.sites.length / cols)
let layers = [],
  width = cols * 354 + 40,
  height = rows * 792 + 132
function text(x, y, t, size, color = '#182134', weight = 600) {
  const safe = t.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  layers.push({
    left: x,
    top: y,
    input: Buffer.from(
      `<svg width="${width - x}" height="${size + 14}"><text x="0" y="${size}" font-family="Microsoft YaHei,Arial,sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${safe}</text></svg>`,
    ),
  })
}
text(34, 22, data.title, 35)
text(
  36,
  75,
  '390 × 844   /   ' + data.sites.length + ' 个站点    ·    原页首屏与案例页预览',
  19,
  '#556078',
  400,
)
for (let [i, s] of data.sites.entries()) {
  let f = s.images.find((t) => t.key === 'main') || s.images[0],
    x = 34 + (i % cols) * 354,
    y = 130 + Math.floor(i / cols) * 792
  text(x, y, String(i + 1).padStart(2, '0') + '   ' + s.name, 19, i ? '#172138' : '#414fe0')
  let input = await sharp(path.join(dir, f.file + '.webp'))
    .resize(326, 706, { fit: 'cover', position: 'top' })
    .png()
    .toBuffer()
  layers.push({ left: x, top: y + 37, input })
  text(x, y + 748, s.group + '   /   ' + f.label, 16, '#566179', 400)
}
await sharp({ create: { width, height, channels: 3, background: '#eff1f6' } })
  .composite(layers)
  .jpeg({ quality: 92 })
  .toFile(path.join(dir, 'overview.jpg'))
console.log(
  data.sites.length,
  'sites',
  data.sites.reduce((n, s) => n + s.images.length, 0),
  'images',
)
