import { Uri, ViewColumn, type WebviewPanel, window } from 'vscode'

import type { ExtensionHost } from '../extension/host.ts'
import { renderColorEditorHtml } from '../webviewRender/colorEditor.ts'

import type { ColorBranchesContent } from './content.ts'

type ViewHost = Pick<ExtensionHost, 'extensionUri'>

const logoPath = ['public', 'image', 'logo', 'hueRing.svg']

const styleNameList = [
  'branch.css',
  'cover.css',
  'leaf.css',
  'page.css',
  'scroll.css',
  'services.css',
  'services/menu.css',
  'veil.css',
]

export class ColorBranchesView {
  readonly #host: ViewHost

  #panel: WebviewPanel | undefined

  readonly #receive: (message: unknown) => Promise<undefined>

  public constructor(
    host: ViewHost,
    receive: (message: unknown) => Promise<undefined>
  ) {
    this.#host = host
    this.#receive = receive
  }

  public get isOpen(): boolean {
    return this.#panel !== undefined
  }

  public render(content: ColorBranchesContent): undefined {
    if (this.#panel === undefined) {
      return
    }
    const { webview } = this.#panel
    webview.html = renderColorEditorHtml({
      ...content,
      cspSource: webview.cspSource,
      logoSource: this.#readSource(webview, logoPath),
      scriptSource: this.#readSource(webview, ['out', 'page', 'script.js']),
      styleSource: styleNameList.map((name) =>
        this.#readSource(webview, ['public', 'style', name])
      ),
    })
  }

  public show(title: string): undefined {
    if (this.#panel === undefined) {
      this.#panel = this.#create(title)
    } else {
      this.#panel.title = title
      this.#panel.reveal(ViewColumn.One)
    }
  }

  #create(title: string): WebviewPanel {
    const { extensionUri } = this.#host
    const panel = window.createWebviewPanel(
      'colorBranches',
      title,
      ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [
          Uri.joinPath(extensionUri, 'out', 'page'),
          Uri.joinPath(extensionUri, 'public'),
        ],
      }
    )
    panel.iconPath = Uri.joinPath(extensionUri, ...logoPath)
    panel.onDidDispose(() => {
      this.#panel = undefined
    })
    panel.webview.onDidReceiveMessage(this.#receive)
    return panel
  }

  #readSource(
    webview: Readonly<Pick<WebviewPanel['webview'], 'asWebviewUri'>>,
    path: readonly string[]
  ): string {
    return webview
      .asWebviewUri(Uri.joinPath(this.#host.extensionUri, ...path))
      .toString()
  }
}
