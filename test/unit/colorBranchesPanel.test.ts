import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { env } from 'vscode'

import { palettePath } from '@fibber/hwb-workbench/palette'
import { registryMeta } from '@fibber/hwb-workbench/registry'

import { ColorBranchesPanel } from '../../src/colorBranchesPanel.ts'
import { escapeHtml } from '../../src/html/escape.ts'
import { message } from '../../src/message.ts'
import { readRecord } from '../../src/record/read.ts'
import { fake } from '../fake/vscode/control.ts'
import type { FakePanel } from '../fake/vscode/panel.ts'

type OpenedPanel = Readonly<{ editor: ColorBranchesPanel; panel: FakePanel }>

const mockPath = `${fake.hostPath}/color/customizations/mock.json`
const mockColor = {
  foreground: '#e0e0e0ff',
  'statusBar.background': '#123456ff',
}
const edit = {
  command: 'leafEdited',
  fullKey: 'statusBar.background',
  hex: 'aabbccdd',
}
const removal = { command: 'leafRemoved', fullKey: 'statusBar.background' }

function readPanel(): FakePanel {
  const panel = fake.panelList.at(-1)
  assert.ok(panel !== undefined, 'no panel was opened')
  return panel
}

function readMock(): object | undefined {
  return readRecord(JSON.parse(fake.readFile(mockPath) ?? ''))
}

function assertErrorStart(start: string): undefined {
  const { errorList } = fake
  assert.ok(errorList.every((text) => text.startsWith(start)))
}

function setLive(): undefined {
  fake.setSetting({ key: 'dataSource', value: 'live' })
}

async function openPanel(packageJson?: unknown): Promise<OpenedPanel> {
  fake.writeFile(mockPath, JSON.stringify(mockColor))
  const editor = new ColorBranchesPanel(fake.createHost(packageJson))
  await editor.open()
  return { editor, panel: readPanel() }
}

afterEach(() => {
  fake.reset()
})

await test('a failed load shows an error and opens no panel', async () => {
  const editor = new ColorBranchesPanel(fake.createHost())
  await editor.open()
  assert.equal(fake.panelList.length, 0)
  assert.equal(fake.errorList.length, 1)
  assertErrorStart(message.error.loadFailed(''))
})

await test('the first open makes one panel and renders it once', async () => {
  const { panel } = await openPanel()
  assert.equal(fake.panelList.length, 1)
  assert.equal(panel.title, message.panel.title('mock'))
  assert.equal(
    panel.iconPath?.path,
    `${fake.hostPath}/public/image/logo/hueRing.svg`
  )
  assert.equal(panel.webview.listenerCount, 1)
  assert.equal(panel.webview.renderCount, 1)
})

await test('the page loads its script from the bundle folder', async () => {
  const { panel } = await openPanel()
  const folder = `file://${fake.hostPath}/out/page`
  assert.ok(panel.webview.html.includes(`src="${folder}/script.js"`))
  const root = panel.option.localResourceRoots ?? []
  assert.ok(root.map(String).includes(folder))
})

await test('opening again shows the same panel, rendered anew', async () => {
  const { editor, panel } = await openPanel()
  await editor.open()
  assert.equal(fake.panelList.length, 1)
  assert.equal(panel.revealCount, 1)
  assert.equal(panel.webview.listenerCount, 1)
  assert.equal(panel.webview.renderCount, 1 + 1)
})

await test('opening after closing makes a new panel', async () => {
  const { editor, panel } = await openPanel()
  panel.dispose()
  await editor.open()
  assert.equal(fake.panelList.length, 1 + 1)
  assert.notEqual(readPanel(), panel)
})

await test('an unknown message does nothing', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({ command: 'bogus' })
  assert.deepEqual(fake.informationList, [])
  assert.deepEqual(fake.errorList, [])
  assert.equal(panel.webview.renderCount, 1)
})

await test('a message to a closed panel does nothing', async () => {
  const { panel } = await openPanel()
  panel.dispose()
  await panel.webview.receive(edit)
  assert.deepEqual(fake.informationList, [])
  assert.deepEqual(fake.errorList, [])
  assert.deepEqual(readMock(), mockColor)
})

await test('an edited color is saved without rendering again', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive(edit)
  assert.deepEqual(readMock(), {
    ...mockColor,
    'statusBar.background': '#aabbccdd',
  })
  assert.deepEqual(fake.errorList, [])
  assert.equal(panel.webview.renderCount, 1)
})

await test('a color not set before is added', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({
    ...edit,
    fullKey: 'statusBar.foreground',
    hex: '00000011',
  })
  assert.deepEqual(readMock(), {
    ...mockColor,
    'statusBar.foreground': '#00000011',
  })
})

await test('default is stored bare, whatever its case', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({ ...edit, hex: 'DEFAULT' })
  assert.deepEqual(readMock(), {
    ...mockColor,
    'statusBar.background': 'default',
  })
})

await test('an invalid color is ignored in silence', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({ ...edit, hex: 'not-a-color' })
  assert.deepEqual(readMock(), mockColor)
  assert.deepEqual(fake.informationList, [])
  assert.deepEqual(fake.errorList, [])
})

await test('a failed save shows an error', async () => {
  setLive()
  const { panel } = await openPanel()
  await panel.webview.receive(edit)
  assert.deepEqual(fake.errorList, [
    message.error.saveFailed(message.error.settingsMissing),
  ])
})

await test('two quick edits are both saved', async () => {
  const { panel } = await openPanel()
  await Promise.all([
    panel.webview.receive(edit),
    panel.webview.receive({
      ...edit,
      fullKey: 'statusBar.foreground',
      hex: '00000011',
    }),
  ])
  assert.deepEqual(readMock(), {
    ...mockColor,
    'statusBar.background': '#aabbccdd',
    'statusBar.foreground': '#00000011',
  })
})

await test('a palette is ignored while the colors are mock', async () => {
  fake.writeFile(`/work/${palettePath}`, '')
  fake.setWorkspace({ folder: '/work' })
  const { panel } = await openPanel()
  assert.match(panel.webview.html, /data-read-only="false"/v)
})

await test('a palette opens the live colors read-only', async () => {
  fake.writeFile(`/work/${palettePath}`, '')
  fake.setWorkspace({ folder: '/work' })
  setLive()
  const { panel } = await openPanel()
  const warning = escapeHtml(message.warning.paletteReadOnly(palettePath))
  assert.match(panel.webview.html, /data-read-only="true"/v)
  assert.ok(panel.webview.html.includes(warning))
  await panel.webview.receive(edit)
  const reason = message.error.paletteSource(palettePath)
  assert.deepEqual(fake.errorList, [message.error.saveFailed(reason)])
})

await test('a removed color leaves the file', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive(removal)
  assert.deepEqual(readMock(), { foreground: mockColor.foreground })
  assert.deepEqual(fake.errorList, [])
})

await test('a failed removal shows an error', async () => {
  setLive()
  const { panel } = await openPanel()
  await panel.webview.receive(removal)
  assert.deepEqual(fake.errorList, [
    message.error.removeFailed(message.error.settingsMissing),
  ])
})

await test('About names the extension and the registry check', async () => {
  const { panel } = await openPanel({
    description: 'Test description',
    name: 'workbench-color-customization',
    version: '0.0.1',
  })
  await panel.webview.receive({ command: 'aboutRequested' })
  assert.deepEqual(fake.informationList, [
    'workbench-color-customization v0.0.1 — Test description\n' +
      `Color registry last verified: ${registryMeta.lastVerified}`,
  ])
})

await test('About does without a description and a version', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({ command: 'aboutRequested' })
  assert.deepEqual(fake.informationList, [
    'workbench-color-customization v?\n' +
      `Color registry last verified: ${registryMeta.lastVerified}`,
  ])
})

await test('an export copies the colors to the clipboard', async () => {
  const { panel } = await openPanel()
  await panel.webview.receive({ command: 'exportRequested' })
  assert.deepEqual(JSON.parse(await env.clipboard.readText()), mockColor)
  assert.deepEqual(fake.informationList, [message.information.exported])
})

await test('an import saves the clipboard and renders again', async () => {
  const { panel } = await openPanel()
  const imported = { 'statusBar.background': '#abcdef12' }
  await env.clipboard.writeText(JSON.stringify(imported))
  await panel.webview.receive({ command: 'importRequested' })
  assert.deepEqual(readMock(), imported)
  assert.equal(panel.webview.renderCount, 1 + 1)
  assert.deepEqual(fake.informationList, [message.information.imported])
})

await test('an import of no JSON shows an error, saves nothing', async () => {
  const { panel } = await openPanel()
  await env.clipboard.writeText('not json')
  await panel.webview.receive({ command: 'importRequested' })
  const start = message.error.importFailed(message.error.importNoJson(''))
  assert.equal(fake.errorList.length, 1)
  assertErrorStart(start)
  assert.deepEqual(readMock(), mockColor)
  assert.equal(panel.webview.renderCount, 1)
})

await test('an import that is not saved is not rendered', async () => {
  setLive()
  const { panel } = await openPanel()
  await env.clipboard.writeText('{ "statusBar.background": "#abcdef12" }')
  await panel.webview.receive({ command: 'importRequested' })
  assert.deepEqual(fake.errorList, [
    message.error.importFailed(message.error.settingsMissing),
  ])
  assert.equal(panel.webview.renderCount, 1)
})

const featureList = ['help', 'settings'] as const
await Promise.all(
  featureList.map(async (feature) => {
    await test(`${feature} says that it is still missing`, async () => {
      const { panel } = await openPanel()
      await panel.webview.receive({ command: `${feature}Requested` })
      assert.deepEqual(fake.informationList, [
        message.information.featureMissing(
          message.information.feature[feature]
        ),
      ])
    })
  })
)
