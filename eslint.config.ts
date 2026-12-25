import path from 'node:path'

import type { Linter } from 'eslint'
import { includeIgnoreFile } from 'eslint/config'
import {
  type Project,
  buildLayerList,
  buildProject,
  extendRuleEntry,
  pluginJsonLayer,
  pluginTypescriptEslintLayer,
} from '@fibber/eslint-config-taut'

import packageJson from './package.json' with { type: 'json' }

const ruleKeyCasing = 'unicorn/key-name-casing'
const ruleReadonly = '@typescript-eslint/prefer-readonly-parameter-types'

function readRelaxation(rule: string): Linter.RuleEntry {
  const record = [pluginJsonLayer, pluginTypescriptEslintLayer]
    .flatMap(({ decision }) => decision)
    .find((each) => each.rule === rule && each.kind === 'relaxation')
  if (record?.kind !== 'relaxation') {
    throw new Error(`${rule}: no relaxation in its layer`)
  }
  return record.entry
}

const keyCasingEntry = readRelaxation(ruleKeyCasing)
const readonlyEntry = readRelaxation(ruleReadonly)

const taut: Project = buildProject({
  decision: [
    {
      decided: '2026-12-25',
      entry: extendRuleEntry(readonlyEntry, {
        allow: [{ from: 'lib', name: ['HTMLElement'] }],
      }),
      files: ['src/page/**/*.ts'],
      kind: 'relaxation',
      lesson:
        'readonly describes data; a page element is a thing to act on, ' +
        'and a function that takes one takes it to change it',
      reason:
        'the page script marks, fades and fills elements it is handed; ' +
        'rows and branches have no id to look them up by instead, and ' +
        'the rule stays on for every other type (user, 2026-12-25)',
      rule: ruleReadonly,
    },
    {
      decided: '2026-12-25',
      entry: [
        'error',
        {
          bundledDependencies: false,
          devDependencies: true,
          includeInternal: true,
          includeTypes: true,
          optionalDependencies: false,
          peerDependencies: true,
        },
      ],
      files: [
        'test/browser/fixture/page.ts',
        'tool/bundle/script.ts',
        'tool/vsix/write/script.ts',
      ],
      kind: 'relaxation',
      lesson:
        'a dependency rule asks who will run the file; for the bundler, ' +
        'the packager and a test page that is the developer',
      reason:
        'the three run only where the extension is developed, so its ' +
        'devDependencies are installed, and the files list keeps them out ' +
        'of the VSIX (user, 2026-12-25)',
      rule: 'import-x/no-extraneous-dependencies',
    },
    {
      decided: '2026-12-25',
      entry: extendRuleEntry(keyCasingEntry, {
        ignore: [String.raw`^[a-z][A-Za-z]*(?:\.[a-z][A-Za-z]*)+$`],
      }),
      files: ['color/customizations/mock.json'],
      kind: 'relaxation',
      lesson:
        'a naming rule governs names the house chooses; a name it quotes ' +
        'can still be held to the shape its owner gives it',
      reason:
        'the keys are color ids of VS Code, which knows no other spelling; ' +
        'only their dotted shape is allowed (user, 2026-12-25)',
      rule: ruleKeyCasing,
    },
    {
      decided: '2026-12-25',
      entry: extendRuleEntry(keyCasingEntry, {
        ignore: [String.raw`^[a-z]+(?:[\/\-][a-z]+)+$`],
      }),
      files: ['.stylelintrc.json'],
      kind: 'relaxation',
      lesson:
        'one file, one pattern: two files quoting different owners each ' +
        'allow only the shape of their own',
      reason:
        'the keys are rule names of stylelint and a CSS property, which ' +
        'have no other spelling; only lowercase words joined by hyphens or ' +
        'slashes are allowed (user, 2026-12-25)',
      rule: ruleKeyCasing,
    },
    {
      decided: '2026-12-25',
      entry: 'off',
      files: ['test/fake/vscode.ts'],
      kind: 'relaxation',
      lesson:
        'a file standing in for a whole module has to export ' +
        'all that the module does',
      reason:
        'the tests resolve the one module vscode to this file, whose only ' +
        'job is to gather the parts of the fake; it never reaches the ' +
        'extension (user, 2026-12-25)',
      rule: 'import-x/avoid-barrel-files',
    },
    {
      decided: '2026-12-25',
      entry: [
        'error',
        { allowExperimental: false, ignores: ['module.registerHooks'] },
      ],
      files: ['test/setup/register.ts'],
      kind: 'relaxation',
      lesson:
        'experimental has degrees: a call that Node names as the successor ' +
        'of a deprecated one is a smaller risk than its label says',
      reason:
        'the unit tests answer the module vscode, which exists only inside ' +
        'VS Code, with the fake; module.register, the older way, is ' +
        'deprecated, and the extension itself never makes the call ' +
        '(user, 2026-12-25)',
      rule: 'n/no-unsupported-features/node-builtins',
    },
  ],
  layer: buildLayerList({ engines: packageJson.engines.node }),
})

const config: Linter.Config[] = [
  includeIgnoreFile(path.join(import.meta.dirname, '.gitignore')),
  {
    ignores: [
      'mockup/',
      'stats/general/data/',
      'stats/general/graph/',
      'stats/general/latest.md',
    ],
  },
  ...taut.config,
  {
    settings: {
      'import-x/core-modules': ['vscode'],
      node: { allowModules: ['vscode'] },
    },
  },
]

export { taut }
export default config
