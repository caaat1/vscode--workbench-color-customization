import { pageDisclosureMs } from './disclosure/duration.ts'
import { requirePageElement } from './element/require.ts'

export class PageDisclosure {
  #animation: Animation | undefined

  readonly #content: HTMLElement

  readonly #details: HTMLElement

  readonly #settle: () => undefined

  #timer: number | undefined

  public constructor(details: HTMLElement, settle: () => undefined) {
    this.#details = details
    this.#settle = settle
    this.#content = requirePageElement(
      ':scope > summary + *',
      HTMLElement,
      details
    )
  }

  public get isOpen(): boolean {
    return this.#details.hasAttribute('open')
  }

  public show(isOpen: boolean): undefined {
    this.#rest()
    this.#details.toggleAttribute('open', isOpen)
  }

  public watch(): undefined {
    requirePageElement(
      ':scope > summary',
      HTMLElement,
      this.#details
    ).addEventListener('click', (event) => {
      event.preventDefault()
      this.#toggle()
    })
  }

  #close(): undefined {
    this.#move(this.#content.getBoundingClientRect().height, 0, () => {
      this.#details.removeAttribute('open')
      this.#settle()
    })
  }

  #move(from: number, to: number, finish?: () => undefined): undefined {
    this.#animation = this.#content.animate(
      [{ height: `${String(from)}px` }, { height: `${String(to)}px` }],
      { duration: pageDisclosureMs, easing: 'ease-out', fill: 'forwards' }
    )
    this.#timer = setTimeout(() => {
      this.#rest()
      finish?.()
    }, pageDisclosureMs)
  }

  #open(): undefined {
    this.#content.style.height = '0px'
    this.#details.setAttribute('open', '')
    this.#settle()
    this.#move(0, this.#content.scrollHeight)
  }

  #rest(): undefined {
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#animation?.cancel()
    this.#content.style.height = ''
    this.#content.style.overflow = ''
  }

  #toggle(): undefined {
    if (this.#timer !== undefined) {
      return
    }
    this.#content.style.overflow = 'hidden'
    if (this.isOpen) {
      this.#close()
    } else {
      this.#open()
    }
  }
}
