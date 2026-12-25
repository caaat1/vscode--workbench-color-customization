import { message } from '../message.ts'

import { listPageElement } from './element/list.ts'
import { requirePageElement } from './element/require.ts'
import { PageFade } from './fade.ts'
import { filterPageSearchLetter } from './search/filter.ts'
import { markPageSearch } from './search/mark.ts'

const settleMs = 100

export class PageSearch {
  readonly #clear = requirePageElement('#search-clear', HTMLButtonElement)

  readonly #input = requirePageElement('#search-input', HTMLInputElement)

  readonly #list = requirePageElement('#property-list', HTMLElement)

  readonly #fade = new PageFade(this.#list)

  #opened: ReadonlySet<HTMLDetailsElement> | undefined

  readonly #result = requirePageElement('#search-result-count', HTMLElement)

  #timer: number | undefined

  public watch(): undefined {
    this.#showClear()
    this.#input.addEventListener('input', () => {
      this.#showClear()
      clearTimeout(this.#timer)
      this.#timer = setTimeout(() => {
        this.#apply()
      }, settleMs)
    })
    this.#clear.addEventListener('click', () => {
      this.#input.value = ''
      this.#showClear()
      clearTimeout(this.#timer)
      this.#apply()
      this.#input.focus()
    })
  }

  #apply(): undefined {
    const query = this.#input.value.trim().toLowerCase()
    this.#fade.run(() => {
      if (query === '') {
        this.#end()
      } else {
        this.#filter(query)
      }
    })
  }

  #end(): undefined {
    if (this.#opened === undefined) {
      return
    }
    this.#unmark()
    for (const each of this.#listDetails()) {
      each.open = this.#opened.has(each)
    }
    this.#opened = undefined
    this.#result.classList.add('hidden')
  }

  #filter(query: string): undefined {
    this.#opened ??= new Set(this.#listDetails().filter(({ open }) => open))
    const { byName, total } = filterPageSearchLetter(
      listPageElement(':scope > details', HTMLElement, this.#list),
      query
    )
    this.#result.textContent = message.page.search.found(total, byName)
    this.#result.classList.remove('hidden')
  }

  #listDetails(): readonly HTMLDetailsElement[] {
    return listPageElement('details', HTMLDetailsElement, this.#list)
  }

  #showClear(): undefined {
    this.#clear.classList.toggle('hidden', this.#input.value === '')
  }

  #unmark(): undefined {
    for (const name of ['search-hidden', 'search-description-match']) {
      for (const each of listPageElement(`.${name}`, HTMLElement, this.#list)) {
        each.classList.remove(name)
      }
    }
    for (const each of listPageElement(
      '.entry-name',
      HTMLElement,
      this.#list
    )) {
      markPageSearch(each, '')
    }
  }
}
