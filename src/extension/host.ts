import type { Disposable, Uri } from 'vscode'

export type ExtensionHost = Readonly<{
  extension: Readonly<{ packageJSON: unknown }>
  extensionUri: Readonly<Uri>
  subscriptions: Readonly<{
    push: (disposable: Readonly<Disposable>) => number
  }>
}>
