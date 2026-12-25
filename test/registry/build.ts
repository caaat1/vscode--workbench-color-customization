import type { Registry, RegistryEntry } from '@fibber/hwb-workbench/registry'

type EntryFixture = Omit<RegistryEntry, 'requiresTransparency'> &
  Readonly<{ requiresTransparency?: boolean }>

type RegistryFixture = Readonly<Record<string, readonly EntryFixture[]>>

function buildRegistry(fixture: RegistryFixture): Registry {
  return Object.entries(fixture).map(([group, entryList]) => [
    group,
    entryList.map((entry) => ({ requiresTransparency: false, ...entry })),
  ])
}

export { buildRegistry }
export type { EntryFixture, RegistryFixture }
