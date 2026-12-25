import path from 'node:path'

import { FileSystemError } from './fileSystem/error.ts'
import { fileType } from './fileType.ts'
import { FakeState } from './state.ts'
import type { Uri } from './uri.ts'

type FakeCopyOption = Readonly<Partial<Record<'overwrite', boolean>>>

type FakeUri = Readonly<Uri>

function throwMissing(uri: FakeUri): never {
  throw new FileSystemError(`Not found: ${uri.toString()}`, 'FileNotFound')
}

function addFolder(folderPath: string): undefined {
  FakeState.current.folderSet.add(folderPath)
  const parentPath = path.posix.dirname(folderPath)
  if (parentPath !== folderPath) {
    addFolder(parentPath)
  }
}

async function copy(
  source: FakeUri,
  target: FakeUri,
  { overwrite = false }: FakeCopyOption = {}
): Promise<undefined> {
  await Promise.resolve()
  const {
    current: { fileMap },
  } = FakeState
  const text = fileMap.get(source.path) ?? throwMissing(source)
  if (!overwrite && fileMap.has(target.path)) {
    throw new FileSystemError(`Exists: ${target.toString()}`, 'FileExists')
  }
  addFolder(path.posix.dirname(target.path))
  fileMap.set(target.path, text)
}

async function createDirectory(uri: FakeUri): Promise<undefined> {
  await Promise.resolve()
  addFolder(uri.path)
}

async function deleteFile(uri: FakeUri): Promise<undefined> {
  await Promise.resolve()
  if (!FakeState.current.fileMap.delete(uri.path)) {
    throwMissing(uri)
  }
}

async function readDirectory(
  uri: FakeUri
): Promise<(readonly [string, number])[]> {
  await Promise.resolve()
  const {
    current: { fileMap, folderSet },
  } = FakeState
  if (!folderSet.has(uri.path)) {
    throwMissing(uri)
  }
  return [
    ...folderSet.values().map((each) => [each, fileType.Directory] as const),
    ...fileMap.keys().map((each) => [each, fileType.File] as const),
  ]
    .filter(
      ([each]) => each !== uri.path && path.posix.dirname(each) === uri.path
    )
    .map(([each, type]) => [path.posix.basename(each), type])
}

async function readFile(uri: FakeUri): Promise<Uint8Array> {
  await Promise.resolve()
  const text = FakeState.current.fileMap.get(uri.path) ?? throwMissing(uri)
  return Buffer.from(text, 'utf8')
}

async function writeFile(
  uri: FakeUri,
  byte: Readonly<ArrayLike<number>>
): Promise<undefined> {
  await Promise.resolve()
  addFolder(path.posix.dirname(uri.path))
  FakeState.current.fileMap.set(uri.path, Buffer.from(byte).toString('utf8'))
}

export const fileSystem = {
  copy,
  createDirectory,
  delete: deleteFile,
  readDirectory,
  readFile,
  writeFile,
}
