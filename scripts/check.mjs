import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { chromium } from 'playwright-core'
const root = path.resolve(process.argv[2])
const { sites } = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')))
const shots = sites.flatMap((s) => s.images)
for (const f of shots) {
  let m = await sharp(path.join(root, f.file + '.webp')).metadata()
  assert.deepEqual([m.width, m.height], [f.w, f.h])
  assert.ok(fs.existsSync(path.join(root, f.file + '-sm.webp')))
}
const b = await chromium.launch(
  process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
)
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, offline: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => errors.push(r.url()))
  const standalone = process.argv[3]
  await p.goto(pathToFileURL(standalone || path.join(root, 'index.html')).href)
  p.setDefaultTimeout(6000)
  const press = (sel) => p.locator(sel).first().click()
  const clickMode = (k) => press('[data-mode=' + k + ']')
  assert.equal(await p.locator('.viewport').count(), sites.length)
  await p.waitForTimeout(850)
  const scrollable = p.locator('.viewport')
  const indices = await scrollable.evaluateAll((v) =>
    v.flatMap((el, i) => (el.scrollHeight > el.clientHeight + 50 ? [i] : [])),
  )
  if (indices.length > 1) {
    const [i, j] = indices
    await scrollable.nth(i).evaluate((e) => (e.scrollTop = (e.scrollHeight - e.clientHeight) * 0.4))
    await p.waitForFunction((j) => document.querySelectorAll('.viewport')[j].scrollTop > 0, j)
    const fraction = await scrollable.nth(j).evaluate((e) => e.scrollTop / (e.scrollHeight - e.clientHeight))
    assert.ok(Math.abs(fraction - 0.4) < 0.02)
    await press('#sync')
    await scrollable.nth(i).evaluate((e) => (e.scrollTop = 0))
    await p.waitForTimeout(200)
    assert.ok(await scrollable.nth(j).evaluate((e) => e.scrollTop > 0))
  }
  await press('.viewport')
  await p.waitForFunction(() => document.querySelector('#big').naturalWidth > 0)
  await press('#actual')
  await p.keyboard.press('Escape')
  await clickMode('canvas')
  await p.waitForTimeout(200)
  const before = await p.locator('#world').boundingBox()
  await press('#plus')
  await p.waitForTimeout(450)
  assert.ok((await p.locator('#world').boundingBox()).width > before.width)
  await p.mouse.move(360, 360)
  await p.mouse.down()
  await p.mouse.move(255, 280, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(200)
  assert.ok((await p.locator('#world').boundingBox()).x < before.x)
  await clickMode('report')
  assert.equal(await p.locator('tbody tr').count(), sites.length)
  await press('td button')
  await p.keyboard.press('Escape')
  await clickMode('compare')
  if (sites.length > 1) {
    await press('#openList')
    await press('#list input')
    await press('#apply')
    assert.equal(await p.locator('.viewport').count(), sites.length - 1)
    await press('#openList')
    await press('#groups button')
    await press('#apply')
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(300)
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await press('#drawer')
  const category = p.locator('#cats button:enabled:not(.on)').first()
  if (await category.count()) {
    const label = await category.evaluate((el) => el.firstChild.textContent)
    await category.click()
    assert.equal(await p.locator('#currentCat').textContent(), label)
    assert.ok(await p.locator('.viewport').count())
    assert.ok(await p.evaluate(() => !document.body.classList.contains('showNav')))
  }
  if (standalone) {
    const verified = await p.evaluate(async () => {
      let n = 0
      for (const f of data.sites.flatMap((s) => s.images)) {
        for (const ext of ['.webp', '-sm.webp']) {
          const im = new Image()
          im.src = embedded(f.file + ext)
          await im.decode()
          if (!im.naturalWidth || (ext === '.webp' && (im.naturalWidth !== f.w || im.naturalHeight !== f.h)))
            throw Error(f.file)
          n++
        }
      }
      return [n, performance.getEntriesByType('resource').filter((r) => /^(https?|file):/.test(r.name)).length]
    })
    assert.deepEqual(verified, [2 * shots.length, 0])
    console.log('Verified embedded assets:', verified[0])
  }
  assert.deepEqual(errors, [])
  console.log('OK', sites.length, 'sites', shots.length, 'images / offline interactions')
} finally {
  await b.close()
}
