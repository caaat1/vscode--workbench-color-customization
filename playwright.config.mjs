import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'test/browser',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  globalSetup: './test/browser/harness/globalSetup.mjs',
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
