import type { Registry, RegistryEntry } from '@fibber/hwb-workbench/registry'

export type EntryFixture = Omit<RegistryEntry, 'requiresTransparency'> & {
  readonly requiresTransparency?: boolean
}

export type RegistryFixture = Readonly<Record<string, readonly EntryFixture[]>>

export function buildRegistry(fixture: RegistryFixture): Registry {
  return Object.entries(fixture).map(([group, entries]): Registry[number] => [
    group,
    entries.map((entry): RegistryEntry => ({
      requiresTransparency: false,
      ...entry,
    })),
  ])
}
