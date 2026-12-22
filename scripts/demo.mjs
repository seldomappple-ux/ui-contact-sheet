import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = path.join(root, 'output')
mkdirSync(output, { recursive: true })
const target = path.join(output, 'demo')
const config = (file) => JSON.parse(readFileSync(path.join(target, file), 'utf8'))
export function run(script, ...args) {
  const env = { ...process.env }
  delete env.PROBE
  delete env.ONLY
  execFileSync(process.execPath, [path.join(root, 'scripts', script + '.mjs'), target, ...args], {
    env,
    stdio: 'inherit',
  })
}
export function demo() {
  // Rebuild only the sample inputs, keeping user captures outside this folder.
  const source = path.join(root, 'examples/demo')
  for (const file of ['sites.json', 'review.json', 'poster.html'])
    cpSync(path.join(source, file), path.join(target, file))
  run('capture')
  run('build')
  const manifest = config('manifest.json')
  assert.equal(manifest.sites.length, config('sites.json').length)
  for (const site of manifest.sites) {
    assert.deepEqual(
      site.images.map((i) => i.label),
      ['Cookie', '首页', '菜单', '二级菜单', '特色'],
    )
    assert.ok(site.images.find((i) => i.key === 'main').h > 1688)
  }
  run('share')
  console.log(path.join(target, 'share.html'))
  return target
}
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) demo()
