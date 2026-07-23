import * as vscode from 'vscode'

import { editWorkbenchColorCustomizations } from './colorBranchesPanel.js'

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

  const editColorCustomizations = vscode.commands.registerCommand(
    'workbench-color-customization.editWorkbenchColorCustomizations',
    async (): Promise<void> => {
      await editWorkbenchColorCustomizations(context)
    }
  )
  context.subscriptions.push(editColorCustomizations)
}

export function deactivate(): void {}
