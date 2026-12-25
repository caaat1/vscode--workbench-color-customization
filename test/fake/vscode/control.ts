import path from 'node:path'
import { Uri as HostUri } from 'vscode'

import type { ExtensionHost } from '../../../src/extension/host.ts'

import type { FakePanel } from './panel.ts'
import { type FakeSetting, writeSettingId } from './setting.ts'
import { FakeState } from './state.ts'
import { Uri } from './uri.ts'

type FakeWorkspacePath = Readonly<{
  dirty?: string
  file?: string
  folder?: string
}>

const hostPath = '/extension'

function createHost(packageJson: unknown = {}): ExtensionHost {
  return {
    extension: { packageJSON: packageJson },
    extensionUri: HostUri.file(hostPath),
    subscriptions: { push: () => 0 },
  }
}

function listFolder(folderPath: string): readonly string[] {
  return FakeState.current.fileMap
    .keys()
    .filter((each) => path.posix.dirname(each) === folderPath)
    .map((each) => path.posix.basename(each))
    .toArray()
}

function readFile(filePath: string): string | undefined {
  return FakeState.current.fileMap.get(filePath)
}

function writeFile(filePath: string, text: string): undefined {
  FakeState.current.fileMap.set(filePath, text)
}

function setSetting(setting: FakeSetting): undefined {
  FakeState.current.settingMap.set(writeSettingId(setting), setting.value)
}

function setWorkspace({ dirty, file, folder }: FakeWorkspacePath): undefined {
  FakeState.current.workspace = {
    ...(dirty !== undefined && { dirty: Uri.file(dirty) }),
    ...(file !== undefined && { file: Uri.file(file) }),
    ...(folder !== undefined && { folder: Uri.file(folder) }),
  }
}

async function runCommand(id: string): Promise<undefined> {
  const run = FakeState.current.commandMap.get(id)
  if (run === undefined) {
    throw new Error(`No command ${id}`)
  }
  await run()
}

export const fake = {
  get commandList(): readonly string[] {
    return FakeState.current.commandMap.keys().toArray()
  },
  createHost,
  get errorList(): readonly string[] {
    return FakeState.current.errorList
  },
  hostPath,
  get informationList(): readonly string[] {
    return FakeState.current.informationList
  },
  listFolder,
  get panelList(): readonly FakePanel[] {
    return FakeState.current.panelList
  },
  readFile,
  reset: (): undefined => {
    FakeState.reset()
  },
  runCommand,
  setSetting,
  setWorkspace,
  writeFile,
}
