import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { pageDisclosureMs } from '../../src/page/disclosure/duration.ts'
import { renderPage } from '../../src/webviewRender/page.ts'

const root = new URL('../../', import.meta.url)
const secondMs = 1000

async function readText(path: string): Promise<string> {
  return await readFile(new URL(path, root), 'utf8')
}

function readMatch(text: string, pattern: Readonly<RegExp>): string {
  const found = pattern.exec(text)?.groups?.['found']
  assert.ok(found !== undefined, `${pattern.source} matches nothing`)
  return found
}

function readVeilRule(text: string): Map<string, string> {
  const rule = readMatch(text, /\.loading-veil \{(?<found>[^\}]*)\}/v)
  return new Map(
    rule
      .split(';')
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => {
        const colon = line.indexOf(':')
        const value = line.slice(colon + 1).trim()
        return [line.slice(0, colon), value.replace('0deg', '0')]
      })
  )
}

await test('the disclosure script and its style last equally long', async () => {
  const style = await readText('public/style/page.css')
  const second = readMatch(
    style,
    /--disclosure-transition-duration: (?<found>[\d.]+)s;/v
  )
  assert.equal(pageDisclosureMs, Number(second) * secondMs)
})

await test('the inline veil repeats the veil stylesheet', async () => {
  const inline = readVeilRule(
    renderPage(
      { cspSource: '', logoSource: '', scriptSource: '', styleSource: [] },
      ''
    )
  )
  const style = readVeilRule(await readText('public/style/veil.css'))
  const page = await readText('public/style/page.css')
  style.set('z-index', readMatch(page, /--z-index--max: (?<found>\d+);/v))
  assert.ok(inline.size > 0)
  for (const [name, value] of inline) {
    assert.equal(value, style.get(name), name)
  }
})
