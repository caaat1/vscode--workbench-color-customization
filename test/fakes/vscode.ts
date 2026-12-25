// A minimal in-memory fake of the *specific* vscode API surface this
// project actually calls — Uri.joinPath/Uri.file, workspace.fs.{readFile,
// writeFile,readDirectory,delete,createDirectory}, workspace.
// getConfiguration().{get,inspect,update}, workspace.workspaceFile/
// workspaceFolders, env.clipboard.{readText,writeText}, commands.
// registerCommand, window.{createOutputChannel,createWebviewPanel,
// showInformationMessage,showErrorMessage}, plus the FileType/
// ConfigurationTarget/ViewColumn enums. Good enough for two purposes:
// letting any source file that correctly imports the real `vscode` module
// (idiomatic — vscode.workspace.fs handles virtual/remote filesystems that
// node:fs can't) resolve and run at all under `node --test`, and giving
// the extension-host logic tests (colorData/settings.ts, registry.ts,
// store/*.ts, colorBranchesPanel.ts, extension.ts) real, inspectable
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

// Only the one value colorBranchesPanel.ts actually passes to
// createWebviewPanel/reveal — no need for the real enum's other members.
export const ViewColumn = {
  One: 1,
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

export class FileSystemError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

export const workspace = {
  fs: {
    async readFile(uri: Uri): Promise<Uint8Array> {
      try {
        return new Uint8Array(await readFile(uri.fsPath))
      } catch (error) {
        throw isMissingFile(error)
          ? new FileSystemError('FileNotFound', uri.fsPath)
          : error
      }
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
  textDocuments: [] as { isDirty: boolean; uri: Uri }[],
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

// Keyed by command id — registerCommand's whole real purpose is letting a
// disposal-tracked handler be invoked later by VS Code itself (a Command
// Palette entry, a keybinding, ...); here a test plays that "later
// invoker" role directly via getRegisteredCommand.
const registeredCommands = new Map<string, (...args: unknown[]) => unknown>()

export const commands = {
  registerCommand(
    id: string,
    handler: (...args: unknown[]) => unknown
  ): { dispose: () => void } {
    registeredCommands.set(id, handler)
    return {
      dispose: (): void => {
        registeredCommands.delete(id)
      },
    }
  },
}

const informationMessages: string[] = []
const errorMessages: string[] = []

/**
 * The fake webview panel createWebviewPanel below returns — deliberately
 * keeps `onDidReceiveMessage`'s registered listeners as a per-instance
 * array, not a single "last one wins" slot: a future regression where
 * colorBranchesPanel.ts's reveal branch *also* registers a second listener
 * (rather than only the create branch, as today) would be invisible to a
 * "last wins" fake — both look identical afterward. getListenerCount()
 * exists specifically so a test can assert there's still exactly one.
 */
interface FakeWebviewPanel {
  title: string
  iconPath: unknown
  webview: {
    html: string
    readonly cspSource: string
    asWebviewUri: (uri: Uri) => Uri
    onDidReceiveMessage: (listener: (message: unknown) => unknown) => {
      dispose: () => void
    }
    /** Invokes every listener currently registered on *this* panel instance. */
    receiveMessage: (message: unknown) => Promise<void>
    getListenerCount: () => number
    /** How many times `.html` has been assigned — see renderColorEditor's
     * own "runs once per open/reveal, never per keystroke" contract. */
    getHtmlSetCount: () => number
  }
  reveal: (viewColumn?: number) => void
  getRevealCallCount: () => number
  onDidDispose: (listener: () => void) => { dispose: () => void }
  dispose: () => void
}

let lastWebviewPanel: FakeWebviewPanel | undefined
let createWebviewPanelCallCount = 0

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
  createWebviewPanel(
    _viewType: string,
    title: string,
    _showOptions: number,
    _options: unknown
  ): FakeWebviewPanel {
    createWebviewPanelCallCount += 1
    let html = ''
    let htmlSetCount = 0
    let revealCallCount = 0
    const messageListeners: ((message: unknown) => unknown)[] = []
    let disposeListener: (() => void) | undefined
    const panel: FakeWebviewPanel = {
      title,
      iconPath: undefined,
      webview: {
        get html(): string {
          return html
        },
        set html(value: string) {
          html = value
          htmlSetCount += 1
        },
        cspSource: 'fake-csp-source',
        asWebviewUri: (uri: Uri): Uri => uri,
        onDidReceiveMessage: (
          listener: (message: unknown) => unknown
        ): { dispose: () => void } => {
          messageListeners.push(listener)
          return {
            dispose: (): void => {
              const index = messageListeners.indexOf(listener)
              if (index !== -1) {
                messageListeners.splice(index, 1)
              }
            },
          }
        },
        receiveMessage: async (message: unknown): Promise<void> => {
          for (const listener of messageListeners) {
            await listener(message)
          }
        },
        getListenerCount: (): number => messageListeners.length,
        getHtmlSetCount: (): number => htmlSetCount,
      },
      reveal: (): void => {
        revealCallCount += 1
      },
      getRevealCallCount: (): number => revealCallCount,
      onDidDispose: (listener: () => void): { dispose: () => void } => {
        disposeListener = listener
        return {
          dispose: (): void => {
            disposeListener = undefined
          },
        }
      },
      dispose: (): void => {
        disposeListener?.()
      },
    }
    lastWebviewPanel = panel
    return panel
  },
  // eslint-disable-next-line @typescript-eslint/require-await
  async showInformationMessage(message: string): Promise<string | undefined> {
    informationMessages.push(message)
    return undefined
  },
  // eslint-disable-next-line @typescript-eslint/require-await
  async showErrorMessage(message: string): Promise<string | undefined> {
    errorMessages.push(message)
    return undefined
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

/** The handler passed to `commands.registerCommand(id, ...)`, if any. */
export function getRegisteredCommand(
  id: string
): ((...args: unknown[]) => unknown) | undefined {
  return registeredCommands.get(id)
}

/** Every message ever passed to `window.showInformationMessage`, in order. */
export function getInformationMessages(): string[] {
  return informationMessages
}

/** Every message ever passed to `window.showErrorMessage`, in order. */
export function getErrorMessages(): string[] {
  return errorMessages
}

/** The most recent panel `window.createWebviewPanel` returned, if any. */
export function getLastWebviewPanel(): FakeWebviewPanel | undefined {
  return lastWebviewPanel
}

/** How many times `window.createWebviewPanel` has been called. */
export function getCreateWebviewPanelCallCount(): number {
  return createWebviewPanelCallCount
}

/** Clears all fake state — call between tests that share a process. */
export function resetVscodeFake(): void {
  configStore.clear()
  outputChannels.clear()
  workspace.textDocuments = []
  workspace.workspaceFile = undefined
  workspace.workspaceFolders = undefined
  clipboardText = ''
  registeredCommands.clear()
  informationMessages.length = 0
  errorMessages.length = 0
  lastWebviewPanel = undefined
  createWebviewPanelCallCount = 0
}
