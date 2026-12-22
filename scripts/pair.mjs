import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
const [dir, spec] = process.argv.slice(2)
const { sites } = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')))
const { title, rows, columns, file } = JSON.parse(fs.readFileSync(spec))
const w = 432,
  gap = 26,
  stride = 1050,
  width = columns.length * (w + gap) + gap,
  height = rows.length * stride + 120
const layers = []
function label(text, left, top, size, color = '#192139') {
  const safe = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  layers.push({
    left,
    top,
    input: Buffer.from(
      `<svg width="${width - left}" height="${size + 17}"><text x="0" y="${size}" font-size="${size}" font-family="Microsoft YaHei,Arial,sans-serif" font-weight="bold" fill="${color}">${safe}</text></svg>`,
    ),
  })
}
label(title, gap, 21, 37)
columns.forEach((t, i) => label('0' + (i + 1) + '    ' + t, gap + i * (w + gap), 88, 23, '#576481'))
for (let [r, [id, name, keys]] of rows.entries()) {
  const s = sites.find((s) => s.id === id),
    top = 145 + stride * r
  label(name, gap, top, 29, r ? '#18213a' : '#414ad9')
  for (let [i, k] of keys.entries()) {
    const shot = s.images.find((im) => im.key === k)
    let input = await sharp(path.join(dir, shot.file + '.webp'))
      .resize(w, 935, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer()
    layers.push({ left: gap + i * (w + gap), top: top + 54, input })
  }
}
await sharp({ create: { width, height, channels: 3, background: '#eef1f7' } })
  .composite(layers)
  .jpeg({ quality: 94 })
  .toFile(path.join(dir, file))
