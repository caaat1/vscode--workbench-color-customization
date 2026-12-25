import { requirePageElement } from '../element/require.ts'

import type { PageScrollGlide } from './glide.ts'

const edgeSlack = 4
const footerGap = 8
const pageFraction = 0.85

export class PageScrollNav {
  readonly #footer = requirePageElement('.services', HTMLElement)

  readonly #glide: Readonly<Pick<PageScrollGlide, 'start'>>

  readonly #nav = requirePageElement('.scroll', HTMLElement)

  public constructor(glide: Readonly<Pick<PageScrollGlide, 'start'>>) {
    this.#glide = glide
  }

  public place(): undefined {
    const { top } = this.#footer.getBoundingClientRect()
    this.#nav.style.bottom = `${String(window.innerHeight - top + footerGap)}px`
  }

  public show(): undefined {
    const {
      documentElement: { scrollHeight },
    } = document
    const below = scrollHeight - window.innerHeight - window.scrollY
    this.#hide('#scroll-top, #scroll-page-up', window.scrollY <= edgeSlack)
    this.#hide('#scroll-bottom, #scroll-page-down', below <= edgeSlack)
  }

  public watch(): undefined {
    this.#watch('#scroll-top', () => 0)
    this.#watch('#scroll-bottom', () => document.documentElement.scrollHeight)
    this.#watchPage('#scroll-page-up', -pageFraction)
    this.#watchPage('#scroll-page-down', pageFraction)
    const observer = new ResizeObserver(() => {
      this.place()
    })
    observer.observe(this.#footer)
  }

  #hide(selector: string, isHidden: boolean): undefined {
    for (const button of this.#nav.querySelectorAll(selector)) {
      button.classList.toggle('hidden', isHidden)
    }
  }

  #watch(selector: string, readTarget: () => number): undefined {
    requirePageElement(selector, HTMLButtonElement).addEventListener(
      'click',
      () => {
        this.#glide.start(readTarget)
      }
    )
  }

  #watchPage(selector: string, fraction: number): undefined {
    requirePageElement(selector, HTMLButtonElement).addEventListener(
      'click',
      () => {
        const target = window.scrollY + window.innerHeight * fraction
        this.#glide.start(() => target)
      }
    )
  }
}
