import { listPageElement } from '../element/list.ts'
import { requirePageElement } from '../element/require.ts'

import type { PageSearchCount } from './count.ts'
import { markPageSearch } from './mark.ts'
import { findPageSearchMatch } from './match/find.ts'

type PageSearchScope = Readonly<{ isPathNamed: boolean; query: string }>

function nameItem(
  item: HTMLElement,
  { isPathNamed, query }: PageSearchScope
): PageSearchScope {
  const name = requirePageElement('.entry-name', HTMLElement, item)
  const isNamed = findPageSearchMatch(name.textContent, query) !== undefined
  markPageSearch(name, query)
  return { isPathNamed: isPathNamed || isNamed, query }
}

function filterLeaf(
  item: HTMLElement,
  { isPathNamed, query }: PageSearchScope
): PageSearchCount {
  const { title } = requirePageElement('.entry-name', HTMLElement, item)
  const isFound = (item.dataset['searchText'] ?? '').includes(query)
  item.classList.toggle('search-hidden', !isFound)
  item.classList.toggle(
    'search-description-match',
    isFound && title.toLowerCase().includes(query)
  )
  return { byName: Number(isFound && isPathNamed), total: Number(isFound) }
}

function sumCount(count: readonly PageSearchCount[]): PageSearchCount {
  const sum = { byName: 0, total: 0 }
  for (const { byName, total } of count) {
    sum.byName += byName
    sum.total += total
  }
  return sum
}

function filterPageSearch(
  parent: HTMLElement,
  scope: PageSearchScope
): PageSearchCount {
  const leaf = listPageElement(':scope > ul > .leaf', HTMLElement, parent).map(
    (item) => filterLeaf(item, nameItem(item, scope))
  )
  const branch = listPageElement(
    ':scope > ul > li > details',
    HTMLDetailsElement,
    parent
  ).map((details) => {
    const count = filterPageSearch(details, nameItem(details, scope))
    details.parentElement?.classList.toggle('search-hidden', count.total === 0)
    return count
  })
  const sum = sumCount([...leaf, ...branch])
  if (sum.total > 0) {
    parent.setAttribute('open', '')
  }
  return sum
}

export function filterPageSearchLetter(
  letter: readonly HTMLElement[],
  query: string
): PageSearchCount {
  return sumCount(
    letter.map((details) => {
      const count = filterPageSearch(details, { isPathNamed: false, query })
      details.classList.toggle('search-hidden', count.total === 0)
      return count
    })
  )
}
