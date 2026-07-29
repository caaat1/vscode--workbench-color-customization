// A minimal in-memory fake of the *specific* vscode API surface this
// project actually calls — Uri.joinPath/Uri.file, workspace.fs.{readFile,
// writeFile,readDirectory,delete,createDirectory}, workspace.
// getConfiguration().{get,inspect,update}, workspace.workspaceFile/
// workspaceFolders, env.clipboard.{readText,writeText},
// window.createOutputChannel, plus the FileType/ConfigurationTarget enums.
// Good enough for two purposes: letting any source file that correctly
// imports the real `vscode` module (idiomatic — vscode.workspace.fs
// handles virtual/remote filesystems that node:fs can't) resolve and run
// at all under `node --test`, and giving the extension-host logic tests
// (colorData/settings.ts, registry.ts, store/*.ts) real, inspectable
// behavior to assert against. Registered via test/fakes/register.mjs,
// which intercepts the bare 'vscode' specifier and redirects here — no
// changes to src/ itself.
//
// workspace.fs is backed by real node:fs/promises calls against each
// Uri's own fsPath, not a hand-rolled virtual filesystem — simpler, and
// higher-fidelity for directory-listing/deletion semantics than
// reimplementing them by hand. Point a test's fake ExtensionContext at a
// real temp directory (node:os.tmpdir()) and this fake's file operations
// are then genuinely real, scoped to that directory.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export class Uri {
  readonly fsPath: string
  readonly scheme = 'file'

  private constructor(fsPath: string) {
    this.fsPath = fsPath
  }

  static file(fsPath: string): Uri {
    return new Uri(fsPath)
  }

  static joinPath(base: Uri, ...pathSegments: string[]): Uri {
    if (pathSegments.length === 1 && pathSegments[0] === '..') {
      return new Uri(dirname(base.fsPath))
    }
    return new Uri(join(base.fsPath, ...pathSegments))
  }

  toString(): string {
    return `file://${this.fsPath}`
  }
}

export const FileType = {
  Unknown: 0,
  File: 1,
  Directory: 2,
  SymbolicLink: 64,
} as const

export const ConfigurationTarget = {
  Global: 1,
  Workspace: 2,
  WorkspaceFolder: 3,
} as const

// Seeded/inspected directly by tests via configStore below — keyed
// "section.key" (matching how getConfiguration(section).get(key) is
// always called together in this project). Each entry tracks all three
// scopes real vscode does, since getColorCustomizationsScope() (settings.ts)
// distinguishes them via inspect() and store/live.ts's saveLiveColorData()
// writes at ConfigurationTarget.Workspace specifically.
interface ConfigEntry {
  globalValue?: unknown
  workspaceValue?: unknown
  workspaceFolderValue?: unknown
}
const configStore = new Map<string, ConfigEntry>()

function configKey(section: string, key: string): string {
  return `${section}.${key}`
}

function targetField(
  target: number | undefined
): 'globalValue' | 'workspaceValue' | 'workspaceFolderValue' {
  if (target === ConfigurationTarget.Workspace) {
    return 'workspaceValue'
  }
  if (target === ConfigurationTarget.WorkspaceFolder) {
    return 'workspaceFolderValue'
  }
  return 'globalValue'
}

export const workspace = {
  fs: {
    async readFile(uri: Uri): Promise<Uint8Array> {
      const buffer = await readFile(uri.fsPath)
      return new Uint8Array(buffer)
    },
    async writeFile(uri: Uri, content: Uint8Array): Promise<void> {
      await mkdir(dirname(uri.fsPath), { recursive: true })
      await writeFile(uri.fsPath, content)
    },
    async readDirectory(uri: Uri): Promise<[string, number][]> {
      const entries = await readdir(uri.fsPath, { withFileTypes: true })
      return entries.map((entry): [string, number] => [
        entry.name,
        entry.isDirectory() ? FileType.Directory : FileType.File,
      ])
    },
    async delete(uri: Uri): Promise<void> {
      await rm(uri.fsPath, { force: true })
    },
    async createDirectory(uri: Uri): Promise<void> {
      await mkdir(uri.fsPath, { recursive: true })
    },
  },
  workspaceFile: undefined as Uri | undefined,
  workspaceFolders: undefined as { uri: Uri }[] | undefined,
  getConfiguration(section: string): {
    get: (key: string) => unknown
    inspect: (key: string) =>
      | {
          globalValue: unknown
          workspaceValue: unknown
          workspaceFolderValue: unknown
        }
      | undefined
    update: (key: string, value: unknown, target?: number) => Promise<void>
  } {
    return {
      get: (key: string): unknown => {
        const entry = configStore.get(configKey(section, key))
        return (
          entry?.workspaceFolderValue ??
          entry?.workspaceValue ??
          entry?.globalValue
        )
      },
      inspect: (key: string) => {
        const entry = configStore.get(configKey(section, key))
        if (entry === undefined) {
          return undefined
        }
        return {
          globalValue: entry.globalValue,
          workspaceValue: entry.workspaceValue,
          workspaceFolderValue: entry.workspaceFolderValue,
        }
      },
      // async, with no internal await, deliberately — matching the real
      // vscode.WorkspaceConfiguration.update()'s own Promise-returning
      // signature (a Thenable in its real ambient type) is the whole point
      // of this method existing, even though the fake's own state mutation
      // is synchronous.
      // eslint-disable-next-line @typescript-eslint/require-await
      update: async (
        key: string,
        value: unknown,
        target?: number
      ): Promise<void> => {
        const k = configKey(section, key)
        const entry = configStore.get(k) ?? {}
        entry[targetField(target)] = value
        configStore.set(k, entry)
      },
    }
  },
}

let clipboardText = ''

export const env = {
  clipboard: {
    // eslint-disable-next-line @typescript-eslint/require-await
    async readText(): Promise<string> {
      return clipboardText
    },
    // eslint-disable-next-line @typescript-eslint/require-await
    async writeText(text: string): Promise<void> {
      clipboardText = text
    },
  },
}

const outputChannels = new Map<string, string[]>()

export const window = {
  createOutputChannel(name: string): {
    appendLine: (text: string) => void
    dispose: () => void
  } {
    outputChannels.set(name, [])
    return {
      appendLine: (text: string): void => {
        outputChannels.get(name)?.push(text)
      },
      dispose: (): void => {
        outputChannels.delete(name)
      },
    }
  },
}

// --- Test-only controls, not part of the real vscode API ---

/** Directly seeds/overrides a config value at the given scope (Global by default). */
export function seedConfig(
  section: string,
  key: string,
  value: unknown,
  target?: number
): void {
  const k = configKey(section, key)
  const entry = configStore.get(k) ?? {}
  entry[targetField(target)] = value
  configStore.set(k, entry)
}

/** Every line ever appended to the named output channel, in order. */
export function getOutputChannelLines(name: string): string[] {
  return outputChannels.get(name) ?? []
}

/** Clears all fake state — call between tests that share a process. */
export function resetVscodeFake(): void {
  configStore.clear()
  outputChannels.clear()
  workspace.workspaceFile = undefined
  workspace.workspaceFolders = undefined
  clipboardText = ''
}
