import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
let [dir, filter = 'first', width = '130', cols = '6'] = process.argv.slice(2)
let files = []
width = +width
cols = +cols
for (let s of JSON.parse(fs.readFileSync(path.join(dir, 'sites.json'), 'utf8').replace(/^\uFEFF/, ''))) {
  let root = path.join(dir, 'images', s.id)
  if (!fs.existsSync(root)) continue
  for (let f of fs.readdirSync(root))
    if (f.endsWith('-sm.webp') && new RegExp('^(' + filter + ')$').test(f.slice(0, -8)))
      files.push([s.id + '/' + f.slice(0, -8), path.join(root, f)])
}
let h = Math.round(width * 2.17),
  layers = []
for (let [i, [id, file]] of files.entries()) {
  let left = width * (i % cols),
    top = (h + 20) * Math.floor(i / cols)
  let img = sharp(file),
    meta = await img.metadata()
  layers.push(
    {
      left,
      top,
      input: Buffer.from(
        `<svg width="${width}" height="20"><text x="4" y="15" font-size="12" fill="white">${id}</text></svg>`,
      ),
    },
    {
      left,
      top: top + 20,
      input: await img
        .extract({
          top: 0,
          left: 0,
          width: meta.width,
          height: Math.min(meta.height, Math.round(meta.width * 2.164)),
        })
        .resize(width, h, { fit: 'contain' })
        .png()
        .toBuffer(),
    },
  )
}
if (files.length)
  await sharp({
    create: {
      width: cols * width,
      height: Math.ceil(files.length / cols) * (h + 20),
      channels: 3,
      background: '#273044',
    },
  })
    .composite(layers)
    .jpeg({ quality: 91 })
    .toFile(path.join(dir, 'contact.jpg'))
