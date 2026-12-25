import { requirePageElement } from './element/require.ts'

export class PageMenu {
  readonly #button = requirePageElement('#menu-button', HTMLButtonElement)

  readonly #dropdown = requirePageElement('#menu-dropdown', HTMLElement)

  readonly #masthead = requirePageElement('.page', HTMLElement)

  public close(): undefined {
    this.#dropdown.classList.add('hidden')
    this.#button.setAttribute('aria-expanded', 'false')
  }

  public watch(): undefined {
    this.#button.addEventListener('click', (event) => {
      event.stopPropagation()
      this.#toggle()
    })
    document.addEventListener('click', ({ target }) => {
      if (!(target instanceof Node) || !this.#dropdown.contains(target)) {
        this.close()
      }
    })
    document.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') {
        this.close()
      }
    })
  }

  #open(): undefined {
    this.#dropdown.classList.remove('flip-down')
    this.#dropdown.classList.toggle('flip-down', this.#isUnderMasthead())
    this.#dropdown.classList.remove('hidden')
    this.#button.setAttribute('aria-expanded', 'true')
  }

  #isUnderMasthead(): boolean {
    return (
      this.#dropdown.getBoundingClientRect().top <
      this.#masthead.getBoundingClientRect().bottom
    )
  }

  #toggle(): undefined {
    if (this.#button.getAttribute('aria-expanded') === 'true') {
      this.close()
    } else {
      this.#open()
    }
  }
}
