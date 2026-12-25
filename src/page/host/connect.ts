import type { WebviewMessage } from '../../webviewMessage.ts'

declare const acquireVsCodeApi: () => Readonly<{
  postMessage: (message: WebviewMessage) => undefined
}>

export function connectPageHost(): ReturnType<typeof acquireVsCodeApi> {
  return acquireVsCodeApi()
}
