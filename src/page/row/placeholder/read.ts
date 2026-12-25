import { message } from '../../../message.ts'
import type { PageColorRepresentation } from '../../color/representation.ts'

export function readPageRowPlaceholder(
  representation: PageColorRepresentation
): string {
  if (representation === 'hsl') {
    return message.page.row.placeholder.hsl
  }
  if (representation === 'rgb') {
    return message.page.row.placeholder.rgb
  }
  return message.page.row.placeholder.hex
}
