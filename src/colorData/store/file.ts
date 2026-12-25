import * as vscode from 'vscode'

const FILE_NOT_FOUND = 'FileNotFound'

export async function readFileIfPresent(
  uri: vscode.Uri
): Promise<Uint8Array | undefined> {
  try {
    return await vscode.workspace.fs.readFile(uri)
  } catch (error) {
    if (
      error instanceof vscode.FileSystemError &&
      error.code === FILE_NOT_FOUND
    ) {
      return undefined
    }
    throw error
  }
}
