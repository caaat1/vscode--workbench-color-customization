import type { Registry } from '@fibber/hwb-workbench/registry'

import { buildRegistry } from '../../registry/build.ts'

const alphabet = 'a b c d e f g h i j k l m n o p q r s t u v w x y z'

export function buildFixtureRegistry(): Registry {
  const letterList = alphabet.split(' ')
  return buildRegistry({
    '(base)': letterList.flatMap((letter) => [
      {
        description: `${letter} primary test color.`,
        name: `${letter}PrimaryColor`,
      },
      {
        description: `${letter} secondary test color.`,
        name: `${letter}SecondaryColor`,
      },
    ]),
    editor: [
      { description: 'Editor foreground.', name: 'foreground' },
      { description: 'Editor background.', name: 'background' },
    ],
    'editor.lineHighlight': [
      { description: 'Editor line highlight background.', name: 'background' },
      { description: 'Editor line highlight border.', name: 'border' },
    ],
    editorOverviewRuler: [
      {
        description: 'Overview ruler error marker color.',
        name: 'errorForeground',
        requiresTransparency: true,
      },
    ],
    statusBar: [
      { description: 'Status bar background.', name: 'background' },
      { description: 'Status bar foreground.', name: 'foreground' },
      {
        deprecationMessage: 'Use statusBar.background instead.',
        description: 'Deprecated status bar debugging background.',
        name: 'debuggingBackground',
      },
    ],
  })
}
