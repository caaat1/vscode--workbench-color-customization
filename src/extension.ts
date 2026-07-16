import * as vscode from 'vscode'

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
}

export function deactivate(): void {}
