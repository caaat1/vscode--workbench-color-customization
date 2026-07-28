import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type * as vscode from 'vscode'

import {
  loadColorRegistry,
  loadColorRegistryMeta,
} from '../../../src/colorData/registry.ts'
import { getOutputChannelLines, Uri } from '../../fakes/vscode.ts'

async function makeContext(): Promise<vscode.ExtensionContext> {
  const root = await mkdtemp(join(tmpdir(), 'wcc-registry-'))
  await mkdir(join(root, 'color', 'registry'), { recursive: true })
  return {
    extensionUri: Uri.file(root),
    subscriptions: [],
  } as unknown as vscode.ExtensionContext
}

async function writeRegistry(
  context: vscode.ExtensionContext,
  content: unknown
): Promise<void> {
  const path = join(
    (context.extensionUri as unknown as { fsPath: string }).fsPath,
    'color',
    'registry.json'
  )
  await writeFile(path, JSON.stringify(content))
}

async function writeMeta(
  context: vscode.ExtensionContext,
  content: unknown
): Promise<void> {
  const path = join(
    (context.extensionUri as unknown as { fsPath: string }).fsPath,
    'color',
    'registry',
    'meta.json'
  )
  await writeFile(
    path,
    typeof content === 'string' ? content : JSON.stringify(content)
  )
}

// A plain string, not e.g. an array — typeof [] === 'object' too, so an
// array would silently skip loadColorRegistry's real "non-object top
// level" guard and fall through to the malformed-branch path instead
// (still {} either way, but not exercising what this test's name claims).
const NON_OBJECT_TOP_LEVEL = 'not an object at all'

await test('loadColorRegistry', async (t): Promise<void> => {
  await t.test('loads a well-formed registry as-is', async () => {
    const context = await makeContext()
    await writeRegistry(context, {
      '(base)': [{ name: 'foreground', description: 'The foreground.' }],
    })
    const registry = await loadColorRegistry(context)
    assert.deepEqual(registry, {
      '(base)': [{ name: 'foreground', description: 'The foreground.' }],
    })
  })

  await t.test('a non-object top level yields an empty registry', async () => {
    const context = await makeContext()
    await writeRegistry(context, NON_OBJECT_TOP_LEVEL)
    assert.deepEqual(await loadColorRegistry(context), {})
  })

  await t.test('drops a branch whose value is not an array', async () => {
    const context = await makeContext()
    await writeRegistry(context, {
      '(base)': [{ name: 'foreground' }],
      broken: 'not an array',
    })
    const registry = await loadColorRegistry(context)
    assert.deepEqual(registry, { '(base)': [{ name: 'foreground' }] })
    assert.ok(!('broken' in registry))
  })

  await t.test(
    'drops a branch whose array contains a non-leaf entry',
    async () => {
      const context = await makeContext()
      await writeRegistry(context, {
        '(base)': [{ name: 'foreground' }],
        broken: [{ name: 'ok' }, { noName: true }],
      })
      const registry = await loadColorRegistry(context)
      assert.ok(!('broken' in registry))
    }
  )

  await t.test(
    'logs the dropped branch names to the diagnostics channel',
    async () => {
      const context = await makeContext()
      await writeRegistry(context, {
        '(base)': [{ name: 'foreground' }],
        brokenOne: 'not an array',
        brokenTwo: [{ noName: true }],
      })
      const before = getOutputChannelLines(
        'workbench-color-customization'
      ).length
      await loadColorRegistry(context)
      const lines = getOutputChannelLines('workbench-color-customization')
      assert.equal(lines.length, before + 1)
      const logged = lines[lines.length - 1] ?? ''
      assert.match(logged, /dropped 2 malformed branch\(es\)/)
      assert.match(logged, /brokenOne/)
      assert.match(logged, /brokenTwo/)
    }
  )

  await t.test('logs nothing when every branch is well-formed', async () => {
    const context = await makeContext()
    await writeRegistry(context, { '(base)': [{ name: 'foreground' }] })
    const before = getOutputChannelLines('workbench-color-customization').length
    await loadColorRegistry(context)
    assert.equal(
      getOutputChannelLines('workbench-color-customization').length,
      before
    )
  })
})

await test('loadColorRegistryMeta', async (t): Promise<void> => {
  await t.test('returns the parsed meta when well-formed', async () => {
    const context = await makeContext()
    await writeMeta(context, { lastVerified: '2026-07-01' })
    assert.deepEqual(await loadColorRegistryMeta(context), {
      lastVerified: '2026-07-01',
    })
  })

  await t.test('returns {} when the file does not exist', async () => {
    const context = await makeContext()
    assert.deepEqual(await loadColorRegistryMeta(context), {})
  })

  await t.test('returns {} for malformed JSON', async () => {
    const context = await makeContext()
    await writeMeta(context, '{ not valid json')
    assert.deepEqual(await loadColorRegistryMeta(context), {})
  })

  await t.test('returns {} when lastVerified is the wrong type', async () => {
    const context = await makeContext()
    await writeMeta(context, { lastVerified: 12345 })
    assert.deepEqual(await loadColorRegistryMeta(context), {})
  })
})
