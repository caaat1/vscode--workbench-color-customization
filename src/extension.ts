import * as vscode from 'vscode'

import { showColorBranches } from './colorBranchesPanel.js'

export function activate(context: vscode.ExtensionContext): void {
  const helloWorld = vscode.commands.registerCommand(
    'workbench-color-customization.helloWorld',
    (): void => {
      vscode.window.showInformationMessage(
        'Hello from workbench-color-customization!'
      )
    }
  )
  context.subscriptions.push(helloWorld)

  const showBranches = vscode.commands.registerCommand(
    'workbench-color-customization.showColorBranches',
    async (): Promise<void> => {
      await showColorBranches(context)
    }
  )
  context.subscriptions.push(showBranches)
}

export function deactivate(): void {}
