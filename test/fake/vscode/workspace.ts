import { fileSystem } from './fileSystem.ts'
import { type FakeSettingValue, writeSettingId } from './setting.ts'
import { FakeState, type FakeWorkspace } from './state.ts'
import type { Uri } from './uri.ts'

type FakeInspection = Readonly<{
  globalValue: FakeSettingValue
  workspaceFolderValue: FakeSettingValue
  workspaceValue: FakeSettingValue
}>

type FakeConfig = Readonly<{
  get: (key: string) => FakeSettingValue
  inspect: (key: string) => FakeInspection
}>

type FakeDocument = Readonly<{ isDirty: boolean; uri: Readonly<Uri> }>

type FakeFolder = Readonly<{ uri: Readonly<Uri> }>

function inspectSetting(section: string, key: string): FakeInspection {
  const {
    current: { settingMap },
  } = FakeState
  const id = { key, section }
  return {
    globalValue: settingMap.get(writeSettingId(id)),
    workspaceFolderValue: settingMap.get(
      writeSettingId({ ...id, target: 'workspaceFolder' })
    ),
    workspaceValue: settingMap.get(
      writeSettingId({ ...id, target: 'workspace' })
    ),
  }
}

function getConfig(section: string): FakeConfig {
  return {
    get: (key): FakeSettingValue => {
      const value = inspectSetting(section, key)
      return (
        value.workspaceFolderValue ?? value.workspaceValue ?? value.globalValue
      )
    },
    inspect: (key) => inspectSetting(section, key),
  }
}

function readWorkspace(): FakeWorkspace {
  return FakeState.current.workspace
}

export const workspace = {
  fs: fileSystem,
  getConfiguration: getConfig,
  get textDocuments(): readonly FakeDocument[] {
    const { dirty: uri } = readWorkspace()
    if (uri === undefined) {
      return []
    }
    return [{ isDirty: true, uri }]
  },
  get workspaceFile(): Readonly<Uri> | undefined {
    return FakeState.current.workspace.file
  },
  get workspaceFolders(): readonly FakeFolder[] | undefined {
    const { folder: uri } = readWorkspace()
    if (uri === undefined) {
      return undefined
    }
    return [{ uri }]
  },
}
