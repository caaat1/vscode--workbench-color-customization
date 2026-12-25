import type { Registry } from '@fibber/hwb-workbench/registry'

import {
  buildRegistry,
  type EntryFixture,
} from '../../helpers/buildRegistry.ts'

// A small, purpose-built registry/source pair covering the interesting
// states real specs exercise — not the full ~900-key real registry (see
// the plan's Layer 3). Leaves span every letter A-Z under "(base)" so
// letter-jump/scroll-nav have a genuinely tall, alphabet-spanning tree to
// work with; a couple of real branches (nested and non-nested) exercise
// branch rendering; one leaf sits under a branch neither registry nor
// source recognizes, to exercise the non-standard-entry path.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('')

export function buildFixtureRegistry(): Registry {
  const registry: Record<string, EntryFixture[]> = { '(base)': [] }
  for (const letter of ALPHABET) {
    registry['(base)']?.push(
      {
        name: `${letter}PrimaryColor`,
        description: `${letter} primary test color.`,
      },
      {
        name: `${letter}SecondaryColor`,
        description: `${letter} secondary test color.`,
      }
    )
  }
  registry['editor'] = [
    { name: 'foreground', description: 'Editor foreground.' },
    { name: 'background', description: 'Editor background.' },
  ]
  registry['editor.lineHighlight'] = [
    { name: 'background', description: 'Editor line highlight background.' },
    { name: 'border', description: 'Editor line highlight border.' },
  ]
  registry['statusBar'] = [
    { name: 'background', description: 'Status bar background.' },
    { name: 'foreground', description: 'Status bar foreground.' },
    {
      name: 'debuggingBackground',
      description: 'Deprecated status bar debugging background.',
      deprecationMessage: 'Use statusBar.background instead.',
    },
  ]
  registry['editorOverviewRuler'] = [
    {
      name: 'errorForeground',
      description: 'Overview ruler error marker color.',
      requiresTransparency: true,
    },
  ]
  return buildRegistry(registry)
}

export function buildFixtureSource(): unknown {
  return {
    aPrimaryColor: '#ff0000ff',
    bPrimaryColor: '#00ff00ff',
    cSecondaryColor: 'default',
    dPrimaryColor: '#3366ccff',
    'editor.foreground': '#e0e0e0ff',
    'editor.lineHighlight.background': '#3333337f',
    'statusBar.background': '#123456ff',
    'unknownBranch.someColor': '#abcdefff',
  }
}
