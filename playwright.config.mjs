import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'test/browser',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  globalSetup: './test/browser/harness/globalSetup.mjs',
  // Nested under test/, not the default top-level test-results/ — keeps
  // every test-generated artifact (this, test/browser/-generated/) under
  // one parent instead of scattered across the repo root. The dot prefix
  // marks it as the same kind of build/scratch output -generated/ already
  // is via this project's own "-*" convention (CLAUDE.md), just spelled
  // with a leading . instead of - since this one is Playwright's own
  // default name with a location override, not a name this project chose.
  outputDir: 'test/.results',
  reporter: 'list',
  use: {
    // No real vscode-webview host to acquireVsCodeApi() against — see
    // test/browser/harness/initScript.mjs, applied per-page by each spec's
    // own beforeEach, not here (defineConfig has no per-page init-script
    // hook of its own).
    viewport: { width: 480, height: 640 },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
})
