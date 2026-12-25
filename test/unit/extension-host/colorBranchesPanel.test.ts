import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type * as vscode from 'vscode'

import { palettePath } from '@fibber/hwb-workbench/palette'
import { registryMeta } from '@fibber/hwb-workbench/registry'

import { editWorkbenchColorCustomizations } from '../../../src/colorBranchesPanel.ts'
import { message } from '../../../src/message.ts'
import { escapeHtml } from '../../../src/webviewRender/page.ts'
import {
  env,
  getCreateWebviewPanelCallCount,
  getErrorMessages,
  getInformationMessages,
  getLastWebviewPanel,
  resetVscodeFake,
  seedConfig,
  Uri,
  workspace,
} from '../../fakes/vscode.ts'

const MOCK_FIXTURE = {
  foreground: '#e0e0e0ff',
  'statusBar.background': '#123456ff',
}

// renderColorEditor runs unconditionally on every command invocation
// (create or reveal alike) — two invocations means two html assignments.
const HTML_SET_COUNT_AFTER_TWO_OPENS = 2
// Disposing the first panel then reopening must create a genuinely
// second one — this is the call count after that sequence, not a count
// of anything else.
const CREATE_WEBVIEW_PANEL_CALL_COUNT_AFTER_DISPOSE_AND_REOPEN = 2
// Matches store/clipboard.ts's own JSON_INDENT — exportColorDataToClipboard
// always pretty-prints with this indent width.
const JSON_INDENT = 2

interface MakeContextOptions {
  seedMock?: boolean
  packageJSON?: Record<string, unknown>
}

async function makeContext(
  options: MakeContextOptions = {}
): Promise<vscode.ExtensionContext> {
  const {
    seedMock = true,
    packageJSON = {
      name: 'workbench-color-customization',
      version: '0.0.1',
      description: 'Test description',
    },
  } = options
  const root = await mkdtemp(join(tmpdir(), 'wcc-panel-'))
  await mkdir(join(root, 'color', 'customizations'), { recursive: true })
  if (seedMock) {
    await writeFile(
      join(root, 'color', 'customizations', 'mock.json'),
      JSON.stringify(MOCK_FIXTURE)
    )
  }
  return {
    extensionUri: Uri.file(root),
    subscriptions: [],
    extension: { packageJSON },
  } as unknown as vscode.ExtensionContext
}

function contextRoot(context: vscode.ExtensionContext): string {
  return (context.extensionUri as unknown as { fsPath: string }).fsPath
}

async function readMockData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  const path = join(
    contextRoot(context),
    'color',
    'customizations',
    'mock.json'
  )
  return JSON.parse(await readFile(path, 'utf8'))
}

await test('colorBranchesPanel', async (t): Promise<void> => {
  // colorBranchesPanel.ts's own module-level `colorBranchesPanel` variable
  // (its "is a panel already open" state) isn't part of the vscode fake —
  // resetVscodeFake() alone can't clear it, and node --test only isolates
  // *files*, not sub-tests within one (see CLAUDE.md's Testing section) —
  // so left alone it would leak into the next sub-test exactly like a real
  // still-open panel would. Disposing whatever the fake's own
  // getLastWebviewPanel() currently is, before it gets cleared below,
  // fires the real onDidDispose callback colorBranchesPanel.ts registers
  // — the same mechanism a user closing the tab would trigger — which is
  // what actually clears that module-level variable back to `undefined`.
  t.afterEach((): void => {
    getLastWebviewPanel()?.dispose()
    resetVscodeFake()
  })

  await t.test('load failure shows an error and creates no panel', async () => {
    const context = await makeContext({ seedMock: false })
    await editWorkbenchColorCustomizations(context)
    assert.equal(getCreateWebviewPanelCallCount(), 0)
    const errors = getErrorMessages()
    assert.equal(errors.length, 1)
    assert.match(errors[0] ?? '', /^Failed to load color branches: /)
  })

  await t.test(
    'first open creates a panel with the right title/icon and renders once',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      assert.equal(getCreateWebviewPanelCallCount(), 1)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      assert.equal(panel.title, 'workbench.colorCustomizations (mock)')
      const iconPath = panel.iconPath as { fsPath: string }
      assert.ok(
        iconPath.fsPath.endsWith(join('public', 'image', 'logo', 'hueRing.svg'))
      )
      assert.equal(panel.webview.getListenerCount(), 1)
      assert.equal(panel.webview.getHtmlSetCount(), 1)
    }
  )

  await t.test(
    'reopening without disposing reveals the same panel instead of creating a new one',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      await editWorkbenchColorCustomizations(context)
      assert.equal(getCreateWebviewPanelCallCount(), 1)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      assert.equal(panel.getRevealCallCount(), 1)
      // A regression guard, not just an implicit fact: if reveal ever also
      // registered its own onDidReceiveMessage listener (rather than only
      // the create branch, as today), this would catch it — a single
      // "last listener wins" fake could never tell one registration apart
      // from two, since both look identical afterward.
      assert.equal(panel.webview.getListenerCount(), 1)
      // renderColorEditor runs unconditionally on every call, create or
      // reveal alike — distinct from handleWebviewMessage's own
      // deliberate no-re-render rule for leafEdited/leafRemoved below.
      assert.equal(
        panel.webview.getHtmlSetCount(),
        HTML_SET_COUNT_AFTER_TWO_OPENS
      )
    }
  )

  await t.test(
    'disposing then reopening creates a genuinely new panel',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const firstPanel = getLastWebviewPanel()
      assert.ok(firstPanel !== undefined)
      firstPanel.dispose()
      await editWorkbenchColorCustomizations(context)
      assert.equal(
        getCreateWebviewPanelCallCount(),
        CREATE_WEBVIEW_PANEL_CALL_COUNT_AFTER_DISPOSE_AND_REOPEN
      )
      assert.notEqual(getLastWebviewPanel(), firstPanel)
    }
  )

  await t.test('a garbage message is a no-op', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    const htmlSetCountBefore = panel.webview.getHtmlSetCount()
    await panel.webview.receiveMessage({ command: 'bogus' })
    assert.equal(getInformationMessages().length, 0)
    assert.equal(getErrorMessages().length, 0)
    assert.equal(panel.webview.getHtmlSetCount(), htmlSetCountBefore)
  })

  await t.test('a message on a disposed panel is a no-op', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    panel.dispose()
    await panel.webview.receiveMessage({
      command: 'leafEdited',
      fullKey: 'statusBar.background',
      hex: 'aabbccdd',
    })
    assert.equal(getInformationMessages().length, 0)
    assert.equal(getErrorMessages().length, 0)
    assert.deepEqual(await readMockData(context), MOCK_FIXTURE)
  })

  await t.test(
    'leafEdited: a valid hex persists without a re-render',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      const htmlSetCountBefore = panel.webview.getHtmlSetCount()
      await panel.webview.receiveMessage({
        command: 'leafEdited',
        fullKey: 'statusBar.background',
        hex: 'aabbccdd',
      })
      assert.deepEqual(await readMockData(context), {
        ...MOCK_FIXTURE,
        'statusBar.background': '#aabbccdd',
      })
      assert.equal(getErrorMessages().length, 0)
      assert.equal(panel.webview.getHtmlSetCount(), htmlSetCountBefore)
    }
  )

  await t.test(
    'leafEdited: adds a new key for a registry-known but previously-unset leaf',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      await panel.webview.receiveMessage({
        command: 'leafEdited',
        fullKey: 'statusBar.foreground',
        hex: '00000011',
      })
      assert.deepEqual(await readMockData(context), {
        ...MOCK_FIXTURE,
        'statusBar.foreground': '#00000011',
      })
    }
  )

  await t.test(
    'leafEdited: the default sentinel is stored bare, case-insensitively',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      await panel.webview.receiveMessage({
        command: 'leafEdited',
        fullKey: 'statusBar.background',
        hex: 'DEFAULT',
      })
      assert.deepEqual(await readMockData(context), {
        ...MOCK_FIXTURE,
        'statusBar.background': 'default',
      })
    }
  )

  await t.test('leafEdited: an invalid hex is silently ignored', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({
      command: 'leafEdited',
      fullKey: 'statusBar.background',
      hex: 'not-a-color',
    })
    assert.deepEqual(await readMockData(context), MOCK_FIXTURE)
    assert.equal(getInformationMessages().length, 0)
    assert.equal(getErrorMessages().length, 0)
  })

  await t.test('leafEdited: a save failure shows an error', async () => {
    const context = await makeContext()
    seedConfig('workbench-color-customization', 'dataSource', 'live')
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({
      command: 'leafEdited',
      fullKey: 'statusBar.background',
      hex: 'aabbccdd',
    })
    assert.deepEqual(getErrorMessages(), [
      'Failed to save color: No workspace settings file to save colors into.',
    ])
  })

  await t.test('two quick edits are both saved', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await Promise.all([
      panel.webview.receiveMessage({
        command: 'leafEdited',
        fullKey: 'statusBar.background',
        hex: 'aabbccdd',
      }),
      panel.webview.receiveMessage({
        command: 'leafEdited',
        fullKey: 'statusBar.foreground',
        hex: '00000011',
      }),
    ])
    assert.deepEqual(await readMockData(context), {
      ...MOCK_FIXTURE,
      'statusBar.background': '#aabbccdd',
      'statusBar.foreground': '#00000011',
    })
  })

  await t.test('a TypeScript palette opens the page read-only', async () => {
    const context = await makeContext()
    const folderDir = await mkdtemp(join(tmpdir(), 'wcc-palette-'))
    await mkdir(join(folderDir, '.vscode', 'settings'), { recursive: true })
    await writeFile(join(folderDir, ...palettePath.split('/')), '')
    workspace.workspaceFolders = [{ uri: Uri.file(folderDir) }]
    await editWorkbenchColorCustomizations(context)
    assert.match(
      getLastWebviewPanel()?.webview.html ?? '',
      /data-read-only="false"/
    )

    seedConfig('workbench-color-customization', 'dataSource', 'live')
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    assert.match(panel.webview.html, /data-read-only="true"/)
    assert.ok(
      panel.webview.html.includes(
        escapeHtml(message.warning.paletteReadOnly(palettePath))
      )
    )
    await panel.webview.receiveMessage({
      command: 'leafEdited',
      fullKey: 'statusBar.background',
      hex: 'aabbccdd',
    })
    assert.deepEqual(getErrorMessages(), [
      `Failed to save color: ${message.error.paletteSource(palettePath)}`,
    ])
  })

  await t.test('leafRemoved: removes the key', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({
      command: 'leafRemoved',
      fullKey: 'statusBar.background',
    })
    const { 'statusBar.background': _removed, ...rest } = MOCK_FIXTURE
    assert.deepEqual(await readMockData(context), rest)
    assert.equal(getErrorMessages().length, 0)
  })

  await t.test('leafRemoved: a save failure shows an error', async () => {
    const context = await makeContext()
    seedConfig('workbench-color-customization', 'dataSource', 'live')
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({
      command: 'leafRemoved',
      fullKey: 'statusBar.background',
    })
    assert.deepEqual(getErrorMessages(), [
      'Failed to remove color: No workspace settings file to save colors into.',
    ])
  })

  await t.test(
    'aboutRequested: says when the registry was last verified',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      await panel.webview.receiveMessage({ command: 'aboutRequested' })
      assert.deepEqual(getInformationMessages(), [
        `workbench-color-customization v0.0.1 — Test description\nColor registry last verified: ${registryMeta.lastVerified}`,
      ])
    }
  )

  await t.test(
    'aboutRequested: falls back to defaults for an empty packageJSON',
    async () => {
      const context = await makeContext({ packageJSON: {} })
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      await panel.webview.receiveMessage({ command: 'aboutRequested' })
      assert.deepEqual(getInformationMessages(), [
        `workbench-color-customization v?\nColor registry last verified: ${registryMeta.lastVerified}`,
      ])
    }
  )

  await t.test(
    'exportRequested: copies the current source to the clipboard',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      await panel.webview.receiveMessage({ command: 'exportRequested' })
      assert.equal(
        await env.clipboard.readText(),
        JSON.stringify(MOCK_FIXTURE, undefined, JSON_INDENT)
      )
      assert.deepEqual(getInformationMessages(), [
        'Copied workbench.colorCustomizations to the clipboard.',
      ])
    }
  )

  await t.test(
    'importRequested: valid clipboard JSON saves and re-renders',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      const htmlSetCountBefore = panel.webview.getHtmlSetCount()
      const imported = { 'statusBar.background': '#abcdef12' }
      await env.clipboard.writeText(JSON.stringify(imported))
      await panel.webview.receiveMessage({ command: 'importRequested' })
      assert.deepEqual(await readMockData(context), imported)
      assert.equal(panel.webview.getHtmlSetCount(), htmlSetCountBefore + 1)
      assert.deepEqual(getInformationMessages(), [
        'Imported workbench.colorCustomizations from the clipboard.',
      ])
    }
  )

  await t.test(
    'importRequested: invalid JSON on the clipboard shows an error and does not save',
    async () => {
      const context = await makeContext()
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      const htmlSetCountBefore = panel.webview.getHtmlSetCount()
      await env.clipboard.writeText('not json')
      await panel.webview.receiveMessage({ command: 'importRequested' })
      const errors = getErrorMessages()
      assert.equal(errors.length, 1)
      assert.match(
        errors[0] ?? '',
        /^Failed to import from clipboard: Clipboard content is not valid JSON: /
      )
      assert.deepEqual(await readMockData(context), MOCK_FIXTURE)
      assert.equal(panel.webview.getHtmlSetCount(), htmlSetCountBefore)
    }
  )

  await t.test(
    'importRequested: a save failure shows an error and does not re-render',
    async () => {
      const context = await makeContext()
      seedConfig('workbench-color-customization', 'dataSource', 'live')
      await editWorkbenchColorCustomizations(context)
      const panel = getLastWebviewPanel()
      assert.ok(panel !== undefined)
      const htmlSetCountBefore = panel.webview.getHtmlSetCount()
      await env.clipboard.writeText(
        JSON.stringify({ 'statusBar.background': '#abcdef12' })
      )
      await panel.webview.receiveMessage({ command: 'importRequested' })
      assert.deepEqual(getErrorMessages(), [
        'Failed to import from clipboard: No workspace settings file to save colors into.',
      ])
      assert.equal(panel.webview.getHtmlSetCount(), htmlSetCountBefore)
    }
  )

  await t.test('settingsRequested shows the stub message', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({ command: 'settingsRequested' })
    assert.deepEqual(getInformationMessages(), [
      "Settings isn't implemented yet.",
    ])
  })

  await t.test('helpRequested shows the stub message', async () => {
    const context = await makeContext()
    await editWorkbenchColorCustomizations(context)
    const panel = getLastWebviewPanel()
    assert.ok(panel !== undefined)
    await panel.webview.receiveMessage({ command: 'helpRequested' })
    assert.deepEqual(getInformationMessages(), ["Help isn't implemented yet."])
  })
})
