import type { FakeDisposable } from './disposable.ts'
import { FakeState } from './state.ts'

export function registerCommand(
  id: string,
  run: () => unknown
): FakeDisposable {
  const {
    current: { commandMap },
  } = FakeState
  commandMap.set(id, run)
  return {
    dispose: (): void => {
      commandMap.delete(id)
    },
  }
}
