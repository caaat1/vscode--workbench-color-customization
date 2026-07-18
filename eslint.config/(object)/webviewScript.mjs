// @ts-check
import js from '@eslint/js'
import globals from 'globals'

// vsc-extension-profile-specific addition — the webview's own client-side
// scripts run in a real browser context inside the webview iframe, as plain
// <script src> (no import/export), not Node. There's no "javascript.mjs"
// equivalent in this profile to layer browser globals onto the way the
// backend profile's browserScript.mjs does, so this carries its own full
// ruleset rather than just globals.
/** @type {import('eslint').Linter.Config} */
export const eslintConfigWebviewScript = {
  files: ['public/**/*.js'],
  languageOptions: {
    globals: {
      ...globals.browser,
      ...globals.es2022,
      // Injected by the VS Code webview host itself, not a standard
      // browser or Node global.
      acquireVsCodeApi: 'readonly',
    },
    sourceType: 'script',
  },
  rules: {
    ...js.configs.recommended.rules,
    'no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
      },
    ],
  },
}
