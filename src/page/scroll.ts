import { findPageElement } from './element/find.ts'
import { requirePageElement } from './element/require.ts'
import { PageLetterBar } from './letter/bar.ts'
import type { PageLetterGroup } from './letter/group.ts'
import { listPageLetterGroup } from './letter/group/list.ts'
import { PageScrollGlide } from './scroll/glide.ts'
import { PageScrollNav } from './scroll/nav.ts'

const settleMs = 50

export class PageScroll {
  readonly #footer = requirePageElement('.services', HTMLElement)

  readonly #glide = new PageScrollGlide(() => {
    this.#renderLetter()
  })

  readonly #group = listPageLetterGroup()

  readonly #masthead = requirePageElement('.page', HTMLElement)

  readonly #letter = this.#listLetterBar()

  readonly #nav = new PageScrollNav(this.#glide)

  #timer: number | undefined

  public watch(): undefined {
    this.#nav.watch()
    this.#nav.show()
    const height = this.#letter.at(-1)?.measure() ?? 0
    for (const each of this.#letter) {
      each.reserve(height)
    }
    this.#renderLetter()
    this.#nav.place()
    this.#watchSize()
  }

  #jump({ summary }: PageLetterGroup): undefined {
    this.#glide.start(
      () =>
        summary.getBoundingClientRect().top +
        window.scrollY -
        this.#masthead.getBoundingClientRect().height
    )
  }

  #listLetterBar(): readonly PageLetterBar[] {
    const slot = findPageElement('#letter-jump-buttons', HTMLElement)
    if (slot === undefined) {
      return []
    }
    const shared = {
      group: this.#group,
      jump: (group: PageLetterGroup): undefined => {
        this.#jump(group)
      },
    }
    return [
      new PageLetterBar({
        ...shared,
        bar: this.#masthead,
        isBeyond: (summary, bar) => summary.bottom <= bar.bottom,
        slot,
      }),
      new PageLetterBar({
        ...shared,
        bar: this.#footer,
        isBeyond: (summary, bar) => summary.top >= bar.top,
        slot: requirePageElement('#footer-letter-jump-buttons', HTMLElement),
      }),
    ]
  }

  #renderLetter(): undefined {
    for (const each of this.#letter) {
      each.render()
    }
  }

  #update(): undefined {
    this.#nav.show()
    this.#nav.place()
    if (this.#glide.isMoving) {
      return
    }
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => {
      this.#renderLetter()
    }, settleMs)
  }

  #watchSize(): undefined {
    const update = this.#update.bind(this)
    const observer = new ResizeObserver(update)
    observer.observe(document.documentElement)
    window.addEventListener('scroll', update, { passive: true })
  }
}
