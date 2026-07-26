import * as vscode from 'vscode'

const MOCK_FILE_SEGMENTS = ['media', 'colorCustomizations.mock.json']
const JSON_INDENT = 2

export async function loadMockColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  const mockUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...MOCK_FILE_SEGMENTS
  )
  const bytes = await vscode.workspace.fs.readFile(mockUri)
  return JSON.parse(Buffer.from(bytes).toString('utf8'))
}

export async function saveMockColorData(
  context: vscode.ExtensionContext,
  data: unknown
): Promise<void> {
  const mockUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...MOCK_FILE_SEGMENTS
  )
  const json = JSON.stringify(data, undefined, JSON_INDENT)
  await vscode.workspace.fs.writeFile(mockUri, Buffer.from(`${json}\n`, 'utf8'))
}
