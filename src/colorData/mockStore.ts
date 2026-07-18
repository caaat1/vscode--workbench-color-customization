import * as vscode from 'vscode'

const SAMPLE_FILE_SEGMENTS = ['media', 'colorCustomizations.sample.json']
const JSON_INDENT = 2

export async function loadMockColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  const sampleUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...SAMPLE_FILE_SEGMENTS
  )
  const bytes = await vscode.workspace.fs.readFile(sampleUri)
  return JSON.parse(Buffer.from(bytes).toString('utf8'))
}

export async function saveMockColorData(
  context: vscode.ExtensionContext,
  data: unknown
): Promise<void> {
  const sampleUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...SAMPLE_FILE_SEGMENTS
  )
  const json = JSON.stringify(data, undefined, JSON_INDENT)
  await vscode.workspace.fs.writeFile(
    sampleUri,
    Buffer.from(`${json}\n`, 'utf8')
  )
}
