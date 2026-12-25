import { FileSystemError, type Uri, workspace } from 'vscode'

import { readErrorText } from '../../error/text/read.ts'

const missingCode = 'FileNotFound'

export async function readFileIfPresent(
  uri: Readonly<Uri>
): Promise<Uint8Array | undefined> {
  try {
    return await workspace.fs.readFile(uri)
  } catch (error) {
    if (error instanceof FileSystemError && error.code === missingCode) {
      return undefined
    }
    throw new Error(readErrorText(error), { cause: error })
  }
}
