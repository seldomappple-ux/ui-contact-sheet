import path from 'node:path'
import { demo, run } from './demo.mjs'
const target = demo()
run('check')
run('check', path.join(target, 'share.html'))
