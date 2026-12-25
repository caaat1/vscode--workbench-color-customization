const fadeMs = 120

export class PageFade {
  #animation: Animation | undefined

  readonly #element: HTMLElement

  #timer: number | undefined

  public constructor(element: HTMLElement) {
    this.#element = element
  }

  public get isRunning(): boolean {
    return this.#timer !== undefined
  }

  public run(change: () => undefined): undefined {
    clearTimeout(this.#timer)
    this.#play(1, 0)
    this.#timer = setTimeout(() => {
      change()
      this.#play(0, 1)
      this.#timer = setTimeout(() => {
        this.#animation?.cancel()
        this.#timer = undefined
      }, fadeMs)
    }, fadeMs)
  }

  #play(from: number, to: number): undefined {
    this.#animation?.cancel()
    this.#animation = this.#element.animate(
      [{ opacity: from }, { opacity: to }],
      { duration: fadeMs, easing: 'ease-out', fill: 'forwards' }
    )
  }
}
