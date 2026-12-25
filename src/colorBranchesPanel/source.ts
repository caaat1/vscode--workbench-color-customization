import { withRemovedLeaf, withUpdatedLeafColor } from '../colorData/branch.ts'
import { DEFAULT_COLOR_VALUE } from '../colorData/default.ts'
import { isDefaultColorValue } from '../colorData/default/is.ts'
import {
  exportColorDataToClipboard,
  importColorDataFromClipboard,
} from '../colorData/store/clipboard.ts'
import {
  findReadOnlyPalette,
  loadColorData,
  saveColorData,
} from '../colorData/store.ts'
import type { ExtensionHost } from '../extension/host.ts'

type SourceHost = Pick<ExtensionHost, 'extensionUri'>

type SourceChange = (source: unknown) => Readonly<Record<string, unknown>>

const hexPattern = /^[\da-f]{8}$/iv

export class ColorBranchesSource {
  readonly #host: SourceHost

  #lastSave: Promise<undefined> | undefined

  #palette: string | undefined

  #value: unknown

  public constructor(host: SourceHost) {
    this.#host = host
  }

  public get palette(): string | undefined {
    return this.#palette
  }

  public get value(): unknown {
    return this.#value
  }

  public async edit(fullKey: string, hex: string): Promise<undefined> {
    if (isDefaultColorValue(hex)) {
      await this.#save((source) =>
        withUpdatedLeafColor(source, fullKey, DEFAULT_COLOR_VALUE)
      )
    } else if (hexPattern.test(hex)) {
      await this.#save((source) => withUpdatedLeafColor(source, fullKey, hex))
    }
  }

  public async exportToClipboard(): Promise<undefined> {
    await exportColorDataToClipboard(this.#value)
  }

  public async importFromClipboard(): Promise<undefined> {
    const imported = await importColorDataFromClipboard()
    await this.#save(() => imported)
  }

  public async load(): Promise<undefined> {
    const [value, palette] = await Promise.all([
      loadColorData(this.#host),
      findReadOnlyPalette(),
    ])
    this.#value = value
    this.#palette = palette
  }

  public async remove(fullKey: string): Promise<undefined> {
    await this.#save((source) => withRemovedLeaf(source, fullKey))
  }

  async #save(change: SourceChange): Promise<undefined> {
    const earlier = this.#lastSave
    this.#lastSave = this.#saveAfter(async () => {
      await Promise.allSettled([earlier])
    }, change)
    await this.#lastSave
  }

  async #saveAfter(
    wait: () => Promise<undefined>,
    change: SourceChange
  ): Promise<undefined> {
    await wait()
    const next = change(this.#value)
    await saveColorData(this.#host, { next, previous: this.#value })
    this.#value = next
  }
}
