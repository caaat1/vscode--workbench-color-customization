function writeMatchCount(count: number): string {
  if (count === 1) {
    return '1 match'
  }
  return `${String(count)} matches`
}

function writeFound(total: number, byName: number): string {
  const count = writeMatchCount(total)
  if (total === byName) {
    return count
  }
  const byDescription = String(total - byName)
  return `${count} (${String(byName)} by name, ${byDescription} by description)`
}

const message = {
  about: {
    description: (text: string): string => ` — ${text}`,
    registry: (lastVerified: string): string =>
      `\nColor registry last verified: ${lastVerified}`,
    title: (name: string, version: string): string => `${name} v${version}`,
    versionUnknown: '?',
  },
  branchHint: {
    walkThrough:
      'Distinct from "walkthrough" (all lowercase) — that one is the ' +
      "walkthrough step UI's own heading color. This camelCase branch is " +
      "the Interactive Playground's embedded editor background. Both real " +
      'VS Code color IDs, not a typo.',
    walkthrough:
      'Distinct from "walkThrough" (camelCase) — that one is the ' +
      "Interactive Playground's embedded editor background. This " +
      "all-lowercase branch is the walkthrough step UI's own heading " +
      'color. Both real VS Code color IDs, not a typo.',
  },
  error: {
    importFailed: (reason: string): string =>
      `Failed to import from clipboard: ${reason}`,
    importNoColor: (key: string, value: string): string =>
      `Invalid value for "${key}": expected "default" or an 8-digit hex ` +
      `color like "#ff0000ff", got "${value}".`,
    importNoJson: (reason: string): string =>
      `Clipboard content is not valid JSON: ${reason}`,
    importNoObject:
      'Clipboard content must be a JSON object of colorId → value pairs.',
    importNoText: (key: string, type: string): string =>
      `Invalid value for "${key}": expected a string, got ${type}.`,
    loadFailed: (reason: string): string =>
      `Failed to load color branches: ${reason}`,
    paletteSource: (palette: string): string =>
      `This workspace's colors are written from ${palette}. ` +
      'Edit that file, then run "npx hwb-workbench write".',
    removeFailed: (reason: string): string =>
      `Failed to remove color: ${reason}`,
    saveFailed: (reason: string): string => `Failed to save color: ${reason}`,
    settingsInvalid: (file: string): string =>
      `${file} is not valid JSON. Fix it, then change the color again.`,
    settingsMissing: 'No workspace settings file to save colors into.',
    settingsNoObject: 'The settings are not a valid JSON object.',
    settingsPathNoObject: (path: string): string => `${path} is no object.`,
    settingsUnsaved: (file: string): string =>
      `${file} has unsaved changes. Save it, then change the color again.`,
  },
  information: {
    exported: 'Copied workbench.colorCustomizations to the clipboard.',
    feature: { help: 'Help', settings: 'Settings' },
    featureMissing: (feature: string): string =>
      `${feature} isn't implemented yet.`,
    greeting: 'Hello from workbench-color-customization!',
    imported: 'Imported workbench.colorCustomizations from the clipboard.',
  },
  page: {
    commitMode: {
      immediate: 'saves the instant a keystroke is valid, or on slider release',
      immediateSettled: (ms: number): string =>
        `saves ${String(ms)}ms after typing settles, or on slider release`,
      onBlurOrEnter: 'saves on blur or Enter',
    },
    cover: {
      hint: 'Click anywhere to continue',
      logo: 'workbench.colorCustomizations hue-ring logo',
    },
    coverage: {
      known: (count: number): string => `, ${String(count)} properties covered`,
      nonStandard: (count: number): string =>
        ` (${String(count)} non-standard)`,
      shown: (branch: number, leaf: number): string =>
        `${String(branch)} branches + ${String(leaf)} base properties`,
    },
    empty: {
      after: ' found in the current configuration.',
      before: 'No ',
    },
    heading: 'workbench.colorCustomizations',
    letter: {
      jump: (letter: string): string => `Jump to ${letter}`,
      probe: 'A',
    },
    menu: {
      about: 'About',
      exporting: 'Export to Clipboard',
      exportingTitle:
        'Copy the current workbench.colorCustomizations as JSON to the ' +
        'clipboard',
      help: 'Help',
      importing: 'Import from Clipboard',
      importingTitle:
        'Replace workbench.colorCustomizations with JSON from the clipboard ' +
        '— paste only that object itself, not a whole settings.json',
      label: 'More options',
      settings: 'Settings',
      title: 'Menu',
    },
    problem: {
      elementMissing: (selector: string): string =>
        `The page has no ${selector}.`,
    },
    representation: {
      choice: { hex: 'hex', hsl: 'HSL', rgb: 'RGB' },
      label: 'Show colors as ',
    },
    row: {
      defaultTitle: 'Set to default',
      hashHint: 'A leading # is optional here',
      nonStandardHint:
        "Not in this tool's known color registry — could be from an " +
        'installed extension, a newer VS Code version, or a typo',
      placeholder: {
        hex: 'rrggbbaa',
        hsl: 'hsl(h, s%, l%)',
        rgb: 'rgb(r, g, b)',
      },
      removeTitle: 'Remove this customization',
      transparencyHint:
        'This color must be transparent or it will obscure content',
    },
    scroll: {
      bottom: 'Scroll to bottom',
      label: 'Quick scroll',
      pageDown: 'Scroll down a page',
      pageUp: 'Scroll up a page',
      top: 'Scroll to top',
    },
    search: {
      clear: 'Clear search',
      found: writeFound,
      placeholder: 'Search colors…',
    },
    tree: {
      collapseAll: 'Collapse all',
      collapsePartially: 'Collapse partially',
      expandAll: 'Expand all',
      expandPartially: 'Expand partially',
    },
  },
  panel: {
    title: (dataSource: string): string =>
      `workbench.colorCustomizations (${dataSource})`,
  },
  warning: {
    paletteReadOnly: (palette: string): string =>
      `Read-only: this workspace's colors are written from ${palette}. ` +
      'Edit that file, then run "npx hwb-workbench write".',
    userOnly:
      'workbench.colorCustomizations is currently only set in your User ' +
      'settings. Editing here creates a new Workspace-scope override on top ' +
      'of it rather than changing the original.',
  },
}

export { message }
