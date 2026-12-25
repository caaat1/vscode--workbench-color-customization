import { FakePanel, type FakePanelOption } from './panel.ts'
import { FakeState } from './state.ts'

type FakePanelArgument = readonly [
  viewType: string,
  title: string,
  column: number,
  option: FakePanelOption,
]

function createWebviewPanel(
  ...[, title, , option]: FakePanelArgument
): FakePanel {
  const panel = new FakePanel(title, option)
  FakeState.current.panelList.push(panel)
  return panel
}

async function showErrorMessage(text: string): Promise<undefined> {
  await Promise.resolve()
  FakeState.current.errorList.push(text)
}

async function showInformationMessage(text: string): Promise<undefined> {
  await Promise.resolve()
  FakeState.current.informationList.push(text)
}

export { createWebviewPanel, showErrorMessage, showInformationMessage }
