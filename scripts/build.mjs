import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './catalog.mjs'
import { artifacts } from './artifacts.mjs'

const dir = join(root, 'dist')
mkdirSync(dir, { recursive: true })
for (const [name, data] of Object.entries(artifacts(process.argv[2]))) {
  writeFileSync(join(dir, name), data)
  console.log(name, data.length, 'bytes')
}
