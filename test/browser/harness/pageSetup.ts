import type { Page } from '@playwright/test'

// The real webview host injects acquireVsCodeApi() before any script runs
// (public/script/leaf.js and services/menu.js both call it) — a plain
// browser has no such global, so every page needs this stub or the first
// script to call it throws a ReferenceError before anything else wires up.
const ACQUIRE_VSCODE_API_STUB = `
window.acquireVsCodeApi = () => ({
  postMessage: () => {},
  getState: () => undefined,
  setState: () => {},
});
`

export interface OpenedFixturePage {
  consoleErrors: string[]
  pageErrors: string[]
}

/**
 * Navigates to a fixture page, stubs acquireVsCodeApi, dismisses the
 * "click anywhere to continue" cover page (webviewRender/page.ts /
 * public/script/cover.js — a real, deliberate first-paint overlay, not an
 * artifact of this harness), and starts collecting console/page errors.
 * Every spec calls this in its own beforeEach and asserts both arrays stay
 * empty at the end — the blanket net the plan calls for against classic-
 * script global-scope collisions, which are silent until devtools is open.
 */
export async function openFixturePage(
  page: Page,
  url: string
): Promise<OpenedFixturePage> {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  await page.addInitScript(ACQUIRE_VSCODE_API_STUB)
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })
  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })
  await page.goto(url)
  const cover = page.locator('#cover-page')
  await cover.click()
  await page.waitForFunction(() =>
    document.getElementById('cover-page')?.classList.contains('hidden')
  )
  return { consoleErrors, pageErrors }
}
