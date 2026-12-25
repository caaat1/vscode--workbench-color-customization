import type { PageColorRepresentation } from '../color/representation.ts'
import { findPageElement } from '../element/find.ts'
import type { PageRow } from '../row.ts'

function readRepresentation(value: string): PageColorRepresentation {
  if (value === 'hsl' || value === 'rgb') {
    return value
  }
  return 'hex'
}

export function watchPageRepresentation(
  row: readonly Readonly<Pick<PageRow, 'showRepresentation'>>[]
): undefined {
  const select = findPageElement('#representation-select', HTMLSelectElement)
  select?.addEventListener('change', () => {
    const representation = readRepresentation(select.value)
    document.body.dataset['representation'] = representation
    for (const each of row) {
      each.showRepresentation(representation)
    }
  })
}
