import { fileURLToPath } from 'node:url'

import type { Locator, Page } from '@playwright/test'

import { type FixtureOption, renderFixtureHtml } from './html/render.ts'
import { fixtureSettleMs } from './settle.ts'

type FixtureDriver = Readonly<
  Pick<
    Page,
    | 'addInitScript'
    | 'evaluate'
    | 'getByRole'
    | 'goto'
    | 'locator'
    | 'on'
    | 'route'
    | 'setViewportSize'
    | 'waitForFunction'
    | 'waitForTimeout'
  >
>

type FixtureBox = Readonly<{
  height: number
  width: number
  x: number
  y: number
}>

const viewport = { height: 640, width: 480 }

const origin = 'https://fixture.test'

const hostScript = `
window.posted = [];
window.acquireVsCodeApi = () => ({
  postMessage: (sent) => { window.posted.push(sent); },
  getState: () => undefined,
  setState: () => {},
});
`

function throwHidden(selector: string): never {
  throw new Error(`${selector} is not shown.`)
}

class FixturePage {
  readonly #driver: FixtureDriver

  readonly #errorList: string[] = []

  private constructor(driver: FixtureDriver) {
    this.#driver = driver
  }

  public get errorList(): readonly string[] {
    return this.#errorList
  }

  public static async open(
    driver: FixtureDriver,
    option: FixtureOption = {}
  ): Promise<FixturePage> {
    const fixture = new FixturePage(driver)
    fixture.#watchError()
    await fixture.#serve(renderFixtureHtml(origin, option))
    await driver.setViewportSize(viewport)
    await fixture.#enter()
    return fixture
  }

  public async countOpen(): Promise<number> {
    return await this.#driver.locator('details[open]').count()
  }

  public async expandAll(): Promise<undefined> {
    await this.#driver.getByRole('button', { name: 'Expand all' }).click()
    await this.#driver.waitForTimeout(fixtureSettleMs.bulkToggle)
  }

  public findField(fullKey: string): Locator {
    return this.#driver.locator(`input.rgb-input[data-full-key="${fullKey}"]`)
  }

  public findRow(fullKey: string): Locator {
    return this.#driver.locator(
      `li.leaf:has(input.rgb-input[data-full-key="${fullKey}"])`
    )
  }

  public async readBox(selector: string): Promise<FixtureBox> {
    const box = await this.#driver.locator(selector).boundingBox()
    return box ?? throwHidden(selector)
  }

  public async readHeight(): Promise<number> {
    return await this.#driver.evaluate(
      () => globalThis.document.documentElement.scrollHeight
    )
  }

  public async readPosted(): Promise<unknown> {
    const text = await this.#driver.evaluate(() =>
      JSON.stringify(Reflect.get(globalThis, 'posted'))
    )
    const posted: unknown = JSON.parse(text)
    return posted
  }

  public async readScroll(): Promise<number> {
    return await this.#driver.evaluate(() => globalThis.scrollY)
  }

  public async scrollTo(top: number): Promise<undefined> {
    await this.#driver.evaluate((next) => {
      globalThis.scrollTo(0, next)
    }, top)
    await this.#driver.waitForTimeout(fixtureSettleMs.letterJumpRebuild)
  }

  public async search(text: string): Promise<undefined> {
    await this.#driver.locator('#search-input').fill(text)
    await this.#driver.waitForTimeout(fixtureSettleMs.search)
  }

  async #enter(): Promise<undefined> {
    await this.#driver.goto(origin)
    await this.#driver.locator('#cover-page').click()
    await this.#driver.waitForFunction(() =>
      globalThis.document
        .querySelector('#cover-page')
        ?.classList.contains('hidden')
    )
  }

  async #serve(html: string): Promise<undefined> {
    await this.#driver.addInitScript(hostScript)
    await this.#driver.route(`${origin}/**`, async (route) => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/') {
        await route.fulfill({ body: html, contentType: 'text/html' })
      } else {
        const file = new URL(`../../..${pathname}`, import.meta.url)
        await route.fulfill({ path: fileURLToPath(file) })
      }
    })
  }

  #watchError(): undefined {
    this.#driver.on('console', (message) => {
      if (message.type() === 'error') {
        this.#errorList.push(message.text())
      }
    })
    this.#driver.on('pageerror', (error) => {
      this.#errorList.push(error.message)
    })
  }
}

export { FixturePage }
export type { FixtureBox }
