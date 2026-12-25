import { window } from 'vscode'

import { writeAbout } from './about/write.ts'
import { readColorBranchesContent } from './colorBranchesPanel/content/read.ts'
import { ColorBranchesSource } from './colorBranchesPanel/source.ts'
import { ColorBranchesView } from './colorBranchesPanel/view.ts'
import { getDataSourceMode } from './colorData/settings.ts'
import { readErrorText } from './error/text/read.ts'
import type { ExtensionHost } from './extension/host.ts'
import { message as shownText } from './message.ts'
import { type WebviewMessage, isWebviewMessage } from './webviewMessage.ts'

type PanelTask = () => Promise<undefined>

type RequestMessage = Exclude<WebviewMessage, Readonly<{ fullKey: string }>>

type PanelHost = Pick<ExtensionHost, 'extension' | 'extensionUri'>

async function runTask(
  task: PanelTask,
  writeFailure: (reason: string) => string
): Promise<undefined> {
  try {
    await task()
  } catch (error) {
    await window.showErrorMessage(writeFailure(readErrorText(error)))
  }
}

async function showFeatureMissing(feature: string): Promise<undefined> {
  await window.showInformationMessage(
    shownText.information.featureMissing(feature)
  )
}

export class ColorBranchesPanel {
  readonly #host: PanelHost

  readonly #source: ColorBranchesSource

  readonly #view: ColorBranchesView

  public constructor(host: PanelHost) {
    this.#host = host
    this.#source = new ColorBranchesSource(host)
    this.#view = new ColorBranchesView(host, async (message) => {
      await this.#receive(message)
    })
  }

  public async open(): Promise<undefined> {
    await runTask(async () => {
      await this.#source.load()
      this.#view.show(shownText.panel.title(getDataSourceMode()))
      this.#render()
    }, shownText.error.loadFailed)
  }

  async #answer(command: RequestMessage['command']): Promise<undefined> {
    switch (command) {
      case 'aboutRequested': {
        await this.#showAbout()
        return
      }
      case 'exportRequested': {
        await this.#exportToClipboard()
        return
      }
      case 'helpRequested': {
        await showFeatureMissing(shownText.information.feature.help)
        return
      }
      case 'importRequested': {
        await runTask(async () => {
          await this.#importFromClipboard()
        }, shownText.error.importFailed)
        return
      }
      case 'settingsRequested': {
        await showFeatureMissing(shownText.information.feature.settings)
      }
    }
  }

  async #exportToClipboard(): Promise<undefined> {
    await this.#source.exportToClipboard()
    await window.showInformationMessage(shownText.information.exported)
  }

  async #importFromClipboard(): Promise<undefined> {
    await this.#source.importFromClipboard()
    this.#render()
    await window.showInformationMessage(shownText.information.imported)
  }

  async #receive(message: unknown): Promise<undefined> {
    if (this.#view.isOpen && isWebviewMessage(message)) {
      if (message.command === 'leafEdited') {
        await runTask(async () => {
          await this.#source.edit(message.fullKey, message.hex)
        }, shownText.error.saveFailed)
      } else if (message.command === 'leafRemoved') {
        await runTask(async () => {
          await this.#source.remove(message.fullKey)
        }, shownText.error.removeFailed)
      } else {
        await this.#answer(message.command)
      }
    }
  }

  #render(): undefined {
    this.#view.render(
      readColorBranchesContent(this.#source.value, this.#source.palette)
    )
  }

  async #showAbout(): Promise<undefined> {
    await window.showInformationMessage(
      writeAbout(this.#host.extension.packageJSON)
    )
  }
}
