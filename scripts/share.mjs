// node scripts/share.mjs OUT [path/to/single.html]
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const dir = path.resolve(process.argv[2])
const dest = path.resolve(process.argv[3] || path.join(dir, 'share.html'))
const source = path.join(dir, 'index.html')
assert.notEqual(dest.toLowerCase(), source.toLowerCase(), 'Keep the original viewer')
let page = fs.readFileSync(source, 'utf8')
const tag = /<script id="review-data" type="application\/json">([\s\S]*?)<\/script>/
const data = JSON.parse(page.match(tag)[1])
const assets = {}
for (const site of data.sites) {
  for (const img of site.images) {
    assert.match(img.file, /^images\/[a-z0-9_-]+\/[a-z0-9_-]+$/i)
    // Do not share local file paths or create broken links to local prototypes.
    if (!/^https?:\/\//i.test(img.url)) img.url = ''
    for (const suffix of ['.webp', '-sm.webp']) {
      const key = img.file + suffix
      assets[key] = fs.readFileSync(path.join(dir, key)).toString('base64')
    }
  }
}
assert.ok(page.includes('typeof embedded'), 'Rebuild index.html before sharing')
// Decode only images needed by the selected view. Blob URLs live until the tab closes.
const bootstrap = `
const packed = ${JSON.stringify(assets)}
const decoded = new Map()
function embedded(key) {
  if (!decoded.has(key)) {
    const bytes = Uint8Array.from(atob(packed[key]), c => c.charCodeAt(0))
    decoded.set(key, URL.createObjectURL(new Blob([bytes], {type: 'image/webp'})))
    delete packed[key]
  }
  return decoded.get(key)
}`
page = page.replace(
  tag,
  () =>
    '<script id="review-data" type="application/json">' +
    JSON.stringify(data).replaceAll('<', '\\u003c') +
    '</script><script>' +
    bootstrap +
    '</script>',
)
fs.mkdirSync(path.dirname(dest), { recursive: true })
fs.writeFileSync(dest, page)
console.log(dest, Object.keys(assets).length, 'assets', fs.statSync(dest).size, 'bytes')
