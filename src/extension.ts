import { commands, window } from 'vscode'

import { ColorBranchesPanel } from './colorBranchesPanel.ts'
import type { ExtensionHost } from './extension/host.ts'
import { message } from './message.ts'

const commandPrefix = 'workbench-color-customization'

export function activate(host: ExtensionHost): undefined {
  const panel = new ColorBranchesPanel(host)
  host.subscriptions.push(
    commands.registerCommand(`${commandPrefix}.helloWorld`, async () => {
      await window.showInformationMessage(message.information.greeting)
    })
  )
  host.subscriptions.push(
    commands.registerCommand(
      `${commandPrefix}.editWorkbenchColorCustomizations`,
      async () => {
        await panel.open()
      }
    )
  )
}
