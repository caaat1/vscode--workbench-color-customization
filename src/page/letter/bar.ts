import { message } from '../../message.ts'

import { createPageLetterButton } from './button/create.ts'
import type { PageLetterGroup } from './group.ts'

const maxRoundCount = 5

type PageLetterEdge = Readonly<Pick<DOMRectReadOnly, 'bottom' | 'top'>>

type PageLetterBarOption = Readonly<{
  bar: HTMLElement
  group: readonly PageLetterGroup[]
  isBeyond: (summary: PageLetterEdge, bar: PageLetterEdge) => boolean
  jump: (group: PageLetterGroup) => undefined
  slot: HTMLElement
}>

export class PageLetterBar {
  readonly #option: PageLetterBarOption

  public constructor(option: PageLetterBarOption) {
    this.#option = option
  }

  public measure(): number {
    const { slot } = this.#option
    const probe = createPageLetterButton(message.page.letter.probe)
    slot.append(probe)
    const { height } = slot.getBoundingClientRect()
    probe.remove()
    return height
  }

  public render(): undefined {
    let previous = -1
    for (let round = 0; round < maxRoundCount; round += 1) {
      const { height } = this.#option.bar.getBoundingClientRect()
      if (height === previous) {
        return
      }
      previous = height
      this.#fill()
    }
  }

  public reserve(height: number): undefined {
    this.#option.slot.style.minHeight = `${String(height)}px`
  }

  #createButton(group: PageLetterGroup): HTMLButtonElement {
    const button = createPageLetterButton(group.letter)
    button.title = message.page.letter.jump(group.letter)
    button.addEventListener('click', () => {
      this.#option.jump(group)
    })
    return button
  }

  #fill(): undefined {
    const { bar, group, isBeyond, slot } = this.#option
    const barRect = bar.getBoundingClientRect()
    slot.replaceChildren()
    for (const each of group) {
      if (
        !each.details.classList.contains('search-hidden') &&
        isBeyond(each.summary.getBoundingClientRect(), barRect)
      ) {
        slot.append(this.#createButton(each))
      }
    }
  }
}
