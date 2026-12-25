const message = {
  error: {
    paletteSource: (palette: string): string =>
      `This workspace's colors are written from ${palette}. ` +
      'Edit that file, then run "npx hwb-workbench write".',
    settingsInvalid: (file: string): string =>
      `${file} is not valid JSON. Fix it, then change the color again.`,
    settingsUnsaved: (file: string): string =>
      `${file} has unsaved changes. Save it, then change the color again.`,
  },
  warning: {
    paletteReadOnly: (palette: string): string =>
      `Read-only: this workspace's colors are written from ${palette}. ` +
      'Edit that file, then run "npx hwb-workbench write".',
  },
}

export { message }
