import { Uri, workspace } from 'vscode'

import type { ExtensionHost } from '../../extension/host.ts'

type MockHost = Pick<ExtensionHost, 'extensionUri'>

const jsonIndent = 2

function readMockUri({ extensionUri }: MockHost): Uri {
  return Uri.joinPath(extensionUri, 'color', 'customizations', 'mock.json')
}

async function loadMockColorData(host: MockHost): Promise<unknown> {
  const byte = await workspace.fs.readFile(readMockUri(host))
  return JSON.parse(Buffer.from(byte).toString('utf8'))
}

async function saveMockColorData(
  host: MockHost,
  data: unknown
): Promise<undefined> {
  const json = JSON.stringify(data, undefined, jsonIndent)
  await workspace.fs.writeFile(
    readMockUri(host),
    Buffer.from(`${json}\n`, 'utf8')
  )
}

export { loadMockColorData, saveMockColorData }
