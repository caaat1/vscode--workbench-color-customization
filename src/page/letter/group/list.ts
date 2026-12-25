import { listPageElement } from '../../element/list.ts'
import { requirePageElement } from '../../element/require.ts'
import type { PageLetterGroup } from '../group.ts'

export function listPageLetterGroup(): readonly PageLetterGroup[] {
  return listPageElement('.letter-group', HTMLElement).map((details) => ({
    details,
    letter: requirePageElement('.letter', HTMLElement, details).textContent,
    summary: requirePageElement(':scope > summary', HTMLElement, details),
  }))
}
