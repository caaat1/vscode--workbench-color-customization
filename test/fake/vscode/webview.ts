import type { FakeDisposable } from './disposable.ts'
import type { Uri } from './uri.ts'

type FakeMessageListener = (message: unknown) => unknown

function returnUri(uri: Readonly<Uri>): Readonly<Uri> {
  return uri
}

export class FakeWebview {
  public readonly asWebviewUri = returnUri

  public readonly cspSource = 'fake-csp-source'

  #html = ''

  readonly #listenerSet = new Set<FakeMessageListener>()

  #renderCount = 0

  public get listenerCount(): number {
    return this.#listenerSet.size
  }

  public get renderCount(): number {
    return this.#renderCount
  }

  public get html(): string {
    return this.#html
  }

  public set html(html: string) {
    this.#html = html
    this.#renderCount += 1
  }

  public onDidReceiveMessage(listener: FakeMessageListener): FakeDisposable {
    this.#listenerSet.add(listener)
    return {
      dispose: (): void => {
        this.#listenerSet.delete(listener)
      },
    }
  }

  public async receive(message: unknown): Promise<undefined> {
    await Promise.all(
      [...this.#listenerSet].map(async (listener) => {
        await listener(message)
      })
    )
  }
}
