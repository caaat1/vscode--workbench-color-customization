import type { FakePanel } from './panel.ts'
import type { FakeSettingValue } from './setting.ts'
import type { Uri } from './uri.ts'

type FakeWorkspace = Readonly<{
  dirty?: Readonly<Uri>
  file?: Readonly<Uri>
  folder?: Readonly<Uri>
}>

class FakeState {
  static #current: FakeState | undefined

  public clipboard = ''

  public readonly commandMap = new Map<string, () => unknown>()

  public readonly errorList: string[] = []

  public readonly fileMap = new Map<string, string>()

  public readonly folderSet = new Set<string>()

  public readonly informationList: string[] = []

  public readonly panelList: FakePanel[] = []

  public readonly settingMap = new Map<string, FakeSettingValue>()

  public workspace: FakeWorkspace = {}

  public static get current(): FakeState {
    FakeState.#current ??= new FakeState()
    return FakeState.#current
  }

  public static reset(): undefined {
    FakeState.#current = new FakeState()
  }
}

export { FakeState }
export type { FakeWorkspace }
