import type { FakeDisposable } from './disposable.ts'
import type { Uri } from './uri.ts'
import { FakeWebview } from './webview.ts'

type FakePanelOption = Readonly<{
  localResourceRoots?: readonly Readonly<Uri>[]
}>

class FakePanel {
  public iconPath: Readonly<Uri> | undefined = undefined

  public readonly option: FakePanelOption

  public title: string

  public readonly webview = new FakeWebview()

  readonly #disposeListenerSet = new Set<() => void>()

  #revealCount = 0

  public constructor(title: string, option: FakePanelOption) {
    this.title = title
    this.option = option
  }

  public get revealCount(): number {
    return this.#revealCount
  }

  public dispose(): void {
    for (const listener of this.#disposeListenerSet) {
      listener()
    }
  }

  public onDidDispose(listener: () => void): FakeDisposable {
    this.#disposeListenerSet.add(listener)
    return {
      dispose: (): void => {
        this.#disposeListenerSet.delete(listener)
      },
    }
  }

  public reveal(): void {
    this.#revealCount += 1
  }
}

export { FakePanel }
export type { FakePanelOption }
