// @ts-check
import { resolve } from 'node:path'

import js from '@eslint/js'
import tsParser from '@typescript-eslint/parser'
import importPlugin from 'eslint-plugin-import-x'
import globals from 'globals'

import { findProjectRootDir } from './base/findProjectRootDir.mjs'
import { baseRules, basePlugins } from './base.mjs'
import { deriveForPluginImportX } from './forPluginImportX/derive.mjs'

const rootDir = findProjectRootDir(import.meta.dirname)
const tsconfigPath = resolve(rootDir, 'tsconfig.json')
// test/browser/ is excluded from the root tsconfig (it needs the DOM lib —
// see tsconfig.json's own comment) and carries its own instead; an array
// here is @typescript-eslint's documented way to cover a subtree governed
// by more than one tsconfig — each linted file is checked against whichever
// project's own `include` actually covers it.
const testBrowserTsconfigPath = resolve(rootDir, 'test/browser/tsconfig.json')

/** @type {import('eslint').Linter.Config} */
export const eslintConfigTest = {
  files: ['test/**/*.{ts,mts,cts}'],
  languageOptions: {
    globals: {
      ...globals.node,
      ...globals.es2022,
    },
    parser: tsParser,
    parserOptions: {
      ecmaVersion: 'latest',
      project: [tsconfigPath, testBrowserTsconfigPath],
      sourceType: 'module',
    },
  },
  plugins: basePlugins,
  rules: {
    ...baseRules,
    // The one deliberate override, not a relaxation — test/ isn't run
    // through tsc/esbuild.js the way src/ is; it's executed directly by
    // Node's own native TypeScript stripping (test:unit) or resolved
    // straight off disk by Playwright's own transform (test:browser), and
    // both need the literal `.ts` specifier to find the file at all (see
    // test/setup/resolveHooks.mjs's own header for the `test:unit` half).
    // src/'s own imports stay `.js` everywhere, matching NodeNext/
    // esbuild.js's real compiled output — this override is scoped to
    // test/ only, src/'s own convention is untouched.
    'import/extensions': [
      'error',
      'ignorePackages',
      {
        cjs: 'always',
        cts: 'never',
        js: 'always',
        mjs: 'always',
        mts: 'never',
        ts: 'always',
      },
    ],
    // Kebab-case `.spec.ts`/`.test.ts` naming (letter-jump.spec.ts,
    // store-live.test.ts, the extension-host/ directory, ...) is the
    // near-universal convention across the JS testing ecosystem
    // (Playwright/Jest/Vitest all default to it) — deliberately kept over
    // renaming to match src/'s own camelCase/PascalCase-only house style,
    // decided explicitly rather than silently renamed either way.
    'unicorn/filename-case': 'off',
    // Every fs call test/ makes operates on locally-generated temp paths
    // (os.tmpdir(), this repo's own public/ assets) — never on
    // attacker-influenced input reaching the extension the way this rule's
    // real threat model assumes for src/. There's nothing for it to
    // usefully catch here, only noise on every real fs helper a test fake
    // or harness needs (test/fakes/vscode.ts, the store-live.test.ts
    // temp-dir helpers, ...).
    'security/detect-non-literal-fs-filename': 'off',
    // src/'s own explicit-function-return-type config (allowExpressions:
    // false, allowTypedFunctionExpressions: false) means even a trivial
    // inline predicate like `leaves.find((leaf) => leaf.key === 'x')` or a
    // whole `test('name', (t) => {...})` callback needs its own
    // annotation — appropriate for src/'s own exported functions/module
    // boundaries, but overwhelming noise across test/'s hundreds of
    // one-line .find()/.map()/.filter() predicates and test()/t.test()
    // callbacks, where TS already infers the return type correctly and
    // there's no real API boundary for the annotation to document.
    // allowExpressions alone doesn't do this — per the rule's own
    // implementation (explicitReturnTypeUtils.js's
    // isValidFunctionExpressionReturnType), its check only ever runs when
    // allowTypedFunctionExpressions is *also* true; both are needed
    // together. Named function declarations and multi-statement/typed
    // function expressions assigned to a variable still require one.
    '@typescript-eslint/explicit-function-return-type': [
      'error',
      {
        allowExpressions: true,
        allowTypedFunctionExpressions: true,
        allowHigherOrderFunctions: false,
        allowDirectConstAssertionInArrowFunctions: false,
        allowConciseArrowFunctionExpressionsStartingWithVoid: false,
      },
    ],
  },
  // Mirrors base.mjs's own settings, extended to resolve against both
  // tsconfigs (see testBrowserTsconfigPath above) — the typescript
  // resolver accepts an array of project paths for exactly this case.
  settings: {
    'import-x/resolver': {
      typescript: {
        alwaysTryTypes: true,
        project: [tsconfigPath, testBrowserTsconfigPath],
      },
    },
    'import-x/core-modules': ['vscode'],
  },
}

// test/browser/**/*.ts's own page.evaluate() callbacks execute browser-side
// (see that directory's own tsconfig.json for the identical DOM-lib
// reasoning) — ESLint's `no-undef` needs the matching browser globals
// layered on top of eslintConfigTest's Node-only set above; flat config
// merges `languageOptions.globals` across every config object matching a
// given file, so this only adds to (never replaces) the base test config.
/** @type {import('eslint').Linter.Config} */
export const eslintConfigTestBrowser = {
  files: ['test/browser/**/*.{ts,mts,cts}'],
  languageOptions: {
    globals: {
      ...globals.browser,
    },
  },
}

// test/setup/*.mjs and test/browser/harness/globalSetup.mjs — plain Node
// ESM hook/harness scripts, not part of either tsconfig's own `include`
// (neither sets allowJs), so they can't join eslintConfigTest's type-aware
// program the way the `.ts` test files above do. Mirrors self.mjs's own
// non-type-aware half (eslintConfigSelf) rather than reaching for
// project:false/projectService:true the way that file's type-aware half
// does — three small files, not worth the extra machinery.
const forPluginImportX = deriveForPluginImportX(tsconfigPath)

/** @type {import('eslint').Linter.Config} */
export const eslintConfigTestScripts = {
  files: ['test/**/*.mjs'],
  languageOptions: {
    globals: {
      ...globals.node,
      ...globals.es2022,
    },
    parserOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
  },
  plugins: /** @type {import('eslint').Linter.Config['plugins']} */ (
    /** @type {unknown} */ ({
      import: importPlugin,
    })
  ),
  rules: {
    ...js.configs.recommended.rules,
    curly: ['error', 'all'],
    'no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
      },
    ],
    ...forPluginImportX.rules,
    // Same override as eslintConfigTest above, and for the same reason —
    // globalSetup.mjs imports render.ts with a literal `.ts` specifier.
    'import/extensions': [
      'error',
      'ignorePackages',
      {
        cjs: 'always',
        cts: 'never',
        js: 'always',
        mjs: 'always',
        mts: 'never',
        ts: 'always',
      },
    ],
  },
  settings: forPluginImportX.settings,
}
