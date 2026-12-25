import { mkdir } from 'node:fs/promises'

import { createVSIX } from '@vscode/vsce'

import packageJson from '../../../package.json' with { type: 'json' }

await mkdir('vsix', { recursive: true })
await createVSIX({
  dependencies: false,
  packagePath: `vsix/${packageJson.version}.vsix`,
  useYarn: false,
})
