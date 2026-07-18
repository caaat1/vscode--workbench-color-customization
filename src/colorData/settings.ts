import * as vscode from 'vscode'

export type DataSourceMode = 'mock' | 'live'
export type CommitMode = 'immediate' | 'onBlurOrEnter'
export type ColorCustomizationsScope = 'unset' | 'userOnly' | 'workspace'

/**
 * `workbench-color-customization.dataSource` — deliberately a real setting,
 * not a code-level flag, so it defaults to `'mock'` even in the Extension
 * Development Host (no workspace attached there means no override reaches
 * it, just the package.json schema default). Switch to `'live'` only in a
 * packaged/installed extension — see the profile's "Dev Host config note"
 * for why F5 can't be trusted to verify the live path.
 */
export function getDataSourceMode(): DataSourceMode {
  const value = vscode.workspace
    .getConfiguration('workbench-color-customization')
    .get('dataSource')
  return value === 'live' ? 'live' : 'mock'
}

/**
 * `workbench-color-customization.commitMode` — a mode switch, not a two-way
 * toggle, deliberately: more values (e.g. an explicit save action) may be
 * added later without renaming or restructuring anything, so trying each
 * option while feeling out the UX is cheap rather than a rewrite.
 */
export function getCommitMode(): CommitMode {
  const value = vscode.workspace
    .getConfiguration('workbench-color-customization')
    .get('commitMode')
  return value === 'onBlurOrEnter' ? 'onBlurOrEnter' : 'immediate'
}

const DEFAULT_IMMEDIATE_DEBOUNCE_MS = 300

/**
 * `workbench-color-customization.immediateDebounceMs` — how long typing
 * must pause, in `immediate` commit mode, before the hex field's value is
 * saved. Only tunes the text field; slider drags always commit on release
 * regardless (a drag is one continuous gesture, not a sequence of discrete
 * edits the way keystrokes are, so there's no equivalent "pause" to debounce
 * against).
 */
export function getImmediateDebounceMs(): number {
  const value = vscode.workspace
    .getConfiguration('workbench-color-customization')
    .get('immediateDebounceMs')
  return typeof value === 'number' && value >= 0
    ? value
    : DEFAULT_IMMEDIATE_DEBOUNCE_MS
}

/**
 * `inspect()` reports which scope(s) currently hold an explicit value,
 * independent of any guessing about file paths. Used to warn when the only
 * existing value lives at User scope: writing at Workspace scope in that
 * case wouldn't edit the original, it would silently create a shadowing
 * override on top of it.
 */
export function getColorCustomizationsScope(): ColorCustomizationsScope {
  const inspected = vscode.workspace
    .getConfiguration('workbench')
    .inspect('colorCustomizations')
  if (
    inspected?.workspaceValue !== undefined ||
    inspected?.workspaceFolderValue !== undefined
  ) {
    return 'workspace'
  }
  return inspected?.globalValue === undefined ? 'unset' : 'userOnly'
}
