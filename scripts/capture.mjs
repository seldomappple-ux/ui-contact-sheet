import { chromium, devices } from 'playwright-core'
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [folder, ...ids] = process.argv.slice(2)
const base = path.resolve(folder),
  sites = JSON.parse(fs.readFileSync(path.join(base, 'sites.json'), 'utf8').replace(/^\uFEFF/, ''))
const browser = await chromium.launch(
  process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
)
const queue = sites.filter((s) => !ids.length || ids.includes(s.id))
async function visit(s) {
  if (!/^[a-z0-9_-]+$/i.test(s.id) || s.tasks?.some((t) => !/^[a-z0-9_-]+$/i.test(t[0])))
    throw Error('Invalid id')
  const dir = path.join(base, 'images', s.id)
  fs.mkdirSync(dir, { recursive: true })
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: s.locale || 'en-US',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5500)
  const wait = (ms) => page.waitForTimeout(ms)
  const [localPath, suffix = ''] = s.url.match(/^([^?#]*)(.*)$/).slice(1)
  const url = /^https?:/.test(s.url) ? s.url : pathToFileURL(path.resolve(base, localPath)).href + suffix
  const save = (name, obj) => fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(obj, null, 1))
  const inspect = async (key) =>
    save(
      key + '-info',
      await page.evaluate(() => {
        let clean = (e) =>
          (e.innerText || e.getAttribute('aria-label') || e.title || '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 50)
        return {
          title: document.title,
          url: location.href,
          height: document.documentElement.scrollHeight,
          text: document.body.innerText.slice(0, 900),
          buttons: [
            ...document.querySelectorAll(
              'button,a,[role=button],input,summary,[class*=menu i],[aria-label],svg',
            ),
          ]
            .map((e) => {
              let { x, y, width: w, height: h } = e.getBoundingClientRect()
              return w > 4 && h > 4 && x < 390 && y < 844 && x + w > 0 && y + h > 0
                ? [
                    Math.round(x + w / 2),
                    Math.round(y + h / 2),
                    clean(e),
                    e.tagName + ' ' + String(e.getAttribute('class') || '').slice(0, 48),
                  ]
                : null
            })
            .filter(Boolean)
            .slice(0, 90),
          links: [
            ...new Map(
              [...document.links]
                .filter((e) => /^https?:|^file:/.test(e.href))
                .map((e) => [e.href.slice(0, 250), clean(e)]),
            ).entries(),
          ].slice(0, 170),
        }
      }),
    )
  async function shot(key, label, full = false) {
    if (!/^[a-z0-9_-]+$/i.test(key)) throw Error('Invalid key')
    if (/Just a moment|Client Challenge|Access denied|Attention Required/i.test(await page.title()))
      throw Error('Access check: ' + (await page.title()))
    let height = await page.evaluate(() =>
      Math.max(innerHeight, document.documentElement.scrollHeight, document.body.scrollHeight),
    )
    const max = s.maxHeight || 14400
    const opts = { type: 'jpeg', quality: 95, timeout: 18000 }
    let image
    if (full && height > 7900) {
      // Keep every compositor request below Chromium's large-texture boundary.
      const end = Math.min(height, max),
        tiles = []
      for (let y = 0; y < end; y += 3600) {
        const input = await page.screenshot({
          ...opts,
          fullPage: true,
          clip: { x: 0, y, width: 390, height: Math.min(3600, end - y) },
        })
        tiles.push({ input, left: 0, top: y * 2 })
      }
      image = await sharp({ create: { width: 780, height: end * 2, channels: 3, background: 'white' } })
        .composite(tiles)
        .jpeg({ quality: 95 })
        .toBuffer()
    } else
      image = await page.screenshot({
        ...opts,
        ...(full ? { clip: { x: 0, y: 0, width: 390, height: Math.min(height, max) }, fullPage: true } : {}),
      })
    const dest = path.join(dir, key)
    let { width: w, height: h } = await sharp(image)
      .resize({ width: 780, height: 16200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90 })
      .toFile(dest + '.webp')
    fs.rmSync(dest + '-error.json', { force: true })
    await sharp(dest + '.webp')
      .resize(220)
      .webp({ quality: 79 })
      .toFile(dest + '-sm.webp')
    save(key, {
      key,
      label,
      w,
      h,
      clipped: full && height > max,
      url: s.url.startsWith('http') ? page.url() : s.url.split('#')[0] + new URL(page.url()).hash,
      date: new Date().toISOString(),
    })
  }
  const go = async (target) => {
    await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 26000 }).catch((e) => {
      if (!e.message.includes('Timeout')) throw e
    })
    await wait(s.delay || 3200)
    if (s.frameStyle && !s.url.startsWith('http')) await page.addStyleTag({ content: s.frameStyle })
    await page.evaluate(() => window.scrollTo(0, 0))
  }
  try {
    await go(url)
    fs.rmSync(path.join(dir, 'error.json'), { force: true })
    if (!process.env.ONLY || !fs.existsSync(path.join(dir, 'first.json'))) {
      await shot('first', '首访')
      await inspect('first')
    }
    console.log(s.id, await page.title(), await page.evaluate(() => document.documentElement.scrollHeight))
    if (!process.env.PROBE) await explore()
  } catch (e) {
    console.log(s.id, e.message.slice(0, 180))
    save('error', { error: e.message.slice(0, 200) })
  } finally {
    await context.close()
  }
  async function explore() {
    const act = async (step) => {
      if (typeof step === 'number') await wait(step)
      else if (Array.isArray(step)) await page.touchscreen.tap(...step)
      else if (step.capture) {
        await shot(step.capture, step.label || '弹窗')
        await inspect(step.capture)
      } else if (typeof step === 'object') {
        const scope = step.frame ? page.frameLocator(step.frame) : page
        const el = scope.locator(step.selector).first()
        const action = step.click ? el.click({ timeout: 6000 }) : el.tap({ timeout: 6000 })
        await action.catch((e) => {
          if (!step.optional) throw e
        })
      } else if (step === 'home') await go(url)
      else if (/^https?:/.test(step)) await go(step)
      else if (step.startsWith('scroll:')) await page.evaluate((y) => window.scrollTo(0, y), +step.slice(7))
      else await page.locator(step).first().tap({ timeout: 3100 })
      await wait(620)
    }
    const prepare = async () => {
      for (const step of s.dismiss || [])
        try {
          await act(step)
        } catch {}
    }
    const long = async (key, label, inner) => {
      if (inner) {
        const style = await page.addStyleTag({ content: inner })
        try {
          await wait(400)
          await shot(key, label, true)
        } finally {
          await style.evaluate((e) => e.remove())
        }
        return
      }
      const scroll = (y) => page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y)
      for (let y = 610; y < (s.maxHeight || 14400) + 610; y += 610) {
        await scroll(y)
        await wait(230)
        if (y + 844 >= (await page.evaluate(() => document.documentElement.scrollHeight))) break
      }
      await wait(650)
      await scroll(0)
      await wait(s.settle || 1300)
      for (const step of s.afterScroll || [])
        try {
          await act(step)
        } catch {}
      await shot(key, label, true)
    }
    await prepare()
    const tasks = s.tasks || [['main', s.type || '首页', [], true]]
    for (const [key, label, steps = [], full = false] of tasks) {
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(key)) continue
      try {
        for (const step of steps) await act(step)
        if (full) await long(key, label, s.expand)
        else await shot(key, label)
        await inspect(key)
        console.log(s.id, key, await page.title())
      } catch (e) {
        console.log(s.id, key, e.message.slice(0, 100))
        save(key + '-error', { error: e.message.slice(0, 350) })
      }
    }
  }
}
try {
  await Promise.all(
    Array.from({ length: +process.env.JOBS || 4 }, async () => {
      while (queue.length) await visit(queue.shift())
    }),
  )
} finally {
  await browser.close()
}
