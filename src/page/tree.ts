import { message } from '../message.ts'

import { PageDisclosure } from './disclosure.ts'
import { listPageElement } from './element/list.ts'
import { requirePageElement } from './element/require.ts'
import { PageFade } from './fade.ts'
import type { PageTreeState } from './tree/state.ts'
import { readPageTreeState } from './tree/state/read.ts'

const firstSelector = '#toggle-button-1'
const secondSelector = '#toggle-button-2'
const {
  page: { tree: text },
} = message

type PageTreeEnd = Exclude<PageTreeState, 'partial'>

type PageTreeButtonText = Readonly<{
  isRecalling: boolean
  otherwise: string
  recalling: string
}>

export class PageTree {
  readonly #branch = listPageElement('details', HTMLElement).map(
    (details) =>
      new PageDisclosure(details, () => {
        this.#settle()
      })
  )

  readonly #fade = new PageFade(
    requirePageElement('#property-list', HTMLElement)
  )

  #remembered: ReadonlySet<PageDisclosure> | undefined

  public watch(): undefined {
    for (const each of this.#branch) {
      each.watch()
    }
    this.#watchButton(firstSelector, 'collapsed')
    this.#watchButton(secondSelector, 'expanded')
  }

  #change(recalled: PageTreeEnd): undefined {
    if (readPageTreeState(this.#branch) === recalled) {
      this.#recall()
    } else {
      this.#showAll(recalled === 'expanded')
    }
    this.#settle()
  }

  #recall(): undefined {
    for (const each of this.#branch) {
      each.show(this.#remembered?.has(each) ?? each.isOpen)
    }
  }

  #settle(): undefined {
    const state = readPageTreeState(this.#branch)
    if (state === 'partial') {
      this.#remembered = new Set(this.#branch.filter(({ isOpen }) => isOpen))
    }
    this.#showButton(firstSelector, {
      isRecalling: state === 'collapsed',
      otherwise: text.collapseAll,
      recalling: text.expandPartially,
    })
    this.#showButton(secondSelector, {
      isRecalling: state === 'expanded',
      otherwise: text.expandAll,
      recalling: text.collapsePartially,
    })
  }

  #showAll(isOpen: boolean): undefined {
    for (const each of this.#branch) {
      each.show(isOpen)
    }
  }

  #showButton(
    selector: string,
    { isRecalling, otherwise, recalling }: PageTreeButtonText
  ): undefined {
    for (const button of listPageElement(selector, HTMLButtonElement)) {
      button.textContent = otherwise
      if (isRecalling) {
        button.textContent = recalling
      }
      button.classList.toggle(
        'hidden',
        isRecalling && this.#remembered === undefined
      )
    }
  }

  #watchButton(selector: string, recalled: PageTreeEnd): undefined {
    for (const button of listPageElement(selector, HTMLButtonElement)) {
      button.addEventListener('click', () => {
        if (!this.#fade.isRunning) {
          this.#fade.run(() => {
            this.#change(recalled)
          })
        }
      })
    }
  }
}
