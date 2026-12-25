import { findPageSearchMatch } from './match/find.ts'

export function markPageSearch(element: HTMLElement, query: string): undefined {
  const { textContent: text } = element
  const found = findPageSearchMatch(text, query)
  if (found === undefined) {
    element.replaceChildren(text)
    return
  }
  const mark = document.createElement('mark')
  mark.setAttribute('class', 'search-match')
  mark.replaceChildren(found.match)
  element.replaceChildren(found.before, mark, found.after)
}
