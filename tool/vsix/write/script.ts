import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createVSIX } from '@vscode/vsce'

import packageJson from '../../../package.json' with { type: 'json' }

const root = fileURLToPath(new URL('../../../', import.meta.url))
const folder = path.join(root, 'vsix')

await mkdir(folder, { recursive: true })
await createVSIX({
  cwd: root,
  packagePath: path.join(folder, `${packageJson.version}.vsix`),
  useYarn: false,
})
